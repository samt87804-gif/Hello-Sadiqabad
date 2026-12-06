begin;
CREATE OR REPLACE FUNCTION private.owner_query_store_orders(
 p_business_id uuid,p_payment_status text,p_fulfillment_status text,p_search text,
 p_sort_order text,p_limit integer,p_offset integer,p_from_date date,p_to_date date,
 p_customer_search text,p_product_search text,p_area_search text,p_order_source text,
 p_min_total numeric,p_max_total numeric
)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO ''
AS $function$
declare
 v_owner_id uuid:=auth.uid();
 v_result jsonb;
 v_search text:=nullif(btrim(coalesce(p_search,'')),'');
 v_customer text:=nullif(btrim(coalesce(p_customer_search,'')),'');
 v_product text:=nullif(btrim(coalesce(p_product_search,'')),'');
 v_area text:=nullif(btrim(coalesce(p_area_search,'')),'');
begin
 if v_owner_id is null or p_business_id is null or p_limit is null or p_offset is null
   or p_limit<1 or p_limit>100 or p_offset<0 or p_offset>10000 then
  raise exception 'Invalid order list request' using errcode='22023';
 end if;
 if p_payment_status is not null and p_payment_status not in ('awaiting_proof','pending_verification','verified','rejected','cash_due','cash_received') then raise exception 'Invalid payment filter' using errcode='22023'; end if;
 if p_fulfillment_status is not null and p_fulfillment_status not in ('pending','accepted','processing','ready','out_for_delivery','completed','cancelled') then raise exception 'Invalid fulfilment filter' using errcode='22023'; end if;
 if p_order_source is not null and p_order_source not in ('guest','owner_manual') then raise exception 'Invalid order source filter' using errcode='22023'; end if;
 if p_sort_order is null or p_sort_order not in ('newest','oldest')
   or (v_search is not null and char_length(v_search)>100)
   or (v_customer is not null and char_length(v_customer)>100)
   or (v_product is not null and char_length(v_product)>100)
   or (v_area is not null and char_length(v_area)>100)
   or (p_from_date is not null and p_to_date is not null and p_from_date>p_to_date)
   or (p_min_total is not null and (p_min_total<0 or p_min_total>999999999.99))
   or (p_max_total is not null and (p_max_total<0 or p_max_total>999999999.99))
   or (p_min_total is not null and p_max_total is not null and p_min_total>p_max_total) then
  raise exception 'Invalid order search, amount, date range or sort request' using errcode='22023';
 end if;
 if not exists(select 1 from public.profiles p where p.id=v_owner_id and p.role='owner' and p.is_active=true)
   or not exists(select 1 from public.businesses b where b.id=p_business_id and b.owner_id=v_owner_id) then
  raise exception 'Business access denied' using errcode='42501';
 end if;
 select coalesce(jsonb_agg(q.row_data order by
   case when p_sort_order='newest' then q.created_at end desc,
   case when p_sort_order='oldest' then q.created_at end asc,q.order_id desc),'[]'::jsonb)
 into v_result
 from (
  select o.id order_id,o.created_at,jsonb_build_object(
   'order_id',o.id,'order_number',o.order_number,'business_id',o.business_id,'business_name',b.name_en,
   'customer_name',o.customer_name,'phone',o.phone_e164,'delivery_address',o.delivery_address,'area_id',o.area_id,
   'area_name_en',a.name_en,'area_name_ur',a.name_ur,'items_subtotal_pkr',o.items_subtotal_pkr,
   'delivery_fee_pkr',o.delivery_fee_pkr,'total_pkr',o.total_pkr,'payment_method',o.payment_method,
   'payment_status',o.payment_status,'fulfillment_status',o.fulfillment_status,
   'item_count',(select count(*) from private.store_order_items oi where oi.order_id=o.id),
   'created_at',o.created_at,'updated_at',o.updated_at,'completed_at',o.completed_at,'cancelled_at',o.cancelled_at,
   'order_source',o.order_source,'customer_id',o.customer_id,'paid_at',o.paid_at,
   'can_edit',o.payment_status in ('awaiting_proof','cash_due','rejected') and o.paid_at is null
     and o.fulfillment_status='pending' and not exists(select 1 from private.store_order_payment_evidence e where e.order_id=o.id),
   'can_archive',o.payment_status in ('awaiting_proof','cash_due','rejected') and o.paid_at is null
     and o.fulfillment_status='pending' and not exists(select 1 from private.store_order_payment_evidence e where e.order_id=o.id)
  ) row_data
  from private.store_orders o
  join public.businesses b on b.id=o.business_id and b.owner_id=v_owner_id
  left join public.areas a on a.id=o.area_id
  where o.business_id=p_business_id and o.deleted_at is null
   and (p_payment_status is null or o.payment_status=p_payment_status)
   and (p_fulfillment_status is null or o.fulfillment_status=p_fulfillment_status)
   and (p_order_source is null or o.order_source=p_order_source)
   and (p_min_total is null or o.total_pkr>=p_min_total)
   and (p_max_total is null or o.total_pkr<=p_max_total)
   and (v_search is null or position(lower(v_search) in lower(o.order_number))>0
     or position(lower(v_search) in lower(o.customer_name))>0 or position(lower(v_search) in lower(o.phone_e164))>0)
   and (v_customer is null or position(lower(v_customer) in lower(o.customer_name))>0
     or position(lower(v_customer) in lower(o.phone_e164))>0)
   and (v_product is null or exists(
     select 1 from private.store_order_items oi where oi.order_id=o.id
      and (position(lower(v_product) in lower(oi.product_name_en))>0
       or position(lower(v_product) in lower(coalesce(oi.product_name_ur,'')))>0
       or position(lower(v_product) in lower(coalesce(oi.variant_name_en,'')))>0
       or position(lower(v_product) in lower(coalesce(oi.variant_name_ur,'')))>0)
   ))
   and (v_area is null or position(lower(v_area) in lower(coalesce(a.name_en,'')))>0
     or position(lower(v_area) in lower(coalesce(a.name_ur,'')))>0
     or position(lower(v_area) in lower(coalesce(o.delivery_address,'')))>0)
   and (p_from_date is null or o.created_at >= (p_from_date::timestamp AT TIME ZONE 'Asia/Karachi'))
   and (p_to_date is null or o.created_at < ((p_to_date+1)::timestamp AT TIME ZONE 'Asia/Karachi'))
  order by case when p_sort_order='newest' then o.created_at end desc,
   case when p_sort_order='oldest' then o.created_at end asc,o.id desc
  limit p_limit offset p_offset
 ) q;
 insert into public.audit_logs(actor_id,action,entity,entity_id,details)
 values(v_owner_id,'owner.store_orders_list_viewed','business',p_business_id::text,
  jsonb_build_object('payment_filter',p_payment_status,'fulfilment_filter',p_fulfillment_status,
   'search_used',v_search is not null,'customer_filter_used',v_customer is not null,
   'product_filter_used',v_product is not null,'area_filter_used',v_area is not null,
   'source_filter',p_order_source,'amount_filter_used',p_min_total is not null or p_max_total is not null,
   'sort_order',p_sort_order,'from_date',p_from_date,'to_date',p_to_date,'returned',jsonb_array_length(v_result)));
 return v_result;
end
$function$;
CREATE OR REPLACE FUNCTION public.owner_query_store_orders(
 p_business_id uuid,p_payment_status text,p_fulfillment_status text,p_search text,
 p_sort_order text,p_limit integer,p_offset integer,p_from_date date,p_to_date date,
 p_customer_search text,p_product_search text,p_area_search text,p_order_source text,
 p_min_total numeric,p_max_total numeric
)
RETURNS jsonb LANGUAGE plpgsql SECURITY INVOKER SET search_path TO ''
AS $function$
begin
 perform private.owner_require_business_plan(p_business_id,'basic');
 return private.owner_query_store_orders(p_business_id,p_payment_status,p_fulfillment_status,p_search,
  p_sort_order,p_limit,p_offset,p_from_date,p_to_date,p_customer_search,p_product_search,
  p_area_search,p_order_source,p_min_total,p_max_total);
end
$function$;
REVOKE ALL ON FUNCTION private.owner_query_store_orders(uuid,text,text,text,text,integer,integer,date,date,text,text,text,text,numeric,numeric) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION private.owner_query_store_orders(uuid,text,text,text,text,integer,integer,date,date,text,text,text,text,numeric,numeric) TO authenticated,service_role;
REVOKE ALL ON FUNCTION public.owner_query_store_orders(uuid,text,text,text,text,integer,integer,date,date,text,text,text,text,numeric,numeric) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.owner_query_store_orders(uuid,text,text,text,text,integer,integer,date,date,text,text,text,text,numeric,numeric) TO authenticated;
commit;