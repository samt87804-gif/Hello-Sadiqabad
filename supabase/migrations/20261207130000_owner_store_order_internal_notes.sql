begin;
create table private.store_order_internal_notes (
 id uuid primary key default gen_random_uuid(),
 order_id uuid not null references private.store_orders(id) on delete restrict,
 note text not null check (char_length(btrim(note)) between 3 and 1000),
 actor_id uuid not null,
 created_at timestamptz not null default now()
);
create index store_order_internal_notes_order_created_idx on private.store_order_internal_notes(order_id,created_at,id);
alter table private.store_order_internal_notes enable row level security;
revoke all on table private.store_order_internal_notes from public,anon,authenticated,service_role;

create or replace function private.prevent_store_order_internal_note_mutation()
returns trigger language plpgsql set search_path=''
as $function$
begin
 raise exception 'Order internal notes are append-only' using errcode='42501';
end
$function$;
revoke all on function private.prevent_store_order_internal_note_mutation() from public,anon,authenticated,service_role;
create trigger store_order_internal_notes_immutable
before update or delete on private.store_order_internal_notes
for each row execute function private.prevent_store_order_internal_note_mutation();

create or replace function private.owner_list_store_order_internal_notes(p_order_id uuid)
returns jsonb language plpgsql security definer set search_path=''
as $function$
declare v_owner_id uuid:=auth.uid(); v_result jsonb;
begin
 if v_owner_id is null or not exists(select 1 from public.profiles p where p.id=v_owner_id and p.role='owner' and p.is_active=true) then
  raise exception 'Active Owner account required' using errcode='42501';
 end if;
 if not exists(select 1 from private.store_orders o join public.businesses b on b.id=o.business_id and b.owner_id=v_owner_id where o.id=p_order_id) then
  raise exception 'Order was not found' using errcode='P0002';
 end if;
 select coalesce(jsonb_agg(jsonb_build_object('note_id',n.id,'note',n.note,
   'actor_label',case when n.actor_id=v_owner_id then 'You' else 'Owner' end,'created_at',n.created_at)
   order by n.created_at,n.id),'[]'::jsonb)
 into v_result from private.store_order_internal_notes n where n.order_id=p_order_id;
 return v_result;
end
$function$;
revoke all on function private.owner_list_store_order_internal_notes(uuid) from public,anon,authenticated;

create or replace function private.owner_add_store_order_internal_note(p_order_id uuid,p_note text)
returns jsonb language plpgsql security definer set search_path=''
as $function$
declare v_owner_id uuid:=auth.uid(); v_business_id uuid; v_note_id uuid; v_created_at timestamptz; v_note text:=btrim(coalesce(p_note,''));
begin
 if v_owner_id is null or not exists(select 1 from public.profiles p where p.id=v_owner_id and p.role='owner' and p.is_active=true) then
  raise exception 'Active Owner account required' using errcode='42501';
 end if;
 if p_order_id is null or char_length(v_note) not between 3 and 1000 then
  raise exception 'Internal note must contain 3 to 1000 characters' using errcode='22023';
 end if;
 select o.business_id into v_business_id from private.store_orders o
 join public.businesses b on b.id=o.business_id and b.owner_id=v_owner_id
 where o.id=p_order_id for update of o;
 if not found then raise exception 'Order was not found' using errcode='P0002'; end if;
 insert into private.store_order_internal_notes(order_id,note,actor_id)
 values(p_order_id,v_note,v_owner_id) returning id,created_at into v_note_id,v_created_at;
 insert into public.audit_logs(actor_id,action,entity,entity_id,details)
 values(v_owner_id,'owner.store_order_internal_note_added','store_order',p_order_id::text,
  jsonb_build_object('business_id',v_business_id,'note_id',v_note_id,'note_length',char_length(v_note)));
 return jsonb_build_object('note_id',v_note_id,'note',v_note,'actor_label','You','created_at',v_created_at);
end
$function$;
revoke all on function private.owner_add_store_order_internal_note(uuid,text) from public,anon;
grant execute on function private.owner_add_store_order_internal_note(uuid,text) to authenticated;

create or replace function public.owner_add_store_order_internal_note(p_order_id uuid,p_note text)
returns jsonb language plpgsql security invoker set search_path=''
as $function$
begin
 perform private.owner_require_order_plan(p_order_id,'basic');
 return private.owner_add_store_order_internal_note(p_order_id,p_note);
end
$function$;
revoke all on function public.owner_add_store_order_internal_note(uuid,text) from public,anon;
grant execute on function public.owner_add_store_order_internal_note(uuid,text) to authenticated;

create or replace function private.owner_get_store_order_detail(p_order_id uuid)
returns jsonb language plpgsql security definer set search_path=''
as $function$
declare
 v_owner_id uuid:=auth.uid(); v_order private.store_orders%rowtype;
 v_business_name text; v_area_name_en text; v_area_name_ur text;
 v_items jsonb; v_evidence jsonb; v_history jsonb; v_internal_notes jsonb;
begin
 if v_owner_id is null or not exists(select 1 from public.profiles p where p.id=v_owner_id and p.role='owner' and p.is_active=true) then
  raise exception 'Active Owner account required' using errcode='42501';
 end if;
 select o.* into v_order from private.store_orders o join public.businesses b on b.id=o.business_id and b.owner_id=v_owner_id where o.id=p_order_id;
 if not found then raise exception 'Order was not found' using errcode='P0002'; end if;
 select b.name_en,a.name_en,a.name_ur into v_business_name,v_area_name_en,v_area_name_ur from public.businesses b left join public.areas a on a.id=v_order.area_id where b.id=v_order.business_id;
 select coalesce(jsonb_agg(jsonb_build_object('id',i.id,'product_id',i.product_id,'variant_id',i.variant_id,
   'product_name_en',i.product_name_en,'product_name_ur',i.product_name_ur,'variant_name_en',i.variant_name_en,
   'variant_name_ur',i.variant_name_ur,'quantity',i.quantity,'unit_price_pkr',i.unit_price_pkr,'line_total_pkr',i.line_total_pkr)
   order by i.created_at),'[]'::jsonb) into v_items from private.store_order_items i where i.order_id=p_order_id;
 select coalesce(jsonb_agg(jsonb_build_object('evidence_id',e.id,'transaction_reference',e.transaction_reference,'status',e.status,
   'size_bytes',e.size_bytes,'submitted_at',e.submitted_at,'reviewed_at',e.reviewed_at,'rejection_reason',e.rejection_reason)
   order by e.created_at desc),'[]'::jsonb) into v_evidence from private.store_order_payment_evidence e where e.order_id=p_order_id;
 select coalesce(jsonb_agg(jsonb_build_object('event_id',al.id,'action',al.action,
   'actor_label',case when al.actor_id is null then 'Customer' when al.actor_id=v_owner_id then 'Owner' else null end,
   'created_at',al.created_at,'from_status',al.details->>'from','to_status',al.details->>'to',
   'payment_status',al.details->>'payment_status','rejection_reason',coalesce(al.details->>'rejection_reason',e.rejection_reason))
   order by al.created_at,al.id),'[]'::jsonb) into v_history
 from public.audit_logs al
 left join private.store_order_payment_evidence e on e.id::text=al.details->>'evidence_id' and e.order_id=p_order_id
 where al.entity='store_order' and al.entity_id=p_order_id::text and al.details->>'business_id'=v_order.business_id::text
   and al.action in ('guest.store_order_created','guest.store_payment_proof_submitted','owner.store_payment_proof_verify',
     'owner.store_payment_proof_reject','owner.store_order_fulfillment_updated','owner.store_order_cash_received',
     'owner.store_order_created_manual','owner.store_order_updated','owner.store_order_archived');
 v_internal_notes:=private.owner_list_store_order_internal_notes(p_order_id);
 insert into public.audit_logs(actor_id,action,entity,entity_id,details)
 values(v_owner_id,'owner.store_order_viewed','store_order',p_order_id::text,jsonb_build_object('business_id',v_order.business_id));
 return jsonb_build_object('order',jsonb_build_object(
   'order_id',v_order.id,'order_number',v_order.order_number,'business_id',v_order.business_id,'business_name',v_business_name,
   'customer_name',v_order.customer_name,'phone',v_order.phone_e164,'delivery_address',v_order.delivery_address,
   'area_id',v_order.area_id,'area_name_en',v_area_name_en,'area_name_ur',v_area_name_ur,
   'items_subtotal_pkr',v_order.items_subtotal_pkr,'delivery_fee_pkr',v_order.delivery_fee_pkr,'total_pkr',v_order.total_pkr,
   'payment_method',v_order.payment_method,'payment_status',v_order.payment_status,'fulfillment_status',v_order.fulfillment_status,
   'created_at',v_order.created_at,'updated_at',v_order.updated_at,'completed_at',v_order.completed_at,'cancelled_at',v_order.cancelled_at,
   'order_source',v_order.order_source,'customer_id',v_order.customer_id,'paid_at',v_order.paid_at,'deleted_at',v_order.deleted_at
 ),'items',v_items,'evidence',v_evidence,'history',v_history,'internal_notes',v_internal_notes);
end
$function$;
commit;