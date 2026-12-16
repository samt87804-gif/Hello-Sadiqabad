-- Phase 6 Increment 3: private guest payment proof lifecycle and Owner-only decisions.
begin;

create table private.store_order_payment_evidence (
  id uuid primary key,
  order_id uuid not null references private.store_orders(id) on delete restrict,
  business_id uuid not null references public.businesses(id) on delete restrict,
  transaction_reference text not null check (
    char_length(transaction_reference) between 3 and 100
    and transaction_reference ~ '^[A-Za-z0-9][A-Za-z0-9 ._/#-]{2,99}$'
  ),
  object_key text not null unique check (
    object_key ~ '^store-order-evidence/[0-9a-f-]{36}/[0-9a-f-]{36}/[0-9a-f-]{36}[.]webp$'
  ),
  content_type text not null default 'image/webp' check (content_type='image/webp'),
  size_bytes integer not null check (size_bytes between 1 and 8388608),
  status text not null default 'upload_pending'
    check (status in ('upload_pending','submitted','verified','rejected','expired','deleting','delete_retry')),
  created_at timestamptz not null default now(),
  uploaded_at timestamptz,
  submitted_at timestamptz,
  reviewed_by uuid references public.profiles(id) on delete set null,
  reviewed_at timestamptz,
  rejection_reason text check (rejection_reason is null or char_length(rejection_reason) <= 500),
  retention_delete_after timestamptz,
  delete_attempts integer not null default 0 check (delete_attempts >= 0),
  next_delete_at timestamptz,
  updated_at timestamptz not null default now()
);
create index store_order_evidence_order_idx on private.store_order_payment_evidence(order_id,created_at desc);
create index store_order_evidence_business_idx on private.store_order_payment_evidence(business_id,created_at desc);
create index store_order_evidence_retention_idx on private.store_order_payment_evidence(retention_delete_after)
  where retention_delete_after is not null and status in ('submitted','verified','rejected','delete_retry');

alter table private.store_order_payment_evidence enable row level security;
revoke all on private.store_order_payment_evidence from public,anon,authenticated;
grant select,insert,update,delete on private.store_order_payment_evidence to service_role;

create or replace function private.begin_guest_store_payment_proof(
  p_order_id uuid,p_evidence_id uuid,p_guest_token_hash text,p_transaction_reference text,p_size_bytes integer
) returns jsonb language plpgsql security definer set search_path=''
as $function$
declare
  v_order private.store_orders%rowtype;
  v_object_key text;
begin
  if p_order_id is null or p_evidence_id is null
     or p_guest_token_hash is null or p_guest_token_hash !~ '^[0-9a-f]{64}$'
     or p_size_bytes is null or p_size_bytes < 1 or p_size_bytes > 8388608
     or p_transaction_reference is null
     or char_length(btrim(p_transaction_reference)) not between 3 and 100
     or btrim(p_transaction_reference) !~ '^[A-Za-z0-9][A-Za-z0-9 ._/#-]{2,99}$' then
    raise exception 'Invalid payment proof request' using errcode='22023';
  end if;
  select o.* into v_order from private.store_orders o
  where o.id=p_order_id and o.guest_token_hash=p_guest_token_hash for update;
  if not found then raise exception 'Order was not found' using errcode='P0002'; end if;
  if v_order.payment_method='cod' or v_order.payment_status not in ('awaiting_proof','rejected')
     or v_order.fulfillment_status in ('completed','cancelled') then
    raise exception 'Payment proof is not available for this order' using errcode='42501';
  end if;
  update private.store_order_payment_evidence set status='expired',updated_at=now()
  where order_id=p_order_id and status='upload_pending' and created_at<=now()-interval '10 minutes';
  if exists(select 1 from private.store_order_payment_evidence e where e.order_id=p_order_id and e.status='upload_pending') then
    raise exception 'A payment proof upload is already in progress' using errcode='23505';
  end if;
  v_object_key := 'store-order-evidence/'||v_order.business_id::text||'/'||p_order_id::text||'/'||p_evidence_id::text||'.webp';
  insert into private.store_order_payment_evidence(id,order_id,business_id,transaction_reference,object_key,content_type,size_bytes,status)
  values(p_evidence_id,p_order_id,v_order.business_id,btrim(p_transaction_reference),v_object_key,'image/webp',p_size_bytes,'upload_pending');
  insert into public.audit_logs(actor_id,action,entity,entity_id,details)
  values(null,'guest.store_payment_proof_upload_started','store_order',p_order_id::text,
    jsonb_build_object('business_id',v_order.business_id,'evidence_id',p_evidence_id,'size_bytes',p_size_bytes));
  return jsonb_build_object('evidence_id',p_evidence_id,'business_id',v_order.business_id,'object_key',v_object_key,'size_bytes',p_size_bytes,'status','upload_pending');
end
$function$;

create or replace function private.get_guest_store_payment_proof_target(
  p_order_id uuid,p_evidence_id uuid,p_guest_token_hash text
) returns jsonb language plpgsql security definer set search_path=''
as $function$
declare
  v_order private.store_orders%rowtype;
  v_evidence private.store_order_payment_evidence%rowtype;
begin
  if p_guest_token_hash is null or p_guest_token_hash !~ '^[0-9a-f]{64}$' then
    raise exception 'Order access could not be verified' using errcode='42501';
  end if;
  select o.* into v_order from private.store_orders o where o.id=p_order_id and o.guest_token_hash=p_guest_token_hash;
  if not found then raise exception 'Order access could not be verified' using errcode='42501'; end if;
  select e.* into v_evidence from private.store_order_payment_evidence e where e.id=p_evidence_id and e.order_id=p_order_id;
  if not found then raise exception 'Payment proof was not found' using errcode='P0002'; end if;
  if v_evidence.status='submitted' and v_order.payment_status='pending_verification' then
    return jsonb_build_object('already_submitted',true,'evidence_id',v_evidence.id,'status',v_evidence.status);
  end if;
  if v_evidence.status<>'upload_pending' or v_order.payment_status not in ('awaiting_proof','rejected') then
    raise exception 'Payment proof upload is no longer active' using errcode='42501';
  end if;
  return jsonb_build_object('already_submitted',false,'evidence_id',v_evidence.id,'business_id',v_evidence.business_id,
    'object_key',v_evidence.object_key,'size_bytes',v_evidence.size_bytes,'content_type',v_evidence.content_type,'status',v_evidence.status);
end
$function$;

create or replace function private.confirm_guest_store_payment_proof(
  p_order_id uuid,p_evidence_id uuid,p_guest_token_hash text,p_verified_size_bytes integer
) returns jsonb language plpgsql security definer set search_path=''
as $function$
declare
  v_order private.store_orders%rowtype;
  v_evidence private.store_order_payment_evidence%rowtype;
begin
  select o.* into v_order from private.store_orders o
  where o.id=p_order_id and o.guest_token_hash=p_guest_token_hash for update;
  if not found then raise exception 'Order access could not be verified' using errcode='42501'; end if;
  select e.* into v_evidence from private.store_order_payment_evidence e
  where e.id=p_evidence_id and e.order_id=p_order_id for update;
  if not found then raise exception 'Payment proof was not found' using errcode='P0002'; end if;
  if v_evidence.status='submitted' and v_order.payment_status='pending_verification' then
    return jsonb_build_object('evidence_id',v_evidence.id,'payment_status',v_order.payment_status,'replayed',true);
  end if;
  if v_evidence.status<>'upload_pending' or v_order.payment_status not in ('awaiting_proof','rejected')
     or p_verified_size_bytes is distinct from v_evidence.size_bytes then
    raise exception 'Payment proof could not be confirmed' using errcode='42501';
  end if;
  if not exists(
    select 1 from public.r2_media_capabilities c
    where c.operation='upload' and c.bucket_scope='private' and c.object_key=v_evidence.object_key
      and c.content_type='image/webp' and c.expected_size_bytes=v_evidence.size_bytes and c.consumed_at is not null
      and c.metadata->>'workflow'='guest_store_payment_proof'
      and c.metadata->>'order_id'=p_order_id::text and c.metadata->>'evidence_id'=p_evidence_id::text
  ) then raise exception 'Payment proof upload permission was not consumed' using errcode='42501'; end if;
  update private.store_order_payment_evidence
  set status='submitted',uploaded_at=now(),submitted_at=now(),updated_at=now() where id=p_evidence_id;
  update private.store_orders set payment_status='pending_verification',updated_at=now() where id=p_order_id;
  insert into public.audit_logs(actor_id,action,entity,entity_id,details)
  values(null,'guest.store_payment_proof_submitted','store_order',p_order_id::text,
    jsonb_build_object('business_id',v_order.business_id,'evidence_id',p_evidence_id,'size_bytes',v_evidence.size_bytes));
  return jsonb_build_object('evidence_id',p_evidence_id,'payment_status','pending_verification','replayed',false);
end
$function$;

create or replace function private.service_role_get_owner_store_payment_proof(p_owner_id uuid,p_order_id uuid)
returns jsonb language plpgsql security definer set search_path=''
as $function$
declare
  v_order private.store_orders%rowtype;
  v_evidence private.store_order_payment_evidence%rowtype;
begin
  if p_owner_id is null or not exists(select 1 from public.profiles p where p.id=p_owner_id and p.role='owner' and p.is_active=true) then
    raise exception 'Active Owner account required' using errcode='42501';
  end if;
  select o.* into v_order from private.store_orders o
  join public.businesses b on b.id=o.business_id and b.owner_id=p_owner_id
  where o.id=p_order_id and o.payment_status='pending_verification';
  if not found then raise exception 'Payment proof is not available' using errcode='P0002'; end if;
  select e.* into v_evidence from private.store_order_payment_evidence e
  where e.order_id=p_order_id and e.status='submitted' order by e.submitted_at desc limit 1;
  if not found then raise exception 'Payment proof is not available' using errcode='P0002'; end if;
  insert into public.audit_logs(actor_id,action,entity,entity_id,details)
  values(p_owner_id,'owner.store_payment_proof_viewed','store_order',p_order_id::text,
    jsonb_build_object('business_id',v_order.business_id,'evidence_id',v_evidence.id));
  return jsonb_build_object('order_id',v_order.id,'order_number',v_order.order_number,'business_id',v_order.business_id,
    'evidence_id',v_evidence.id,'object_key',v_evidence.object_key,'transaction_reference',v_evidence.transaction_reference,
    'content_type',v_evidence.content_type,'size_bytes',v_evidence.size_bytes,'submitted_at',v_evidence.submitted_at,
    'total_pkr',v_order.total_pkr,'payment_method',v_order.payment_method);
end
$function$;

create or replace function private.owner_review_store_payment_proof(
  p_order_id uuid,p_evidence_id uuid,p_decision text,p_rejection_reason text default null
) returns jsonb language plpgsql security definer set search_path=''
as $function$
declare
  v_owner_id uuid := auth.uid();
  v_order private.store_orders%rowtype;
  v_evidence private.store_order_payment_evidence%rowtype;
  v_new_status text;
begin
  if v_owner_id is null or p_decision not in ('verify','reject') then raise exception 'Invalid payment review request' using errcode='22023'; end if;
  if p_decision='reject' and (p_rejection_reason is null or char_length(btrim(p_rejection_reason))<3 or char_length(btrim(p_rejection_reason))>500) then
    raise exception 'A short rejection reason is required' using errcode='22023';
  end if;
  if not exists(select 1 from public.profiles p where p.id=v_owner_id and p.role='owner' and p.is_active=true) then
    raise exception 'Active Owner account required' using errcode='42501';
  end if;
  select o.* into v_order from private.store_orders o
  join public.businesses b on b.id=o.business_id and b.owner_id=v_owner_id
  where o.id=p_order_id for update of o;
  if not found then raise exception 'Order was not found' using errcode='P0002'; end if;
  select e.* into v_evidence from private.store_order_payment_evidence e
  where e.id=p_evidence_id and e.order_id=p_order_id for update;
  if not found then raise exception 'Payment proof was not found' using errcode='P0002'; end if;
  if v_evidence.status in ('verified','rejected') then
    if (p_decision='verify' and v_evidence.status='verified') or (p_decision='reject' and v_evidence.status='rejected') then
      return jsonb_build_object('order_id',p_order_id,'payment_status',v_order.payment_status,'replayed',true);
    end if;
    raise exception 'This payment proof has already been reviewed' using errcode='23505';
  end if;
  if v_order.payment_status<>'pending_verification' or v_evidence.status<>'submitted' then
    raise exception 'Payment proof is not awaiting review' using errcode='42501';
  end if;
  v_new_status := case when p_decision='verify' then 'verified' else 'rejected' end;
  update private.store_order_payment_evidence
  set status=v_new_status,reviewed_by=v_owner_id,reviewed_at=now(),
      rejection_reason=case when p_decision='reject' then btrim(p_rejection_reason) else null end,updated_at=now()
  where id=p_evidence_id;
  update private.store_orders set payment_status=v_new_status,updated_at=now() where id=p_order_id;
  insert into public.audit_logs(actor_id,action,entity,entity_id,details)
  values(v_owner_id,'owner.store_payment_proof_'||p_decision,'store_order',p_order_id::text,
    jsonb_build_object('business_id',v_order.business_id,'evidence_id',p_evidence_id,'payment_status',v_new_status));
  return jsonb_build_object('order_id',p_order_id,'payment_status',v_new_status,'replayed',false);
end
$function$;

create or replace function public.begin_guest_store_payment_proof(
  p_order_id uuid,p_evidence_id uuid,p_guest_token_hash text,p_transaction_reference text,p_size_bytes integer
) returns jsonb language sql security invoker set search_path=''
as $function$ select private.begin_guest_store_payment_proof(p_order_id,p_evidence_id,p_guest_token_hash,p_transaction_reference,p_size_bytes); $function$;
create or replace function public.get_guest_store_payment_proof_target(
  p_order_id uuid,p_evidence_id uuid,p_guest_token_hash text
) returns jsonb language sql security invoker set search_path=''
as $function$ select private.get_guest_store_payment_proof_target(p_order_id,p_evidence_id,p_guest_token_hash); $function$;
create or replace function public.confirm_guest_store_payment_proof(
  p_order_id uuid,p_evidence_id uuid,p_guest_token_hash text,p_verified_size_bytes integer
) returns jsonb language sql security invoker set search_path=''
as $function$ select private.confirm_guest_store_payment_proof(p_order_id,p_evidence_id,p_guest_token_hash,p_verified_size_bytes); $function$;
create or replace function public.service_role_get_owner_store_payment_proof(p_owner_id uuid,p_order_id uuid)
returns jsonb language sql security invoker set search_path=''
as $function$ select private.service_role_get_owner_store_payment_proof(p_owner_id,p_order_id); $function$;
create or replace function public.owner_review_store_payment_proof(
  p_order_id uuid,p_evidence_id uuid,p_decision text,p_rejection_reason text default null
) returns jsonb language sql security invoker set search_path=''
as $function$ select private.owner_review_store_payment_proof(p_order_id,p_evidence_id,p_decision,p_rejection_reason); $function$;

revoke all on function private.begin_guest_store_payment_proof(uuid,uuid,text,text,integer) from public,anon,authenticated;
revoke all on function private.get_guest_store_payment_proof_target(uuid,uuid,text) from public,anon,authenticated;
revoke all on function private.confirm_guest_store_payment_proof(uuid,uuid,text,integer) from public,anon,authenticated;
revoke all on function private.service_role_get_owner_store_payment_proof(uuid,uuid) from public,anon,authenticated;
revoke all on function private.owner_review_store_payment_proof(uuid,uuid,text,text) from public,anon;
grant execute on function private.owner_review_store_payment_proof(uuid,uuid,text,text) to authenticated;

revoke all on function public.begin_guest_store_payment_proof(uuid,uuid,text,text,integer) from public,anon,authenticated;
revoke all on function public.get_guest_store_payment_proof_target(uuid,uuid,text) from public,anon,authenticated;
revoke all on function public.confirm_guest_store_payment_proof(uuid,uuid,text,integer) from public,anon,authenticated;
revoke all on function public.service_role_get_owner_store_payment_proof(uuid,uuid) from public,anon,authenticated;
revoke all on function public.owner_review_store_payment_proof(uuid,uuid,text,text) from public,anon;
grant execute on function public.begin_guest_store_payment_proof(uuid,uuid,text,text,integer) to service_role;
grant execute on function public.get_guest_store_payment_proof_target(uuid,uuid,text) to service_role;
grant execute on function public.confirm_guest_store_payment_proof(uuid,uuid,text,integer) to service_role;
grant execute on function public.service_role_get_owner_store_payment_proof(uuid,uuid) to service_role;
grant execute on function public.owner_review_store_payment_proof(uuid,uuid,text,text) to authenticated;

commit;
