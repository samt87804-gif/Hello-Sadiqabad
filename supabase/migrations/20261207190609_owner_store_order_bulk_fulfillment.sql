-- Atomic, idempotent Owner bulk fulfilment updates with per-order audit events.
begin;
-- Atomic, idempotent Owner bulk fulfilment updates with per-order audit events.
create table private.store_order_bulk_action_requests (
 id bigint generated always as identity primary key,
 owner_id uuid not null,
 business_id uuid not null references public.businesses(id) on delete restrict,
 request_id uuid not null,
 request_hash text not null check(request_hash ~ '^[0-9a-f]{32}$'),
 result jsonb not null,
 created_at timestamptz not null default now(),
 unique(owner_id,request_id)
);
alter table private.store_order_bulk_action_requests enable row level security;
revoke all on table private.store_order_bulk_action_requests from public,anon,authenticated,service_role;
create or replace function private.prevent_store_order_bulk_request_mutation()
returns trigger language plpgsql set search_path=''
as $function$ begin raise exception 'Bulk action idempotency records are append-only' using errcode='42501'; end $function$;
revoke all on function private.prevent_store_order_bulk_request_mutation() from public,anon,authenticated,service_role;
create trigger store_order_bulk_action_requests_immutable before update or delete
on private.store_order_bulk_action_requests for each row execute function private.prevent_store_order_bulk_request_mutation();

create or replace function private.owner_bulk_update_store_order_fulfillment(
 p_business_id uuid,p_order_ids uuid[],p_next_status text,p_decision_reason text,p_request_id uuid
) returns jsonb language plpgsql security definer set search_path=''
as $function$
declare
 v_owner_id uuid:=auth.uid(); v_reason text:=nullif(btrim(coalesce(p_decision_reason,'')),'');
 v_hash text; v_existing private.store_order_bulk_action_requests%rowtype;
 v_result jsonb; v_rows jsonb:='[]'::jsonb; v_order_id uuid; v_order_count integer;
begin
 if v_owner_id is null or p_business_id is null or p_request_id is null or p_next_status is null
  or p_next_status not in ('accepted','processing','ready','out_for_delivery','completed')
  or p_order_ids is null or cardinality(p_order_ids) not between 2 and 30 then
  raise exception 'Select 2 to 30 orders and a supported fulfilment status' using errcode='22023';
 end if;
 if not exists(select 1 from public.profiles p where p.id=v_owner_id and p.role='owner' and p.is_active=true) then
  raise exception 'Active Owner account required' using errcode='42501';
 end if;
 if not exists(select 1 from public.businesses b where b.id=p_business_id and b.owner_id=v_owner_id) then
  raise exception 'Business not found or not owned by this account' using errcode='42501';
 end if;
 perform private.owner_require_business_plan(p_business_id,'premium');
 if cardinality(p_order_ids)<>(select count(distinct item) from unnest(p_order_ids) as u(item)) then
  raise exception 'Duplicate order IDs are not allowed' using errcode='22023';
 end if;
 if p_next_status='accepted' and (v_reason is null or char_length(v_reason) not between 3 and 500) then
  raise exception 'An accept decision reason of 3 to 500 characters is required' using errcode='22023';
 end if;
 if p_next_status<>'accepted' and p_decision_reason is not null then
  raise exception 'Decision reason is only accepted when accepting orders' using errcode='22023';
 end if;
 v_hash:=md5(p_business_id::text||'|'||array_to_string(array(select item::text from unnest(p_order_ids) as u(item) order by item),',')||'|'||p_next_status||'|'||coalesce(v_reason,''));
 perform pg_advisory_xact_lock(hashtextextended(v_owner_id::text||p_request_id::text,0));
 select * into v_existing from private.store_order_bulk_action_requests where owner_id=v_owner_id and request_id=p_request_id;
 if found then
  if v_existing.request_hash<>v_hash or v_existing.business_id<>p_business_id then
   raise exception 'This bulk request ID was already used for a different action' using errcode='22023';
  end if;
  return v_existing.result;
 end if;
 select count(*) into v_order_count from private.store_orders o
 join public.businesses b on b.id=o.business_id and b.owner_id=v_owner_id
 where o.id=any(p_order_ids) and o.business_id=p_business_id and o.deleted_at is null;
 if v_order_count<>cardinality(p_order_ids) then
  raise exception 'One or more selected orders are unavailable for this business. No orders were changed.' using errcode='42501';
 end if;
 for v_order_id in select item from unnest(p_order_ids) as u(item) order by item loop
  perform private.owner_update_store_order_fulfillment(v_order_id,p_next_status,
   case when p_next_status='accepted' then v_reason else null end,null);
  v_rows:=v_rows||jsonb_build_array(jsonb_build_object('order_id',v_order_id,'fulfillment_status',p_next_status));
 end loop;
 v_result:=jsonb_build_object('request_id',p_request_id,'updated_count',cardinality(p_order_ids),'results',v_rows);
 insert into private.store_order_bulk_action_requests(owner_id,business_id,request_id,request_hash,result)
 values(v_owner_id,p_business_id,p_request_id,v_hash,v_result);
 return v_result;
end
$function$;
revoke all on function private.owner_bulk_update_store_order_fulfillment(uuid,uuid[],text,text,uuid) from public,anon,authenticated,service_role;
grant execute on function private.owner_bulk_update_store_order_fulfillment(uuid,uuid[],text,text,uuid) to authenticated;

create or replace function public.owner_bulk_update_store_order_fulfillment(
 p_business_id uuid,p_order_ids uuid[],p_next_status text,p_decision_reason text,p_request_id uuid
) returns jsonb language plpgsql security invoker set search_path=''
as $function$ begin return private.owner_bulk_update_store_order_fulfillment(p_business_id,p_order_ids,p_next_status,p_decision_reason,p_request_id); end $function$;
revoke all on function public.owner_bulk_update_store_order_fulfillment(uuid,uuid[],text,text,uuid) from public,anon,authenticated;
grant execute on function public.owner_bulk_update_store_order_fulfillment(uuid,uuid[],text,text,uuid) to authenticated;
commit;
