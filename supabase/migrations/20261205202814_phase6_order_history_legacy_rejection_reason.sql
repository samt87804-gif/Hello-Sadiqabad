begin;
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
    'payment_status',al.details->>'payment_status','rejection_reason',coalesce(al.details->>'rejection_reason',e.rejection_reason)
  ) order by al.created_at,al.id),'[]'::jsonb) into v_history
  from public.audit_logs al
  left join private.store_order_payment_evidence e on e.id::text=al.details->>'evidence_id' and e.order_id=p_order_id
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
commit;
