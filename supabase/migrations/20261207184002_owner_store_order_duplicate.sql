-- Duplicate an Owner-visible Store Order into a fresh Owner Manual cash-due order.
-- Payment evidence, fulfilment/dispatch/decision history and private notes are never copied.

create or replace function private.owner_duplicate_store_order(p_order_id uuid)
returns jsonb language plpgsql security definer set search_path=''
as $function$
declare
 v_owner_id uuid:=auth.uid(); v_source private.store_orders%rowtype; v_business_city_id uuid;
 v_customer_id uuid; v_new_order_id uuid:=gen_random_uuid(); v_order_number text;
 v_item record; v_item_count integer:=0; v_subtotal numeric(12,2):=0; v_total numeric(12,2);
begin
 if v_owner_id is null or p_order_id is null then raise exception 'Invalid duplicate order request' using errcode='22023'; end if;
 if not exists(select 1 from public.profiles p where p.id=v_owner_id and p.role='owner' and p.is_active=true) then
  raise exception 'Active Owner account required' using errcode='42501'; end if;
 select o.* into v_source from private.store_orders o
 join public.businesses b on b.id=o.business_id and b.owner_id=v_owner_id
 where o.id=p_order_id and o.deleted_at is null for update of o;
 if not found then raise exception 'Source order was not found or is archived' using errcode='P0002'; end if;
 perform private.owner_require_business_plan(v_source.business_id,'premium');
 select b.city_id into v_business_city_id from public.businesses b where b.id=v_source.business_id;
 if not exists(select 1 from public.areas a where a.id=v_source.area_id and a.city_id=v_business_city_id and a.is_active=true) then
  raise exception 'The original delivery area is no longer active. Update the delivery area before duplicating this order' using errcode='22023'; end if;
 if not exists(select 1 from private.store_order_items i where i.order_id=p_order_id) then
  raise exception 'The source order has no items and cannot be duplicated' using errcode='22023'; end if;
 select count(*) into v_item_count from private.store_order_items i where i.order_id=p_order_id;
 if v_item_count>30 then raise exception 'The source order has too many items to duplicate' using errcode='22023'; end if;
 if v_source.customer_id is not null then
  select c.id into v_customer_id from private.business_customers c
  where c.id=v_source.customer_id and c.business_id=v_source.business_id and c.archived_at is null;
 end if;
 for v_item in select i.* from private.store_order_items i where i.order_id=p_order_id order by i.created_at,i.id loop
  if not exists(select 1 from public.business_products p where p.id=v_item.product_id
   and p.business_id=v_source.business_id and p.is_active=true and p.deleted_at is null) then
   raise exception 'Product "%" is no longer active. Update the original order items before duplicating',v_item.product_name_en using errcode='22023';
  end if;
  if v_item.variant_id is not null and not exists(select 1 from public.business_product_variants v
   where v.id=v_item.variant_id and v.product_id=v_item.product_id and v.business_id=v_source.business_id and v.is_active=true) then
   raise exception 'Variant "%" is no longer active. Update the original order items before duplicating',coalesce(v_item.variant_name_en,'selected variant') using errcode='22023';
  end if;
  if v_item.quantity not between 1 and 99 or v_item.unit_price_pkr<0
   or v_item.line_total_pkr<>(v_item.unit_price_pkr*v_item.quantity)::numeric then
   raise exception 'The source order contains an invalid item snapshot' using errcode='22023'; end if;
  v_subtotal:=v_subtotal+v_item.line_total_pkr;
 end loop;
 if v_subtotal<>v_source.items_subtotal_pkr then
  raise exception 'The source order item total does not match its saved subtotal; it cannot be duplicated safely' using errcode='22023'; end if;
 v_total:=v_subtotal+v_source.delivery_fee_pkr;
 if v_total>999999999.99 then raise exception 'Duplicated order total exceeds the allowed limit' using errcode='22023'; end if;
 v_order_number:='HS-'||to_char(clock_timestamp(),'YYMMDD')||'-'||upper(substr(replace(gen_random_uuid()::text,'-',''),1,8));
 insert into private.store_orders(id,business_id,order_number,idempotency_key,request_hash,guest_token_hash,
  customer_name,phone_e164,delivery_address,area_id,items_subtotal_pkr,delivery_fee_pkr,total_pkr,
  payment_method,payment_status,fulfillment_status,order_source,customer_id,paid_at,delivery_instructions,dispatch_tracking_required)
 values(v_new_order_id,v_source.business_id,v_order_number,gen_random_uuid(),repeat(md5(v_new_order_id::text),2),
  repeat(md5(gen_random_uuid()::text),2),v_source.customer_name,v_source.phone_e164,v_source.delivery_address,
  v_source.area_id,v_subtotal,v_source.delivery_fee_pkr,v_total,'cash','cash_due','pending','owner_manual',
  v_customer_id,null,v_source.delivery_instructions,true);
 for v_item in select i.* from private.store_order_items i where i.order_id=p_order_id order by i.created_at,i.id loop
  insert into private.store_order_items(order_id,product_id,variant_id,product_name_en,product_name_ur,
   variant_name_en,variant_name_ur,quantity,unit_price_pkr,line_total_pkr)
  values(v_new_order_id,v_item.product_id,v_item.variant_id,v_item.product_name_en,v_item.product_name_ur,
   v_item.variant_name_en,v_item.variant_name_ur,v_item.quantity,v_item.unit_price_pkr,v_item.line_total_pkr);
 end loop;
 insert into public.audit_logs(actor_id,action,entity,entity_id,details)
 values(v_owner_id,'owner.store_order_duplicated','store_order',v_new_order_id::text,
  jsonb_build_object('business_id',v_source.business_id,'source_order_id',v_source.id,
   'source_order_number',v_source.order_number,'item_count',v_item_count,'total_pkr',v_total,
   'payment_method','cash','payment_status','cash_due'));
 return jsonb_build_object('order_id',v_new_order_id,'order_number',v_order_number,'source_order_id',v_source.id,
  'total_pkr',v_total,'payment_method','cash','payment_status','cash_due','fulfillment_status','pending','item_count',v_item_count);
end
$function$;
revoke all on function private.owner_duplicate_store_order(uuid) from public,anon,authenticated,service_role;
grant execute on function private.owner_duplicate_store_order(uuid) to authenticated;

create or replace function public.owner_duplicate_store_order(p_order_id uuid)
returns jsonb language plpgsql security invoker set search_path=''
as $function$
begin
 perform private.owner_require_order_plan(p_order_id,'premium');
 return private.owner_duplicate_store_order(p_order_id);
end
$function$;
revoke all on function public.owner_duplicate_store_order(uuid) from public,anon,authenticated,service_role;
grant execute on function public.owner_duplicate_store_order(uuid) to authenticated;

create or replace function private.owner_get_store_order_detail(p_order_id uuid)
returns jsonb language plpgsql security definer set search_path=''
as $function$
declare
 v_owner_id uuid:=auth.uid(); v_order private.store_orders%rowtype;
 v_business_name text; v_area_name_en text; v_area_name_ur text;
 v_items jsonb; v_evidence jsonb; v_history jsonb; v_internal_notes jsonb; v_dispatches jsonb;
begin
 if v_owner_id is null or not exists(select 1 from public.profiles p where p.id=v_owner_id and p.role='owner' and p.is_active=true) then
  raise exception 'Active Owner account required' using errcode='42501';
 end if;
 select o.* into v_order from private.store_orders o join public.businesses b on b.id=o.business_id and b.owner_id=v_owner_id where o.id=p_order_id;
 if not found then raise exception 'Order was not found' using errcode='P0002'; end if;
 select b.name_en,a.name_en,a.name_ur into v_business_name,v_area_name_en,v_area_name_ur
 from public.businesses b left join public.areas a on a.id=v_order.area_id where b.id=v_order.business_id;
 select coalesce(jsonb_agg(jsonb_build_object('id',i.id,'product_id',i.product_id,'variant_id',i.variant_id,
  'product_name_en',i.product_name_en,'product_name_ur',i.product_name_ur,'variant_name_en',i.variant_name_en,
  'variant_name_ur',i.variant_name_ur,'quantity',i.quantity,'dispatched_quantity',coalesce(d.dispatched_quantity,0),
  'remaining_quantity',greatest(i.quantity-coalesce(d.dispatched_quantity,0),0),
  'unit_price_pkr',i.unit_price_pkr,'line_total_pkr',i.line_total_pkr) order by i.created_at),'[]'::jsonb)
 into v_items from private.store_order_items i
 left join lateral (select sum(di.quantity)::integer as dispatched_quantity from private.store_order_dispatch_items di where di.order_item_id=i.id) d on true
 where i.order_id=p_order_id;
 select coalesce(jsonb_agg(jsonb_build_object('evidence_id',e.id,'transaction_reference',e.transaction_reference,'status',e.status,
  'size_bytes',e.size_bytes,'submitted_at',e.submitted_at,'reviewed_at',e.reviewed_at,'rejection_reason',e.rejection_reason)
  order by e.created_at desc),'[]'::jsonb) into v_evidence from private.store_order_payment_evidence e where e.order_id=p_order_id;
 select coalesce(jsonb_agg(jsonb_build_object('dispatch_id',d.id,'dispatch_number',d.dispatch_number,'note',d.note,
  'actor_label',case when d.actor_id=v_owner_id then 'You' else 'Owner' end,'created_at',d.created_at,
  'items',coalesce((select jsonb_agg(jsonb_build_object('order_item_id',i.id,'product_name_en',i.product_name_en,
   'variant_name_en',i.variant_name_en,'quantity',di.quantity) order by i.created_at)
   from private.store_order_dispatch_items di join private.store_order_items i on i.id=di.order_item_id where di.dispatch_id=d.id),'[]'::jsonb)
 ) order by d.dispatch_number),'[]'::jsonb) into v_dispatches from private.store_order_dispatches d where d.order_id=p_order_id;
 select coalesce(jsonb_agg(jsonb_build_object('event_id',al.id,'action',al.action,
  'actor_label',case when al.actor_id is null then 'Customer' when al.actor_id=v_owner_id then 'Owner' else null end,
  'created_at',al.created_at,'from_status',al.details->>'from','to_status',al.details->>'to',
  'payment_status',al.details->>'payment_status','decision_reason',al.details->>'decision_reason',
  'rejection_reason',coalesce(al.details->>'rejection_reason',e.rejection_reason),
  'cancellation_reason',al.details->>'cancellation_reason','delivery_outcome',al.details->>'delivery_outcome',
  'delivery_reason',al.details->>'delivery_reason','attempt_number',nullif(al.details->>'attempt_number','')::integer,
  'source_order_number',al.details->>'source_order_number')
  order by al.created_at,al.id),'[]'::jsonb) into v_history
 from public.audit_logs al left join private.store_order_payment_evidence e
  on e.id::text=al.details->>'evidence_id' and e.order_id=p_order_id
 where al.entity='store_order' and al.entity_id=p_order_id::text and al.details->>'business_id'=v_order.business_id::text
 and al.action in ('guest.store_order_created','guest.store_payment_proof_submitted','owner.store_payment_proof_verify',
  'owner.store_payment_proof_reject','owner.store_order_fulfillment_updated','owner.store_order_cash_received',
  'owner.store_order_created_manual','owner.store_order_updated','owner.store_order_archived',
  'owner.store_order_delivery_attempt_failed','owner.store_order_partially_dispatched','owner.store_order_duplicated');
 v_internal_notes:=private.owner_list_store_order_internal_notes(p_order_id);
 insert into public.audit_logs(actor_id,action,entity,entity_id,details)
 values(v_owner_id,'owner.store_order_viewed','store_order',p_order_id::text,jsonb_build_object('business_id',v_order.business_id));
 return jsonb_build_object('order',jsonb_build_object(
  'order_id',v_order.id,'order_number',v_order.order_number,'business_id',v_order.business_id,'business_name',v_business_name,
  'customer_name',v_order.customer_name,'phone',v_order.phone_e164,'delivery_address',v_order.delivery_address,
  'delivery_instructions',v_order.delivery_instructions,'area_id',v_order.area_id,'area_name_en',v_area_name_en,'area_name_ur',v_area_name_ur,
  'items_subtotal_pkr',v_order.items_subtotal_pkr,'delivery_fee_pkr',v_order.delivery_fee_pkr,'total_pkr',v_order.total_pkr,
  'payment_method',v_order.payment_method,'payment_status',v_order.payment_status,'fulfillment_status',v_order.fulfillment_status,
  'created_at',v_order.created_at,'updated_at',v_order.updated_at,'completed_at',v_order.completed_at,
  'cancelled_at',v_order.cancelled_at,'cancellation_reason',v_order.cancellation_reason,
  'dispatch_tracking_required',v_order.dispatch_tracking_required,'order_source',v_order.order_source,
  'customer_id',v_order.customer_id,'paid_at',v_order.paid_at,'deleted_at',v_order.deleted_at
 ),'items',v_items,'evidence',v_evidence,'history',v_history,'internal_notes',v_internal_notes,'dispatches',v_dispatches);
end
$function$;
