-- Restrict manual order edit/archive to Owner-created orders; guest checkout orders remain customer-submitted records.
begin;
CREATE OR REPLACE FUNCTION private.owner_update_store_order(p_order_id uuid, p_customer_id uuid, p_customer_name text, p_phone_e164 text, p_delivery_address text, p_area_id uuid, p_delivery_fee_pkr numeric, p_items jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
 v_owner uuid:=auth.uid(); v_order private.store_orders%rowtype; v_customer private.business_customers%rowtype;
 v_business public.businesses%rowtype; v_item jsonb; v_product_id uuid; v_variant_id uuid; v_quantity integer;
 v_product_name_en text; v_product_name_ur text; v_variant_name_en text; v_variant_name_ur text;
 v_product_price numeric; v_variant_price numeric; v_unit_price numeric; v_subtotal numeric:=0;
 v_old_total numeric; v_old_items jsonb;
begin
 if v_owner is null or p_order_id is null or p_customer_id is null
  or p_customer_name is null or char_length(btrim(p_customer_name)) not between 2 and 100
  or p_phone_e164 is null or p_phone_e164 !~ '^\+923[0-9]{9}$'
  or p_delivery_address is null or char_length(btrim(p_delivery_address)) not between 8 and 500
  or p_area_id is null or p_delivery_fee_pkr is null or p_delivery_fee_pkr<0 or p_delivery_fee_pkr>9999999.99
  or p_items is null or jsonb_typeof(p_items)<>'array' or jsonb_array_length(p_items)<1 or jsonb_array_length(p_items)>30 then
  raise exception 'Order update details are invalid' using errcode='22023';
 end if;
 if not exists(select 1 from public.profiles p where p.id=v_owner and p.role='owner' and p.is_active=true) then raise exception 'Active Owner account required' using errcode='42501'; end if;
 select o.* into v_order from private.store_orders o join public.businesses b on b.id=o.business_id and b.owner_id=v_owner
 where o.id=p_order_id and o.deleted_at is null for update of o;
 if not found then raise exception 'Order was not found' using errcode='P0002'; end if;
 if v_order.order_source <> 'owner_manual' then raise exception 'Only Owner-created manual orders can be edited' using errcode='42501'; end if;
 if v_order.payment_status not in ('awaiting_proof','cash_due','rejected') or v_order.paid_at is not null
  or v_order.fulfillment_status<>'pending'
  or exists(select 1 from private.store_order_payment_evidence e where e.order_id=p_order_id) then
  raise exception 'This order is locked because payment proof, collection or fulfilment has started' using errcode='42501';
 end if;
 select * into v_business from public.businesses where id=v_order.business_id;
 select * into v_customer from private.business_customers where id=p_customer_id and business_id=v_order.business_id and archived_at is null;
 if not found then raise exception 'Select an active customer from this business' using errcode='P0002'; end if;
 if not exists(select 1 from public.areas a where a.id=p_area_id and a.city_id=v_business.city_id and a.is_active=true) then raise exception 'Select a valid active area' using errcode='22023'; end if;
 if exists(select 1 from jsonb_array_elements(p_items) i(value) group by i.value->>'product_id',coalesce(i.value->>'variant_id','') having count(*)>1) then raise exception 'Duplicate order items are not allowed' using errcode='22023'; end if;
 v_old_total:=v_order.total_pkr;
 select coalesce(jsonb_agg(jsonb_build_object('product_id',i.product_id,'variant_id',i.variant_id,'name',i.product_name_en,
   'variant',i.variant_name_en,'quantity',i.quantity,'unit_price_pkr',i.unit_price_pkr,'line_total_pkr',i.line_total_pkr) order by i.created_at),'[]'::jsonb)
 into v_old_items from private.store_order_items i where i.order_id=p_order_id;
 for v_item in select value from jsonb_array_elements(p_items) loop
  if coalesce(v_item->>'product_id','') !~ '^[0-9a-fA-F-]{36}$' or coalesce(v_item->>'quantity','') !~ '^[0-9]{1,2}$' then raise exception 'Invalid order item' using errcode='22023'; end if;
  v_product_id:=(v_item->>'product_id')::uuid; v_variant_id:=nullif(v_item->>'variant_id','')::uuid; v_quantity:=(v_item->>'quantity')::integer;
  if v_quantity not between 1 and 99 then raise exception 'Invalid item quantity' using errcode='22023'; end if;
  select p.name_en,p.name_ur,p.price into v_product_name_en,v_product_name_ur,v_product_price from public.business_products p
   where p.id=v_product_id and p.business_id=v_order.business_id and p.is_active=true and p.deleted_at is null;
  if not found or v_product_price is null or v_product_price<0 then raise exception 'A selected product is unavailable or has no valid price' using errcode='22023'; end if;
  v_variant_name_en:=null; v_variant_name_ur:=null; v_variant_price:=null;
  if v_variant_id is not null then
   select v.name_en,v.name_ur,v.price_override into v_variant_name_en,v_variant_name_ur,v_variant_price from public.business_product_variants v
   where v.id=v_variant_id and v.product_id=v_product_id and v.business_id=v_order.business_id and v.is_active=true;
   if not found then raise exception 'A selected product option is unavailable' using errcode='22023'; end if;
  elsif exists(select 1 from public.business_product_variants v where v.product_id=v_product_id and v.business_id=v_order.business_id and v.is_active=true) then
   raise exception 'Select an option for each product that has options' using errcode='22023';
  end if;
  v_subtotal:=v_subtotal+coalesce(v_variant_price,v_product_price)*v_quantity;
  if v_subtotal>999999999.99 then raise exception 'Order total exceeds the allowed limit' using errcode='22023'; end if;
 end loop;
 delete from private.store_order_items where order_id=p_order_id;
 for v_item in select value from jsonb_array_elements(p_items) loop
  v_product_id:=(v_item->>'product_id')::uuid; v_variant_id:=nullif(v_item->>'variant_id','')::uuid; v_quantity:=(v_item->>'quantity')::integer;
  select p.name_en,p.name_ur,p.price into v_product_name_en,v_product_name_ur,v_product_price from public.business_products p where p.id=v_product_id;
  v_variant_name_en:=null; v_variant_name_ur:=null; v_variant_price:=null;
  if v_variant_id is not null then select v.name_en,v.name_ur,v.price_override into v_variant_name_en,v_variant_name_ur,v_variant_price from public.business_product_variants v where v.id=v_variant_id; end if;
  v_unit_price:=coalesce(v_variant_price,v_product_price);
  insert into private.store_order_items(order_id,product_id,variant_id,product_name_en,product_name_ur,variant_name_en,variant_name_ur,quantity,unit_price_pkr,line_total_pkr)
  values(p_order_id,v_product_id,v_variant_id,v_product_name_en,v_product_name_ur,v_variant_name_en,v_variant_name_ur,v_quantity,v_unit_price,v_unit_price*v_quantity);
 end loop;
 update private.business_customers set full_name=btrim(p_customer_name),phone_e164=p_phone_e164,
  delivery_address=btrim(p_delivery_address),area_id=p_area_id,updated_by=v_owner,updated_at=now()
 where id=v_customer.id and business_id=v_order.business_id and archived_at is null;
 update private.store_orders set customer_id=v_customer.id,customer_name=btrim(p_customer_name),phone_e164=p_phone_e164,
  delivery_address=btrim(p_delivery_address),area_id=p_area_id,items_subtotal_pkr=v_subtotal,
  delivery_fee_pkr=p_delivery_fee_pkr,total_pkr=v_subtotal+p_delivery_fee_pkr,updated_at=now()
 where id=p_order_id;
 insert into public.audit_logs(actor_id,action,entity,entity_id,details)
 values(v_owner,'owner.store_order_updated','store_order',p_order_id::text,
  jsonb_build_object('business_id',v_order.business_id,'previous_total_pkr',v_old_total,'new_total_pkr',v_subtotal+p_delivery_fee_pkr,
   'previous_items',v_old_items,'new_items',p_items,'customer_id',v_customer.id,'item_count',jsonb_array_length(p_items)));
 return jsonb_build_object('order_id',p_order_id,'total_pkr',v_subtotal+p_delivery_fee_pkr);
end
$function$;

CREATE OR REPLACE FUNCTION private.owner_archive_store_order(p_order_id uuid)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare v_order private.store_orders%rowtype; v_owner uuid:=auth.uid();
begin
 if v_owner is null or not exists(select 1 from public.profiles p where p.id=v_owner and p.role='owner' and p.is_active=true) then
   raise exception 'Active Owner account required' using errcode='42501';
 end if;
 select o.* into v_order from private.store_orders o join public.businesses b on b.id=o.business_id and b.owner_id=v_owner
 where o.id=p_order_id and o.deleted_at is null for update of o;
 if not found then raise exception 'Order was not found' using errcode='P0002'; end if;
 if v_order.order_source <> 'owner_manual' then raise exception 'Only Owner-created manual orders can be archived' using errcode='42501'; end if;
 if v_order.payment_status not in ('awaiting_proof','cash_due','rejected') or v_order.paid_at is not null
   or v_order.fulfillment_status<>'pending'
   or exists(select 1 from private.store_order_payment_evidence e where e.order_id=p_order_id) then
   raise exception 'Only unpaid, unreviewed pending orders can be archived. Preserve paid orders and payment evidence.' using errcode='42501';
 end if;
 update private.store_orders set deleted_at=now(),updated_at=now() where id=p_order_id;
 insert into public.audit_logs(actor_id,action,entity,entity_id,details)
 values(v_owner,'owner.store_order_archived','store_order',p_order_id::text,jsonb_build_object('business_id',v_order.business_id,'order_number',v_order.order_number));
end
$function$;

revoke all on function private.owner_update_store_order(uuid,uuid,text,text,text,uuid,numeric,jsonb) from public,anon,authenticated;
grant execute on function private.owner_update_store_order(uuid,uuid,text,text,text,uuid,numeric,jsonb) to authenticated;
revoke all on function private.owner_archive_store_order(uuid) from public,anon,authenticated;
grant execute on function private.owner_archive_store_order(uuid) to authenticated;
commit;