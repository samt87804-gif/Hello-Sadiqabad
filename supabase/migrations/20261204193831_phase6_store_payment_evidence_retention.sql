-- Install the retry-safe cleanup queue and generate its private cron token in Vault.
begin;
create extension if not exists pg_net with schema extensions;
create table private.store_payment_evidence_cleanup_secret_hash (
  name text primary key,
  token_hash text not null check(token_hash ~ '^[0-9a-f]{64}$'),
  created_at timestamptz not null default now()
);
alter table private.store_payment_evidence_cleanup_secret_hash enable row level security;
revoke all on private.store_payment_evidence_cleanup_secret_hash from public,anon,authenticated;
grant select,insert,update,delete on private.store_payment_evidence_cleanup_secret_hash to service_role;
do $secret$
declare v_token text := encode(extensions.gen_random_bytes(32),'hex');
begin
  insert into private.store_payment_evidence_cleanup_secret_hash(name,token_hash)
  values('store_payment_evidence_cleanup',encode(extensions.digest(convert_to(v_token,'UTF8'),'sha256'),'hex'));
  perform vault.create_secret(v_token,'hello_sadiqabad_store_evidence_cleanup_token',
    'Private token used only by the scheduled store payment evidence cleanup job',null);
end
$secret$;
create or replace function private.verify_store_payment_evidence_cleanup_token(p_token text)
returns boolean language sql security definer set search_path=''
as $function$
  select p_token is not null and char_length(p_token)=64 and exists(
    select 1 from private.store_payment_evidence_cleanup_secret_hash s
    where s.name='store_payment_evidence_cleanup'
      and s.token_hash=encode(extensions.digest(convert_to(p_token,'UTF8'),'sha256'),'hex')
  );
$function$;
create or replace function private.claim_expired_store_payment_evidence(p_limit integer default 25)
returns table(evidence_id uuid,order_id uuid,business_id uuid,object_key text)
language plpgsql security definer set search_path=''
as $function$
begin
  if p_limit is null or p_limit<1 or p_limit>100 then raise exception 'Invalid cleanup batch size' using errcode='22023'; end if;
  update private.store_order_payment_evidence
  set status='delete_retry',next_delete_at=now(),updated_at=now()
  where status='deleting' and updated_at<=now()-interval '15 minutes';
  return query
  with candidates as (
    select e.id from private.store_order_payment_evidence e
    where e.retention_delete_after is not null and e.retention_delete_after<=now()
      and e.status in ('submitted','verified','rejected','delete_retry')
      and (e.next_delete_at is null or e.next_delete_at<=now())
    order by e.retention_delete_after,e.created_at
    for update skip locked limit p_limit
  )
  update private.store_order_payment_evidence e
  set status='deleting',delete_attempts=e.delete_attempts+1,next_delete_at=null,updated_at=now()
  from candidates c where e.id=c.id
  returning e.id,e.order_id,e.business_id,e.object_key;
end
$function$;
create or replace function private.finish_store_payment_evidence_cleanup(p_evidence_id uuid,p_success boolean,p_error text default null)
returns boolean language plpgsql security definer set search_path=''
as $function$
declare v_evidence private.store_order_payment_evidence%rowtype; v_retry_hours integer;
begin
  select e.* into v_evidence from private.store_order_payment_evidence e where e.id=p_evidence_id for update;
  if not found then return false; end if;
  if p_success then
    insert into public.audit_logs(actor_id,action,entity,entity_id,details)
    values(null,'system.store_payment_evidence_deleted','store_order',v_evidence.order_id::text,
      jsonb_build_object('business_id',v_evidence.business_id,'evidence_id',v_evidence.id,'retention_days',180));
    delete from private.store_order_payment_evidence where id=p_evidence_id;
    return true;
  end if;
  v_retry_hours:=least(24,greatest(1,power(2,least(v_evidence.delete_attempts,5))::integer));
  update private.store_order_payment_evidence
  set status='delete_retry',next_delete_at=now()+make_interval(hours=>v_retry_hours),updated_at=now()
  where id=p_evidence_id;
  return false;
end
$function$;
create or replace function public.verify_store_payment_evidence_cleanup_token(p_token text)
returns boolean language sql security invoker set search_path=''
as $function$ select private.verify_store_payment_evidence_cleanup_token(p_token); $function$;
create or replace function public.claim_expired_store_payment_evidence(p_limit integer default 25)
returns table(evidence_id uuid,order_id uuid,business_id uuid,object_key text)
language sql security invoker set search_path=''
as $function$ select * from private.claim_expired_store_payment_evidence(p_limit); $function$;
create or replace function public.finish_store_payment_evidence_cleanup(p_evidence_id uuid,p_success boolean,p_error text default null)
returns boolean language sql security invoker set search_path=''
as $function$ select private.finish_store_payment_evidence_cleanup(p_evidence_id,p_success,p_error); $function$;
revoke all on function private.verify_store_payment_evidence_cleanup_token(text) from public,anon,authenticated;
revoke all on function private.claim_expired_store_payment_evidence(integer) from public,anon,authenticated;
revoke all on function private.finish_store_payment_evidence_cleanup(uuid,boolean,text) from public,anon,authenticated;
grant execute on function private.verify_store_payment_evidence_cleanup_token(text) to service_role;
grant execute on function private.claim_expired_store_payment_evidence(integer) to service_role;
grant execute on function private.finish_store_payment_evidence_cleanup(uuid,boolean,text) to service_role;
revoke all on function public.verify_store_payment_evidence_cleanup_token(text) from public,anon,authenticated;
revoke all on function public.claim_expired_store_payment_evidence(integer) from public,anon,authenticated;
revoke all on function public.finish_store_payment_evidence_cleanup(uuid,boolean,text) from public,anon,authenticated;
grant execute on function public.verify_store_payment_evidence_cleanup_token(text) to service_role;
grant execute on function public.claim_expired_store_payment_evidence(integer) to service_role;
grant execute on function public.finish_store_payment_evidence_cleanup(uuid,boolean,text) to service_role;
commit;
