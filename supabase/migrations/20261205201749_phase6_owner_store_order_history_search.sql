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
  select coalesce(jsonb_agg(q.row_data order by q.created_at desc),'[]'::jsonb)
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
CREATE OR REPLACE FUNCTION private.owner_list_store_orders(p_business_id uuid, p_payment_status text DEFAULT NULL::text, p_fulfillment_status text DEFAULT NULL::text, p_limit integer DEFAULT 50, p_offset integer DEFAULT 0)
 RETURNS jsonb
 LANGUAGE sql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select private.owner_query_store_orders(p_business_id,p_payment_status,p_fulfillment_status,null,'newest',p_limit,p_offset)
$function$
;
CREATE OR REPLACE FUNCTION public.owner_query_store_orders(p_business_id uuid, p_payment_status text DEFAULT NULL::text, p_fulfillment_status text DEFAULT NULL::text, p_search text DEFAULT NULL::text, p_sort_order text DEFAULT 'newest'::text, p_limit integer DEFAULT 50, p_offset integer DEFAULT 0)
 RETURNS jsonb
 LANGUAGE sql
 SET search_path TO ''
AS $function$
  select private.owner_query_store_orders(p_business_id,p_payment_status,p_fulfillment_status,p_search,p_sort_order,p_limit,p_offset)
$function$
;
CREATE OR REPLACE FUNCTION private.owner_get_store_order_detail(p_order_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_owner_id uuid:=auth.uid(); v_order private.store_orders%rowtype;
  v_business_name text; v_area_name_en text; v_area_name_ur text;
  v_items jsonb; v_evidence jsonb; v_history jsonb;
begin
  if v_owner_id is null or not exists(select 1 from public.profiles p where p.id=v_owner_id and p.role='owner' and p.is_active=true) then
    raise exception 'Active Owner account required' using errcode='42501';
  end if;
  select o.* into v_order from private.store_orders o
  join public.businesses b on b.id=o.business_id and b.owner_id=v_owner_id where o.id=p_order_id;
  if not found then raise exception 'Order was not found' using errcode='P0002'; end if;
  select b.name_en,a.name_en,a.name_ur into v_business_name,v_area_name_en,v_area_name_ur
  from public.businesses b left join public.areas a on a.id=v_order.area_id where b.id=v_order.business_id;
  select coalesce(jsonb_agg(jsonb_build_object(
    'id',i.id,'product_name_en',i.product_name_en,'product_name_ur',i.product_name_ur,
    'variant_name_en',i.variant_name_en,'variant_name_ur',i.variant_name_ur,
    'quantity',i.quantity,'unit_price_pkr',i.unit_price_pkr,'line_total_pkr',i.line_total_pkr
  ) order by i.created_at),'[]'::jsonb) into v_items
  from private.store_order_items i where i.order_id=p_order_id;
  select coalesce(jsonb_agg(jsonb_build_object(
    'evidence_id',e.id,'transaction_reference',e.transaction_reference,'status',e.status,
    'size_bytes',e.size_bytes,'submitted_at',e.submitted_at,'reviewed_at',e.reviewed_at,'rejection_reason',e.rejection_reason
  ) order by e.created_at desc),'[]'::jsonb) into v_evidence
  from private.store_order_payment_evidence e where e.order_id=p_order_id;
  select coalesce(jsonb_agg(jsonb_build_object(
    'event_id',al.id,'action',al.action,
    'actor_label',case when al.actor_id is null then 'Customer' when al.actor_id=v_owner_id then 'Owner' else null end,
    'created_at',al.created_at,'from_status',al.details->>'from','to_status',al.details->>'to',
    'payment_status',al.details->>'payment_status','rejection_reason',al.details->>'rejection_reason'
  ) order by al.created_at,al.id),'[]'::jsonb) into v_history
  from public.audit_logs al
  where al.entity='store_order' and al.entity_id=p_order_id::text
    and al.details->>'business_id'=v_order.business_id::text
    and al.action in ('guest.store_order_created','guest.store_payment_proof_submitted',
      'owner.store_payment_proof_verify','owner.store_payment_proof_reject',
      'owner.store_order_fulfillment_updated','owner.store_order_cash_received');
  insert into public.audit_logs(actor_id,action,entity,entity_id,details)
  values(v_owner_id,'owner.store_order_viewed','store_order',p_order_id::text,jsonb_build_object('business_id',v_order.business_id));
  return jsonb_build_object(
    'order',jsonb_build_object(
      'order_id',v_order.id,'order_number',v_order.order_number,'business_id',v_order.business_id,
      'business_name',v_business_name,'customer_name',v_order.customer_name,'phone',v_order.phone_e164,
      'delivery_address',v_order.delivery_address,'area_id',v_order.area_id,'area_name_en',v_area_name_en,'area_name_ur',v_area_name_ur,
      'items_subtotal_pkr',v_order.items_subtotal_pkr,'delivery_fee_pkr',v_order.delivery_fee_pkr,'total_pkr',v_order.total_pkr,
      'payment_method',v_order.payment_method,'payment_status',v_order.payment_status,'fulfillment_status',v_order.fulfillment_status,
      'created_at',v_order.created_at,'updated_at',v_order.updated_at,'completed_at',v_order.completed_at,'cancelled_at',v_order.cancelled_at
    ),'items',v_items,'evidence',v_evidence,'history',v_history
  );
end
$function$
;
CREATE OR REPLACE FUNCTION private.owner_review_store_payment_proof(p_order_id uuid, p_evidence_id uuid, p_decision text, p_rejection_reason text DEFAULT NULL::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare v_owner_id uuid:=auth.uid(); v_order private.store_orders%rowtype; v_evidence private.store_order_payment_evidence%rowtype; v_new_status text;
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
  v_new_status:=case when p_decision='verify' then 'verified' else 'rejected' end;
  update private.store_order_payment_evidence
  set status=v_new_status,reviewed_by=v_owner_id,reviewed_at=now(),
      rejection_reason=case when p_decision='reject' then btrim(p_rejection_reason) else null end,updated_at=now()
  where id=p_evidence_id;
  update private.store_orders set payment_status=v_new_status,updated_at=now() where id=p_order_id;
  insert into public.audit_logs(actor_id,action,entity,entity_id,details)
  values(v_owner_id,'owner.store_payment_proof_'||p_decision,'store_order',p_order_id::text,
    jsonb_build_object('business_id',v_order.business_id,'evidence_id',p_evidence_id,
      'payment_status',v_new_status,'rejection_reason',case when p_decision='reject' then btrim(p_rejection_reason) else null end));
  return jsonb_build_object('order_id',p_order_id,'payment_status',v_new_status,'replayed',false);
end
$function$
;
revoke all on function private.owner_query_store_orders(uuid,text,text,text,text,integer,integer) from public,anon;
grant execute on function private.owner_query_store_orders(uuid,text,text,text,text,integer,integer) to authenticated,service_role;
revoke all on function public.owner_query_store_orders(uuid,text,text,text,text,integer,integer) from public,anon;
grant execute on function public.owner_query_store_orders(uuid,text,text,text,text,integer,integer) to authenticated;
revoke all on function private.owner_get_store_order_detail(uuid) from public,anon;
grant execute on function private.owner_get_store_order_detail(uuid) to authenticated,service_role;
revoke all on function private.owner_review_store_payment_proof(uuid,uuid,text,text) from public,anon;
grant execute on function private.owner_review_store_payment_proof(uuid,uuid,text,text) to authenticated;
commit;
