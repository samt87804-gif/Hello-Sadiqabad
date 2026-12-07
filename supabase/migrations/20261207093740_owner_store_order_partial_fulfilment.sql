-- Owner Store Orders partial fulfilment and immutable shipment history.
begin;
alter table private.store_orders add column dispatch_tracking_required boolean not null default true;
update private.store_orders set dispatch_tracking_required=false;

create table private.store_order_dispatches (
 id uuid primary key default gen_random_uuid(),
 order_id uuid not null references private.store_orders(id) on delete restrict,
 business_id uuid not null references public.businesses(id) on delete restrict,
 dispatch_number integer not null check(dispatch_number>0),
 note text check(note is null or char_length(btrim(note)) between 3 and 500),
 actor_id uuid not null,
 created_at timestamptz not null default now(),
 unique(order_id,dispatch_number)
);
create index store_order_dispatches_order_created_idx on private.store_order_dispatches(order_id,created_at,id);
create table private.store_order_dispatch_items (
 id uuid primary key default gen_random_uuid(),
 dispatch_id uuid not null references private.store_order_dispatches(id) on delete restrict,
 order_item_id uuid not null references private.store_order_items(id) on delete restrict,
 quantity integer not null check(quantity between 1 and 99),
 created_at timestamptz not null default now(),
 unique(dispatch_id,order_item_id)
);
create index store_order_dispatch_items_order_item_idx on private.store_order_dispatch_items(order_item_id,dispatch_id);
alter table private.store_order_dispatches enable row level security;
alter table private.store_order_dispatch_items enable row level security;
revoke all on table private.store_order_dispatches,private.store_order_dispatch_items from public,anon,authenticated,service_role;

create or replace function private.prevent_store_order_dispatch_mutation()
returns trigger language plpgsql set search_path=''
as $function$ begin raise exception 'Order dispatch records are append-only' using errcode='42501'; end $function$;
revoke all on function private.prevent_store_order_dispatch_mutation() from public,anon,authenticated,service_role;
create trigger store_order_dispatches_immutable before update or delete on private.store_order_dispatches for each row execute function private.prevent_store_order_dispatch_mutation();
create trigger store_order_dispatch_items_immutable before update or delete on private.store_order_dispatch_items for each row execute function private.prevent_store_order_dispatch_mutation();

create or replace function private.owner_record_store_order_dispatch(p_order_id uuid,p_items jsonb,p_note text default null)
returns jsonb language plpgsql security definer set search_path=''
as $function$
declare
 v_owner_id uuid:=auth.uid(); v_order private.store_orders%rowtype; v_dispatch_id uuid;
 v_dispatch_number integer; v_item jsonb; v_order_item_id uuid; v_quantity integer;
 v_remaining integer; v_line_count integer:=0; v_note text:=nullif(btrim(coalesce(p_note,'')),'');
 v_result_items jsonb;
begin
 if v_owner_id is null or p_order_id is null or p_items is null or jsonb_typeof(p_items)<>'array'
   or jsonb_array_length(p_items)<1 or jsonb_array_length(p_items)>30 then
  raise exception 'Invalid partial dispatch request' using errcode='22023';
 end if;
 if v_note is not null and char_length(v_note) not between 3 and 500 then
  raise exception 'Dispatch note must contain 3 to 500 characters' using errcode='22023';
 end if;
 if not exists(select 1 from public.profiles p where p.id=v_owner_id and p.role='owner' and p.is_active=true) then
  raise exception 'Active Owner account required' using errcode='42501';
 end if;
 select o.* into v_order from private.store_orders o join public.businesses b on b.id=o.business_id and b.owner_id=v_owner_id
 where o.id=p_order_id and o.deleted_at is null for update of o;
 if not found then raise exception 'Order was not found' using errcode='P0002'; end if;
 if v_order.fulfillment_status not in ('ready','out_for_delivery') then
  raise exception 'Partial dispatch is available only for Ready or Out for delivery orders' using errcode='22023';
 end if;
 if v_order.payment_method not in ('cod','cash') and v_order.payment_status<>'verified' then
  raise exception 'Manual payment must be verified before dispatch' using errcode='42501';
 end if;
 if exists(select 1 from jsonb_array_elements(p_items) x(value) group by x.value->>'order_item_id' having count(*)>1) then
  raise exception 'Duplicate order lines are not allowed' using errcode='22023';
 end if;
 select count(*)+1 into v_dispatch_number from private.store_order_dispatches d where d.order_id=p_order_id;
 insert into private.store_order_dispatches(order_id,business_id,dispatch_number,note,actor_id)
 values(p_order_id,v_order.business_id,v_dispatch_number,v_note,v_owner_id) returning id into v_dispatch_id;
 for v_item in select value from jsonb_array_elements(p_items)
 loop
  if jsonb_typeof(v_item)<>'object' or coalesce(v_item->>'order_item_id','') !~ '^[0-9a-fA-F-]{36}$'
    or coalesce(v_item->>'quantity','') !~ '^[0-9]{1,2}$' then
   raise exception 'Invalid dispatch line' using errcode='22023';
  end if;
  v_order_item_id:=(v_item->>'order_item_id')::uuid; v_quantity:=(v_item->>'quantity')::integer;
  if v_quantity<1 or v_quantity>99 then raise exception 'Dispatch quantity must be between 1 and 99' using errcode='22023'; end if;
  select greatest(i.quantity-coalesce(sum(di.quantity),0),0) into v_remaining
  from private.store_order_items i left join private.store_order_dispatch_items di on di.order_item_id=i.id
  where i.id=v_order_item_id and i.order_id=p_order_id group by i.id,i.quantity;
  if not found then raise exception 'Order item was not found' using errcode='22023'; end if;
  if v_quantity>v_remaining then raise exception 'Dispatch quantity exceeds the remaining quantity for an order item' using errcode='22023'; end if;
  insert into private.store_order_dispatch_items(dispatch_id,order_item_id,quantity) values(v_dispatch_id,v_order_item_id,v_quantity);
  v_line_count:=v_line_count+1;
 end loop;
 update private.store_orders set fulfillment_status='out_for_delivery',updated_at=now()
 where id=p_order_id and fulfillment_status='ready';
 select coalesce(jsonb_agg(jsonb_build_object('order_item_id',i.id,'product_name_en',i.product_name_en,
  'variant_name_en',i.variant_name_en,'quantity',di.quantity) order by i.created_at),'[]'::jsonb)
 into v_result_items from private.store_order_dispatch_items di join private.store_order_items i on i.id=di.order_item_id
 where di.dispatch_id=v_dispatch_id;
 insert into public.audit_logs(actor_id,action,entity,entity_id,details)
 values(v_owner_id,'owner.store_order_partially_dispatched','store_order',p_order_id::text,
  jsonb_build_object('business_id',v_order.business_id,'dispatch_id',v_dispatch_id,'dispatch_number',v_dispatch_number,'line_count',v_line_count));
 return jsonb_build_object('dispatch_id',v_dispatch_id,'dispatch_number',v_dispatch_number,'order_id',p_order_id,
  'fulfillment_status','out_for_delivery','items',v_result_items);
end
$function$;
revoke all on function private.owner_record_store_order_dispatch(uuid,jsonb,text) from public,anon,authenticated,service_role;
grant execute on function private.owner_record_store_order_dispatch(uuid,jsonb,text) to authenticated;
create or replace function public.owner_record_store_order_dispatch(p_order_id uuid,p_items jsonb,p_note text default null)
returns jsonb language plpgsql security invoker set search_path=''
as $function$ begin perform private.owner_require_order_plan(p_order_id,'basic'); return private.owner_record_store_order_dispatch(p_order_id,p_items,p_note); end $function$;
revoke all on function public.owner_record_store_order_dispatch(uuid,jsonb,text) from public,anon,authenticated;
grant execute on function public.owner_record_store_order_dispatch(uuid,jsonb,text) to authenticated;

create or replace function private.owner_update_store_order_fulfillment(p_order_id uuid,p_next_status text,p_decision_reason text,p_cancellation_reason text)
returns jsonb language plpgsql security definer set search_path=''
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
 select o.* into v_order from private.store_orders o join public.businesses b on b.id=o.business_id and b.owner_id=v_owner_id
 where o.id=p_order_id and o.deleted_at is null for update of o;
 if not found then raise exception 'Order was not found' using errcode='P0002'; end if;
 v_allowed:=case v_order.fulfillment_status
  when 'pending' then p_next_status in ('accepted','rejected','cancelled')
  when 'accepted' then p_next_status in ('processing','cancelled')
  when 'processing' then p_next_status in ('ready','cancelled')
  when 'ready' then p_next_status in ('out_for_delivery','completed','cancelled')
  when 'out_for_delivery' then p_next_status in ('completed','cancelled') else false end;
 if not v_allowed then raise exception 'This fulfilment transition is not allowed' using errcode='22023'; end if;
 if p_next_status in ('processing','ready','out_for_delivery','completed')
  and v_order.payment_method not in ('cod','cash') and v_order.payment_status<>'verified' then
  raise exception 'Manual payment must be verified before fulfilment proceeds' using errcode='42501';
 end if;
 if p_next_status in ('cancelled','rejected') and v_order.payment_status in ('pending_verification','verified','cash_received') then
  raise exception 'This order cannot be cancelled or rejected in its current payment state' using errcode='42501';
 end if;
 if p_next_status='completed' and v_order.dispatch_tracking_required and exists(
  select 1 from private.store_order_items i where i.order_id=p_order_id
   and i.quantity>coalesce((select sum(di.quantity) from private.store_order_dispatch_items di where di.order_item_id=i.id),0)
 ) then raise exception 'Dispatch all remaining item quantities before completing this order' using errcode='22023'; end if;
 if p_next_status='cancelled' and exists(select 1 from private.store_order_dispatches d where d.order_id=p_order_id) then
  raise exception 'Partial dispatch cannot be cancelled; complete delivery or use the future return workflow' using errcode='42501';
 end if;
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
  jsonb_build_object('business_id',v_order.business_id,'from',v_order.fulfillment_status,'to',p_next_status,
   'payment_status',v_order.payment_status,'decision_reason',case when p_next_status in ('accepted','rejected') then v_decision_reason else null end,
   'cancellation_reason',case when p_next_status='cancelled' then v_cancellation_reason else null end));
 return jsonb_build_object('order_id',p_order_id,'fulfillment_status',p_next_status,'payment_status',v_order.payment_status,
  'decision_reason',case when p_next_status in ('accepted','rejected') then v_decision_reason else null end,
  'cancellation_reason',case when p_next_status='cancelled' then v_cancellation_reason else null end);
end
$function$;

do $migration$
declare v_definition text; v_dispatch_query text;
begin
 v_definition:=pg_get_functiondef('private.owner_get_store_order_detail(uuid)'::regprocedure);
 v_definition:=replace(v_definition,'v_internal_notes jsonb;','v_internal_notes jsonb; v_dispatches jsonb;');
 v_definition:=replace(v_definition,'''quantity'',i.quantity,''unit_price_pkr''',
  '''quantity'',i.quantity,''dispatched_quantity'',coalesce((select sum(di.quantity)::integer from private.store_order_dispatch_items di where di.order_item_id=i.id),0),''remaining_quantity'',greatest(i.quantity-coalesce((select sum(di.quantity)::integer from private.store_order_dispatch_items di where di.order_item_id=i.id),0),0),''unit_price_pkr''');
 v_dispatch_query:=E' v_internal_notes:=private.owner_list_store_order_internal_notes(p_order_id);\n select coalesce(jsonb_agg(jsonb_build_object(''dispatch_id'',d.id,''dispatch_number'',d.dispatch_number,''note'',d.note,''actor_label'',case when d.actor_id=v_owner_id then ''You'' else ''Owner'' end,''created_at'',d.created_at,''items'',coalesce((select jsonb_agg(jsonb_build_object(''order_item_id'',i.id,''product_name_en'',i.product_name_en,''variant_name_en'',i.variant_name_en,''quantity'',di.quantity) order by i.created_at) from private.store_order_dispatch_items di join private.store_order_items i on i.id=di.order_item_id where di.dispatch_id=d.id),''[]''::jsonb)) order by d.dispatch_number),''[]''::jsonb) into v_dispatches from private.store_order_dispatches d where d.order_id=p_order_id;';
 v_definition:=replace(v_definition,'v_internal_notes:=private.owner_list_store_order_internal_notes(p_order_id);',v_dispatch_query);
 v_definition:=replace(v_definition,'''paid_at'',v_order.paid_at,''deleted_at'',v_order.deleted_at',
  '''paid_at'',v_order.paid_at,''deleted_at'',v_order.deleted_at,''dispatch_tracking_required'',v_order.dispatch_tracking_required');
 v_definition:=replace(v_definition,'''internal_notes'',v_internal_notes);','''internal_notes'',v_internal_notes,''dispatches'',v_dispatches);');
 v_definition:=replace(v_definition,'''owner.store_order_delivery_attempt_failed'');',
  '''owner.store_order_delivery_attempt_failed'',''owner.store_order_partially_dispatched'');');
 if position('v_dispatches' in v_definition)=0 or position('dispatch_tracking_required' in v_definition)=0 then
  raise exception 'Could not safely extend Owner order detail with dispatch data';
 end if;
 execute v_definition;
end
$migration$;
commit;