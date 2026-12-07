-- Separate order rejection from cancellation and payment-proof rejection.
begin;
alter table private.store_orders drop constraint store_orders_fulfillment_status_check;
alter table private.store_orders add constraint store_orders_fulfillment_status_check
  check (fulfillment_status = any (array['pending'::text,'accepted'::text,'rejected'::text,'processing'::text,'ready'::text,'out_for_delivery'::text,'completed'::text,'cancelled'::text]));

create or replace function private.owner_update_store_order_fulfillment(
  p_order_id uuid,p_next_status text,p_decision_reason text,p_cancellation_reason text
) returns jsonb language plpgsql security definer set search_path = ''
as $function$
declare
  v_owner_id uuid:=auth.uid(); v_order private.store_orders%rowtype; v_allowed boolean:=false;
  v_decision_reason text:=nullif(btrim(coalesce(p_decision_reason,'')),'');
  v_cancellation_reason text:=nullif(btrim(coalesce(p_cancellation_reason,'')),'');
begin
  if v_owner_id is null or p_next_status not in ('accepted','rejected','processing','ready','out_for_delivery','completed','cancelled') then raise exception 'Invalid fulfilment request' using errcode='22023'; end if;
  if not exists(select 1 from public.profiles p where p.id=v_owner_id and p.role='owner' and p.is_active=true) then raise exception 'Active Owner account required' using errcode='42501'; end if;
  if p_next_status in ('accepted','rejected') and (v_decision_reason is null or char_length(v_decision_reason) not between 3 and 500) then raise exception 'An accept/reject decision reason of 3 to 500 characters is required' using errcode='22023'; end if;
  if p_next_status not in ('accepted','rejected') and p_decision_reason is not null then raise exception 'Decision reason is only accepted when accepting or rejecting an order' using errcode='22023'; end if;
  if p_next_status='cancelled' and (v_cancellation_reason is null or char_length(v_cancellation_reason) not between 3 and 500) then raise exception 'A cancellation reason of 3 to 500 characters is required' using errcode='22023'; end if;
  if p_next_status<>'cancelled' and p_cancellation_reason is not null then raise exception 'Cancellation reason is only accepted when cancelling an order' using errcode='22023'; end if;
  select o.* into v_order from private.store_orders o join public.businesses b on b.id=o.business_id and b.owner_id=v_owner_id where o.id=p_order_id and o.deleted_at is null for update of o;
  if not found then raise exception 'Order was not found' using errcode='P0002'; end if;
  v_allowed:=case v_order.fulfillment_status
    when 'pending' then p_next_status in ('accepted','rejected','cancelled')
    when 'accepted' then p_next_status in ('processing','cancelled')
    when 'processing' then p_next_status in ('ready','cancelled')
    when 'ready' then p_next_status in ('out_for_delivery','completed','cancelled')
    when 'out_for_delivery' then p_next_status in ('completed','cancelled')
    else false end;
  if not v_allowed then raise exception 'This fulfilment transition is not allowed' using errcode='22023'; end if;
  if p_next_status in ('processing','ready','out_for_delivery','completed') and v_order.payment_method not in ('cod','cash') and v_order.payment_status<>'verified' then raise exception 'Manual payment must be verified before fulfilment proceeds' using errcode='42501'; end if;
  if p_next_status in ('cancelled','rejected') and v_order.payment_status in ('pending_verification','verified','cash_received') then raise exception 'This order cannot be cancelled or rejected in its current payment state' using errcode='42501'; end if;
  update private.store_orders set fulfillment_status=p_next_status,
    cancellation_reason=case when p_next_status='cancelled' then v_cancellation_reason else cancellation_reason end,
    completed_at=case when p_next_status='completed' then coalesce(completed_at,now()) else completed_at end,
    cancelled_at=case when p_next_status='cancelled' then coalesce(cancelled_at,now()) else cancelled_at end,
    updated_at=now() where id=p_order_id;
  if p_next_status in ('completed','cancelled') then
    update private.store_order_payment_evidence set retention_delete_after=coalesce(retention_delete_after,now()+interval '180 days'),updated_at=now()
    where order_id=p_order_id and status in ('submitted','verified','rejected');
  end if;
  insert into public.audit_logs(actor_id,action,entity,entity_id,details)
  values(v_owner_id,'owner.store_order_fulfillment_updated','store_order',p_order_id::text,
    jsonb_build_object('business_id',v_order.business_id,'from',v_order.fulfillment_status,'to',p_next_status,'payment_status',v_order.payment_status,
      'decision_reason',case when p_next_status in ('accepted','rejected') then v_decision_reason else null end,
      'cancellation_reason',case when p_next_status='cancelled' then v_cancellation_reason else null end));
  return jsonb_build_object('order_id',p_order_id,'fulfillment_status',p_next_status,'payment_status',v_order.payment_status,
    'decision_reason',case when p_next_status in ('accepted','rejected') then v_decision_reason else null end,
    'cancellation_reason',case when p_next_status='cancelled' then v_cancellation_reason else null end);
end
$function$;

create or replace function private.owner_update_store_order_fulfillment(p_order_id uuid,p_next_status text,p_cancellation_reason text)
returns jsonb language sql security definer set search_path=''
as $function$ select private.owner_update_store_order_fulfillment(p_order_id,p_next_status,null::text,p_cancellation_reason) $function$;
create or replace function private.owner_update_store_order_fulfillment(p_order_id uuid,p_next_status text)
returns jsonb language sql security definer set search_path=''
as $function$ select private.owner_update_store_order_fulfillment(p_order_id,p_next_status,null::text) $function$;

create or replace function public.owner_update_store_order_fulfillment(p_order_id uuid,p_next_status text,p_decision_reason text,p_cancellation_reason text)
returns jsonb language plpgsql security invoker set search_path=''
as $function$
begin
  perform private.owner_require_order_plan(p_order_id,'basic');
  return private.owner_update_store_order_fulfillment(p_order_id,p_next_status,p_decision_reason,p_cancellation_reason);
end
$function$;
revoke all on function private.owner_update_store_order_fulfillment(uuid,text,text,text) from public,anon,authenticated,service_role;
grant execute on function private.owner_update_store_order_fulfillment(uuid,text,text,text) to authenticated;
revoke all on function public.owner_update_store_order_fulfillment(uuid,text,text,text) from public,anon,authenticated;
grant execute on function public.owner_update_store_order_fulfillment(uuid,text,text,text) to authenticated;

create or replace function private.owner_get_store_order_kpis(p_business_id uuid,p_from_date date,p_to_date date)
returns jsonb language plpgsql security definer set search_path=''
as $function$
declare v_owner_id uuid:=auth.uid(); v_result jsonb;
begin
  if v_owner_id is null or p_business_id is null then raise exception 'Invalid order KPI request' using errcode='22023'; end if;
  if p_from_date is not null and p_to_date is not null and p_from_date>p_to_date then raise exception 'Start date cannot be after end date' using errcode='22023'; end if;
  if not exists(select 1 from public.profiles p where p.id=v_owner_id and p.role='owner' and p.is_active=true)
    or not exists(select 1 from public.businesses b where b.id=p_business_id and b.owner_id=v_owner_id) then raise exception 'Business access denied' using errcode='42501'; end if;
  select jsonb_build_object('total_orders',count(*),'new_orders',count(*) filter(where o.fulfillment_status='pending'),
    'processing_orders',count(*) filter(where o.fulfillment_status in ('accepted','processing')),
    'ready_to_ship_orders',count(*) filter(where o.fulfillment_status='ready'),
    'out_for_delivery_orders',count(*) filter(where o.fulfillment_status='out_for_delivery'),
    'delivered_orders',count(*) filter(where o.fulfillment_status='completed'),
    'cancelled_orders',count(*) filter(where o.fulfillment_status='cancelled'),
    'rejected_orders',count(*) filter(where o.fulfillment_status='rejected'),
    'payment_pending_orders',count(*) filter(where o.payment_status in ('awaiting_proof','pending_verification')),
    'payment_rejected_orders',count(*) filter(where o.payment_status='rejected'),
    'cash_due_orders',count(*) filter(where o.payment_status='cash_due'))
  into v_result from private.store_orders o where o.business_id=p_business_id and o.deleted_at is null
    and (p_from_date is null or o.created_at >= (p_from_date::timestamp at time zone 'Asia/Karachi'))
    and (p_to_date is null or o.created_at < ((p_to_date+1)::timestamp at time zone 'Asia/Karachi'));
  insert into public.audit_logs(actor_id,action,entity,entity_id,details)
  values(v_owner_id,'owner.store_order_kpis_viewed','business',p_business_id::text,jsonb_build_object('from_date',p_from_date,'to_date',p_to_date));
  return v_result;
end
$function$;

do $migration$
declare v_definition text;
begin
  v_definition:=pg_get_functiondef('private.owner_get_store_order_detail(uuid)'::regprocedure);
  v_definition:=replace(v_definition,'''payment_status'',al.details->>''payment_status'',','''payment_status'',al.details->>''payment_status'',''decision_reason'',al.details->>''decision_reason'',');
  if v_definition not like '%decision_reason%' then raise exception 'Could not safely extend Owner order history with decision reasons'; end if;
  execute v_definition;
end
$migration$;
commit;
