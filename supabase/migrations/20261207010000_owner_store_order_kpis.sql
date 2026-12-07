begin;
CREATE OR REPLACE FUNCTION private.owner_get_store_order_kpis(p_business_id uuid,p_from_date date,p_to_date date)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO ''
AS $function$
declare v_owner_id uuid:=auth.uid(); v_result jsonb;
begin
 if v_owner_id is null or p_business_id is null then raise exception 'Invalid order KPI request' using errcode='22023'; end if;
 if p_from_date is not null and p_to_date is not null and p_from_date>p_to_date then raise exception 'Start date cannot be after end date' using errcode='22023'; end if;
 if not exists(select 1 from public.profiles p where p.id=v_owner_id and p.role='owner' and p.is_active=true)
 or not exists(select 1 from public.businesses b where b.id=p_business_id and b.owner_id=v_owner_id) then
  raise exception 'Business access denied' using errcode='42501';
 end if;
 select jsonb_build_object(
  'total_orders',count(*),
  'new_orders',count(*) filter(where o.fulfillment_status='pending'),
  'processing_orders',count(*) filter(where o.fulfillment_status in ('accepted','processing')),
  'ready_to_ship_orders',count(*) filter(where o.fulfillment_status='ready'),
  'out_for_delivery_orders',count(*) filter(where o.fulfillment_status='out_for_delivery'),
  'delivered_orders',count(*) filter(where o.fulfillment_status='completed'),
  'cancelled_orders',count(*) filter(where o.fulfillment_status='cancelled'),
  'payment_pending_orders',count(*) filter(where o.payment_status in ('awaiting_proof','pending_verification')),
  'payment_rejected_orders',count(*) filter(where o.payment_status='rejected'),
  'cash_due_orders',count(*) filter(where o.payment_status='cash_due')
 ) into v_result from private.store_orders o
 where o.business_id=p_business_id and o.deleted_at is null
 and (p_from_date is null or o.created_at >= (p_from_date::timestamp at time zone 'Asia/Karachi'))
 and (p_to_date is null or o.created_at < ((p_to_date+1)::timestamp at time zone 'Asia/Karachi'));
 insert into public.audit_logs(actor_id,action,entity,entity_id,details)
 values(v_owner_id,'owner.store_order_kpis_viewed','business',p_business_id::text,
 jsonb_build_object('from_date',p_from_date,'to_date',p_to_date));
 return v_result;
end
$function$;
CREATE OR REPLACE FUNCTION public.owner_get_store_order_kpis(p_business_id uuid,p_from_date date,p_to_date date)
RETURNS jsonb LANGUAGE plpgsql SECURITY INVOKER SET search_path TO ''
AS $function$
begin
 perform private.owner_require_business_plan(p_business_id,'basic');
 return private.owner_get_store_order_kpis(p_business_id,p_from_date,p_to_date);
end
$function$;
REVOKE ALL ON FUNCTION private.owner_get_store_order_kpis(uuid,date,date) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION private.owner_get_store_order_kpis(uuid,date,date) TO authenticated,service_role;
REVOKE ALL ON FUNCTION public.owner_get_store_order_kpis(uuid,date,date) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.owner_get_store_order_kpis(uuid,date,date) TO authenticated;
commit;
