-- Owner-created cash orders use the exact selected customer and server-authoritative product/variant prices.
begin;
CREATE OR REPLACE FUNCTION private.owner_create_store_order(p_business_id uuid, p_customer_id uuid, p_items jsonb, p_delivery_address text, p_area_id uuid, p_delivery_fee_pkr numeric DEFAULT 0, p_mark_paid boolean DEFAULT false)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
 v_owner uuid:=auth.uid(); v_customer private.business_customers%rowtype; v_business public.businesses%rowtype;
 v_item jsonb; v_product_id uuid; v_variant_id uuid; v_quantity integer;
 v_product_name_en text; v_product_name_ur text; v_variant_name_en text; v_variant_name_ur text;
 v_product_price numeric; v_variant_price numeric; v_unit_price numeric; v_subtotal numeric:=0;
 v_order_id uuid:=gen_random_uuid(); v_order_number text; v_payment_status text;
begin
 if v_owner is null or p_business_id is null or p_customer_id is null or p_area_id is null or p_items is null
  or jsonb_typeof(p_items)<>'array' or jsonb_array_length(p_items)<1 or jsonb_array_length(p_items)>30
  or p_delivery_address is null or char_length(btrim(p_delivery_address)) not between 8 and 500
  or p_delivery_fee_pkr is null or p_delivery_fee_pkr<0 or p_delivery_fee_pkr>9999999.99 then raise exception 'Manual order details are invalid' using errcode='22023'; end if;
 if not exists(select 1 from public.profiles p where p.id=v_owner and p.role='owner' and p.is_active=true)
  or not exists(select 1 from public.businesses b where b.id=p_business_id and b.owner_id=v_owner) then raise exception 'Business access denied' using errcode='42501'; end if;
 select * into v_business from public.businesses where id=p_business_id;
 select * into v_customer from private.business_customers where id=p_customer_id and business_id=p_business_id and archived_at is null;
 if not found then raise exception 'Select an active customer from this business' using errcode='P0002'; end if;
 if not exists(select 1 from public.areas a where a.id=p_area_id and a.city_id=v_business.city_id and a.is_active=true) then raise exception 'Select a valid active area' using errcode='22023'; end if;
 if exists(select 1 from jsonb_array_elements(p_items) i(value) group by i.value->>'product_id',coalesce(i.value->>'variant_id','') having count(*)>1) then raise exception 'Duplicate order items are not allowed' using errcode='22023'; end if;
 for v_item in select value from jsonb_array_elements(p_items) loop
  if coalesce(v_item->>'product_id','') !~ '^[0-9a-fA-F-]{36}$' or coalesce(v_item->>'quantity','') !~ '^[0-9]{1,2}$' then raise exception 'Invalid order item' using errcode='22023'; end if;
  v_product_id:=(v_item->>'product_id')::uuid; v_variant_id:=nullif(v_item->>'variant_id','')::uuid; v_quantity:=(v_item->>'quantity')::integer;
  if v_quantity not between 1 and 99 then raise exception 'Invalid item quantity' using errcode='22023'; end if;
  select p.name_en,p.name_ur,p.price into v_product_name_en,v_product_name_ur,v_product_price from public.business_products p where p.id=v_product_id and p.business_id=p_business_id and p.is_active=true and p.deleted_at is null;
  if not found or v_product_price is null or v_product_price<0 then raise exception 'A selected product is unavailable or has no valid price' using errcode='22023'; end if;
  v_variant_name_en:=null; v_variant_name_ur:=null; v_variant_price:=null;
  if v_variant_id is not null then
   select v.name_en,v.name_ur,v.price_override into v_variant_name_en,v_variant_name_ur,v_variant_price from public.business_product_variants v where v.id=v_variant_id and v.product_id=v_product_id and v.business_id=p_business_id and v.is_active=true;
   if not found then raise exception 'A selected product option is unavailable' using errcode='22023'; end if;
  elsif exists(select 1 from public.business_product_variants v where v.product_id=v_product_id and v.business_id=p_business_id and v.is_active=true) then raise exception 'Select an option for each product that has options' using errcode='22023'; end if;
  v_subtotal:=v_subtotal+coalesce(v_variant_price,v_product_price)*v_quantity;
  if v_subtotal>999999999.99 then raise exception 'Order total exceeds the allowed limit' using errcode='22023'; end if;
 end loop;
 v_order_number:='HS-'||to_char(clock_timestamp(),'YYMMDD')||'-'||upper(substr(replace(gen_random_uuid()::text,'-',''),1,8));
 v_payment_status:=case when coalesce(p_mark_paid,false) then 'cash_received' else 'cash_due' end;
 insert into private.store_orders(id,business_id,order_number,idempotency_key,request_hash,guest_token_hash,customer_name,phone_e164,
  delivery_address,area_id,items_subtotal_pkr,delivery_fee_pkr,total_pkr,payment_method,payment_status,fulfillment_status,order_source,customer_id,paid_at)
 values(v_order_id,p_business_id,v_order_number,gen_random_uuid(),repeat(md5(v_order_id::text),2),repeat(md5(gen_random_uuid()::text),2),
  v_customer.full_name,v_customer.phone_e164,btrim(p_delivery_address),p_area_id,v_subtotal,p_delivery_fee_pkr,v_subtotal+p_delivery_fee_pkr,
  'cash',v_payment_status,'pending','owner_manual',v_customer.id,case when coalesce(p_mark_paid,false) then now() else null end);
 for v_item in select value from jsonb_array_elements(p_items) loop
  v_product_id:=(v_item->>'product_id')::uuid; v_variant_id:=nullif(v_item->>'variant_id','')::uuid; v_quantity:=(v_item->>'quantity')::integer;
  select p.name_en,p.name_ur,p.price into v_product_name_en,v_product_name_ur,v_product_price from public.business_products p where p.id=v_product_id;
  v_variant_name_en:=null; v_variant_name_ur:=null; v_variant_price:=null;
  if v_variant_id is not null then select v.name_en,v.name_ur,v.price_override into v_variant_name_en,v_variant_name_ur,v_variant_price from public.business_product_variants v where v.id=v_variant_id; end if;
  v_unit_price:=coalesce(v_variant_price,v_product_price);
  insert into private.store_order_items(order_id,product_id,variant_id,product_name_en,product_name_ur,variant_name_en,variant_name_ur,quantity,unit_price_pkr,line_total_pkr)
  values(v_order_id,v_product_id,v_variant_id,v_product_name_en,v_product_name_ur,v_variant_name_en,v_variant_name_ur,v_quantity,v_unit_price,v_unit_price*v_quantity);
 end loop;
 insert into public.audit_logs(actor_id,action,entity,entity_id,details)
 values(v_owner,'owner.store_order_created_manual','store_order',v_order_id::text,jsonb_build_object('business_id',p_business_id,'customer_id',v_customer.id,'total_pkr',v_subtotal+p_delivery_fee_pkr,'payment_status',v_payment_status,'item_count',jsonb_array_length(p_items)));
 return jsonb_build_object('order_id',v_order_id,'order_number',v_order_number,'total_pkr',v_subtotal+p_delivery_fee_pkr,'payment_status',v_payment_status,'fulfillment_status','pending');
end
$function$;

CREATE OR REPLACE FUNCTION public.owner_create_store_order(p_business_id uuid, p_customer_id uuid, p_items jsonb, p_delivery_address text, p_area_id uuid, p_delivery_fee_pkr numeric DEFAULT 0, p_mark_paid boolean DEFAULT false)
 RETURNS jsonb
 LANGUAGE sql
 SET search_path TO ''
AS $function$ select private.owner_create_store_order($1,$2,$3,$4,$5,$6,$7); $function$;
revoke all on function private.owner_create_store_order(uuid,uuid,jsonb,text,uuid,numeric,boolean) from public,anon,authenticated;
grant execute on function private.owner_create_store_order(uuid,uuid,jsonb,text,uuid,numeric,boolean) to authenticated;
revoke all on function public.owner_create_store_order(uuid,uuid,jsonb,text,uuid,numeric,boolean) from public,anon;
grant execute on function public.owner_create_store_order(uuid,uuid,jsonb,text,uuid,numeric,boolean) to authenticated;
commit;