begin;
CREATE OR REPLACE FUNCTION private.owner_query_store_orders(p_business_id uuid, p_payment_status text DEFAULT NULL::text, p_fulfillment_status text DEFAULT NULL::text, p_search text DEFAULT NULL::text, p_sort_order text DEFAULT 'newest'::text, p_limit integer DEFAULT 50, p_offset integer DEFAULT 0)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare v_owner_id uuid:=auth.uid(); v_result jsonb; v_search text:=nullif(btrim(coalesce(p_search,'')),'');
begin
  if v_owner_id is null or p_business_id is null or p_limit<1 or p_limit>100 or p_offset<0 or p_offset>10000 then
    raise exception 'Invalid order list request' using errcode='22023';
  end if;
  if p_payment_status is not null and p_payment_status not in ('awaiting_proof','pending_verification','verified','rejected','cash_due','cash_received') then
    raise exception 'Invalid payment filter' using errcode='22023';
  end if;
  if p_fulfillment_status is not null and p_fulfillment_status not in ('pending','accepted','processing','ready','out_for_delivery','completed','cancelled') then
    raise exception 'Invalid fulfilment filter' using errcode='22023';
  end if;
  if p_sort_order not in ('newest','oldest') or (v_search is not null and char_length(v_search)>100) then
    raise exception 'Invalid order search or sort request' using errcode='22023';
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
    select o.id as order_id,o.created_at,jsonb_build_object(
      'order_id',o.id,'order_number',o.order_number,'business_id',o.business_id,'business_name',b.name_en,
      'customer_name',o.customer_name,'phone',o.phone_e164,'delivery_address',o.delivery_address,
      'area_id',o.area_id,'area_name_en',a.name_en,'area_name_ur',a.name_ur,
      'items_subtotal_pkr',o.items_subtotal_pkr,'delivery_fee_pkr',o.delivery_fee_pkr,'total_pkr',o.total_pkr,
      'payment_method',o.payment_method,'payment_status',o.payment_status,'fulfillment_status',o.fulfillment_status,
      'item_count',(select count(*) from private.store_order_items oi where oi.order_id=o.id),
      'created_at',o.created_at,'updated_at',o.updated_at,'completed_at',o.completed_at,'cancelled_at',o.cancelled_at
    ) as row_data
    from private.store_orders o join public.businesses b on b.id=o.business_id and b.owner_id=v_owner_id
    left join public.areas a on a.id=o.area_id
    where o.business_id=p_business_id
      and (p_payment_status is null or o.payment_status=p_payment_status)
      and (p_fulfillment_status is null or o.fulfillment_status=p_fulfillment_status)
      and (v_search is null or position(lower(v_search) in lower(o.order_number))>0
        or position(lower(v_search) in lower(o.customer_name))>0 or position(lower(v_search) in lower(o.phone_e164))>0)
    order by case when p_sort_order='newest' then o.created_at end desc,
             case when p_sort_order='oldest' then o.created_at end asc,o.id desc
    limit p_limit offset p_offset
  ) q;
  insert into public.audit_logs(actor_id,action,entity,entity_id,details)
  values(v_owner_id,'owner.store_orders_list_viewed','business',p_business_id::text,
    jsonb_build_object('payment_filter',p_payment_status,'fulfilment_filter',p_fulfillment_status,
      'search_used',v_search is not null,'sort_order',p_sort_order,'returned',jsonb_array_length(v_result)));
  return v_result;
end
$function$
;
commit;
