create or replace function private.owner_create_manual_store_order(
 p_business_id uuid,p_customer_id uuid,p_customer_name text,p_phone_e164 text,
 p_items jsonb,p_delivery_address text,p_area_id uuid,p_delivery_fee_pkr numeric
)
returns jsonb language plpgsql security definer set search_path=''
as $function$
declare v_customer_id uuid; v_customer private.business_customers%rowtype;
begin
 if p_customer_name is null or char_length(btrim(p_customer_name)) not between 2 and 100
 or p_phone_e164 is null or p_phone_e164 !~ '^\+923[0-9]{9}$'
 or p_delivery_address is null or char_length(btrim(p_delivery_address)) not between 8 and 500
 or p_area_id is null or p_items is null or jsonb_typeof(p_items)<>'array'
 or jsonb_array_length(p_items)<1 or jsonb_array_length(p_items)>30
 or p_delivery_fee_pkr is null or p_delivery_fee_pkr<0 or p_delivery_fee_pkr>9999999.99 then
 raise exception 'Manual order details are invalid' using errcode='22023'; end if;
 perform private.owner_require_business_plan(p_business_id,'basic');
 if p_customer_id is not null then
  perform private.owner_require_business_plan(p_business_id,'premium');
  select * into v_customer from private.business_customers c where c.id=p_customer_id and c.business_id=p_business_id and c.archived_at is null;
  if not found then raise exception 'Select a valid saved customer for this business' using errcode='P0002'; end if;
  update private.business_customers set full_name=btrim(p_customer_name),phone_e164=p_phone_e164,
   delivery_address=btrim(p_delivery_address),area_id=p_area_id,updated_by=auth.uid(),updated_at=now()
  where id=p_customer_id and business_id=p_business_id returning id into v_customer_id;
 else
  insert into private.business_customers(business_id,full_name,phone_e164,delivery_address,area_id,created_by,updated_by)
  values(p_business_id,btrim(p_customer_name),p_phone_e164,btrim(p_delivery_address),p_area_id,auth.uid(),auth.uid())
  on conflict (business_id,phone_e164) where archived_at is null
  do update set full_name=excluded.full_name,delivery_address=excluded.delivery_address,area_id=excluded.area_id,
   updated_by=auth.uid(),updated_at=now()
  returning id into v_customer_id;
 end if;
 return private.owner_create_store_order(p_business_id,v_customer_id,p_items,p_delivery_address,p_area_id,p_delivery_fee_pkr,false);
end $function$;