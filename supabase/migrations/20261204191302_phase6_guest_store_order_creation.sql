-- Phase 6 Increment 2: private guest store orders and server-authoritative creation.
begin;

create table private.store_orders (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses(id) on delete restrict,
  order_number text not null unique,
  idempotency_key uuid not null,
  request_hash text not null check (request_hash ~ '^[0-9a-f]{64}$'),
  guest_token_hash text not null check (guest_token_hash ~ '^[0-9a-f]{64}$'),
  customer_name text not null check (char_length(customer_name) between 2 and 100),
  phone_e164 text not null check (phone_e164 ~ '^\\+923[0-9]{9}$'),
  delivery_address text not null check (char_length(delivery_address) between 8 and 500),
  area_id uuid not null references public.areas(id) on delete restrict,
  items_subtotal_pkr numeric(12,2) not null check (items_subtotal_pkr >= 0),
  delivery_fee_pkr numeric(12,2) not null default 0 check (delivery_fee_pkr >= 0),
  total_pkr numeric(12,2) not null check (total_pkr = items_subtotal_pkr + delivery_fee_pkr),
  payment_method text not null check (payment_method in ('bank_transfer','jazzcash','easypaisa','cod')),
  payment_status text not null check (payment_status in ('awaiting_proof','pending_verification','verified','rejected','cash_due','cash_received')),
  fulfillment_status text not null default 'pending'
    check (fulfillment_status in ('pending','accepted','processing','ready','out_for_delivery','completed','cancelled')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  completed_at timestamptz,
  cancelled_at timestamptz,
  unique (business_id, idempotency_key)
);
create index store_orders_business_created_idx on private.store_orders(business_id, created_at desc);
create index store_orders_area_idx on private.store_orders(area_id);

create table private.store_order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references private.store_orders(id) on delete restrict,
  product_id uuid not null references public.business_products(id) on delete restrict,
  variant_id uuid references public.business_product_variants(id) on delete restrict,
  product_name_en text not null,
  product_name_ur text,
  variant_name_en text,
  variant_name_ur text,
  quantity integer not null check (quantity between 1 and 99),
  unit_price_pkr numeric(12,2) not null check (unit_price_pkr >= 0),
  line_total_pkr numeric(12,2) not null check (line_total_pkr = unit_price_pkr * quantity),
  created_at timestamptz not null default now()
);
create index store_order_items_order_idx on private.store_order_items(order_id);

alter table private.store_orders enable row level security;
alter table private.store_order_items enable row level security;
revoke all on private.store_orders, private.store_order_items from public, anon, authenticated;
grant select, insert, update, delete on private.store_orders, private.store_order_items to service_role;

create or replace function private.create_guest_store_order(
  p_business_id uuid,
  p_items jsonb,
  p_customer_name text,
  p_phone_e164 text,
  p_delivery_address text,
  p_area_id uuid,
  p_payment_method text,
  p_idempotency_key uuid,
  p_guest_token_hash text,
  p_request_hash text
) returns jsonb
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_city_id uuid;
  v_home_delivery boolean;
  v_owner_id uuid;
  v_plan_code text;
  v_product_limit integer;
  v_item jsonb;
  v_product_id uuid;
  v_variant_id uuid;
  v_quantity integer;
  v_product_name_en text;
  v_product_name_ur text;
  v_variant_name_en text;
  v_variant_name_ur text;
  v_product_price numeric(12,2);
  v_variant_price numeric(12,2);
  v_unit_price numeric(12,2);
  v_subtotal numeric(12,2) := 0;
  v_delivery_fee numeric(12,2) := 0;
  v_cod_minimum numeric(12,2) := 0;
  v_cod_enabled boolean;
  v_order_id uuid;
  v_order_number text;
  v_payment_status text;
  v_existing private.store_orders%rowtype;
begin
  if p_business_id is null or p_area_id is null or p_idempotency_key is null
     or p_guest_token_hash is null or p_guest_token_hash !~ '^[0-9a-f]{64}$'
     or p_request_hash is null or p_request_hash !~ '^[0-9a-f]{64}$' then
    raise exception 'Invalid checkout request' using errcode='22023';
  end if;
  if p_items is null or jsonb_typeof(p_items) <> 'array'
     or jsonb_array_length(p_items) < 1 or jsonb_array_length(p_items) > 30 then
    raise exception 'Invalid cart items' using errcode='22023';
  end if;
  if p_customer_name is null or char_length(btrim(p_customer_name)) not between 2 and 100
     or p_phone_e164 is null or p_phone_e164 !~ '^\\+923[0-9]{9}$'
     or p_delivery_address is null or char_length(btrim(p_delivery_address)) not between 8 and 500
     or p_payment_method not in ('bank_transfer','jazzcash','easypaisa','cod') then
    raise exception 'Invalid checkout details' using errcode='22023';
  end if;
  if exists (
    select 1 from jsonb_array_elements(p_items) as i(value)
    group by i.value->>'product_id', coalesce(i.value->>'variant_id','')
    having count(*) > 1
  ) then
    raise exception 'Duplicate cart lines are not allowed' using errcode='22023';
  end if;

  select b.city_id,b.home_delivery,b.owner_id,private.effective_plan(b.id)
    into v_city_id,v_home_delivery,v_owner_id,v_plan_code
  from public.businesses b
  where b.id=p_business_id and b.status='published'
  for update;
  if not found or v_owner_id is null then
    raise exception 'Business is not available for checkout' using errcode='P0002';
  end if;
  if not exists (
    select 1 from public.profiles p
    where p.id=v_owner_id and p.role='owner' and p.is_active=true
  ) then
    raise exception 'Business is not available for checkout' using errcode='P0002';
  end if;
  select coalesce(nullif(p.limits->>'products','')::integer,0)
    into v_product_limit
  from public.plans p where p.code=v_plan_code;
  if coalesce(v_product_limit,0) <= 0 then
    raise exception 'Business store is not enabled' using errcode='42501';
  end if;
  if not exists (
    select 1 from public.areas a
    where a.id=p_area_id and a.city_id=v_city_id and a.is_active=true
  ) then
    raise exception 'Select a valid delivery area' using errcode='22023';
  end if;

  select o.* into v_existing
  from private.store_orders o
  where o.business_id=p_business_id and o.idempotency_key=p_idempotency_key;
  if found then
    if v_existing.request_hash <> p_request_hash or v_existing.guest_token_hash <> p_guest_token_hash then
      raise exception 'Checkout idempotency conflict' using errcode='23505';
    end if;
    return jsonb_build_object(
      'order_id',v_existing.id,'order_number',v_existing.order_number,
      'items_subtotal_pkr',v_existing.items_subtotal_pkr,
      'delivery_fee_pkr',v_existing.delivery_fee_pkr,'total_pkr',v_existing.total_pkr,
      'payment_method',v_existing.payment_method,'payment_status',v_existing.payment_status,
      'fulfillment_status',v_existing.fulfillment_status,'replayed',true
    );
  end if;

  if p_payment_method='cod' then
    if not v_home_delivery then
      raise exception 'Cash on delivery is not available for this business' using errcode='42501';
    end if;
    select s.cod_enabled,s.cod_delivery_fee_pkr,s.cod_minimum_order_pkr
      into v_cod_enabled,v_delivery_fee,v_cod_minimum
    from public.business_store_settings s where s.business_id=p_business_id;
    if not found or v_cod_enabled is distinct from true then
      raise exception 'Cash on delivery is not available' using errcode='42501';
    end if;
    if not exists (
      select 1 from public.business_store_delivery_areas da
      where da.business_id=p_business_id and da.area_id=p_area_id
    ) then
      raise exception 'Cash on delivery is not available in this area' using errcode='22023';
    end if;
    v_payment_status := 'cash_due';
  else
    if not exists (
      select 1 from public.business_store_payment_methods m
      where m.business_id=p_business_id and m.method=p_payment_method and m.is_enabled=true
    ) then
      raise exception 'Selected payment method is not available' using errcode='22023';
    end if;
    v_payment_status := 'awaiting_proof';
  end if;

  for v_item in select value from jsonb_array_elements(p_items)
  loop
    if jsonb_typeof(v_item) <> 'object'
       or coalesce(v_item->>'product_id','') !~ '^[0-9a-fA-F-]{36}$'
       or coalesce(v_item->>'quantity','') !~ '^[0-9]{1,2}$' then
      raise exception 'Invalid cart item' using errcode='22023';
    end if;
    v_product_id := (v_item->>'product_id')::uuid;
    v_variant_id := null;
    if nullif(v_item->>'variant_id','') is not null then
      if (v_item->>'variant_id') !~ '^[0-9a-fA-F-]{36}$' then
        raise exception 'Invalid product option' using errcode='22023';
      end if;
      v_variant_id := (v_item->>'variant_id')::uuid;
    end if;
    v_quantity := (v_item->>'quantity')::integer;
    if v_quantity < 1 or v_quantity > 99 then
      raise exception 'Quantity is outside the allowed range' using errcode='22023';
    end if;

    select p.name_en,p.name_ur,p.price
      into v_product_name_en,v_product_name_ur,v_product_price
    from public.business_products p
    where p.id=v_product_id and p.business_id=p_business_id
      and p.is_active=true and p.deleted_at is null
    for update;
    if not found then
      raise exception 'One or more products are no longer available' using errcode='22023';
    end if;
    if v_product_price is null or v_product_price < 0 then
      raise exception 'One or more products do not have a valid price' using errcode='22023';
    end if;

    v_variant_name_en := null;
    v_variant_name_ur := null;
    v_variant_price := null;
    if v_variant_id is not null then
      select v.name_en,v.name_ur,v.price_override
        into v_variant_name_en,v_variant_name_ur,v_variant_price
      from public.business_product_variants v
      where v.id=v_variant_id and v.product_id=v_product_id
        and v.business_id=p_business_id and v.is_active=true
      for update;
      if not found then
        raise exception 'One or more product options are no longer available' using errcode='22023';
      end if;
    elsif exists (
      select 1 from public.business_product_variants v
      where v.product_id=v_product_id and v.business_id=p_business_id and v.is_active=true
    ) then
      raise exception 'Select a product option before checkout' using errcode='22023';
    end if;

    v_unit_price := coalesce(v_variant_price,v_product_price);
    if v_unit_price < 0 then
      raise exception 'Invalid product price' using errcode='22023';
    end if;
    v_subtotal := v_subtotal + (v_unit_price * v_quantity);
    if v_subtotal > 999999999.99 then
      raise exception 'Order total exceeds the allowed limit' using errcode='22023';
    end if;
  end loop;

  if p_payment_method='cod' and v_subtotal < v_cod_minimum then
    raise exception 'Order does not meet the cash-on-delivery minimum' using errcode='22023';
  end if;

  v_order_id := gen_random_uuid();
  v_order_number := 'HS-' || to_char(clock_timestamp(),'YYMMDD') || '-' ||
    upper(substr(replace(gen_random_uuid()::text,'-',''),1,8));
  insert into private.store_orders(
    id,business_id,order_number,idempotency_key,request_hash,guest_token_hash,
    customer_name,phone_e164,delivery_address,area_id,items_subtotal_pkr,
    delivery_fee_pkr,total_pkr,payment_method,payment_status,fulfillment_status
  ) values (
    v_order_id,p_business_id,v_order_number,p_idempotency_key,p_request_hash,p_guest_token_hash,
    btrim(p_customer_name),p_phone_e164,btrim(p_delivery_address),p_area_id,v_subtotal,
    v_delivery_fee,v_subtotal+v_delivery_fee,p_payment_method,v_payment_status,'pending'
  );

  for v_item in select value from jsonb_array_elements(p_items)
  loop
    v_product_id := (v_item->>'product_id')::uuid;
    v_variant_id := nullif(v_item->>'variant_id','')::uuid;
    v_quantity := (v_item->>'quantity')::integer;
    select p.name_en,p.name_ur,p.price into v_product_name_en,v_product_name_ur,v_product_price
    from public.business_products p
    where p.id=v_product_id and p.business_id=p_business_id;
    v_variant_name_en := null;
    v_variant_name_ur := null;
    v_variant_price := null;
    if v_variant_id is not null then
      select v.name_en,v.name_ur,v.price_override into v_variant_name_en,v_variant_name_ur,v_variant_price
      from public.business_product_variants v where v.id=v_variant_id;
    end if;
    v_unit_price := coalesce(v_variant_price,v_product_price);
    insert into private.store_order_items(
      order_id,product_id,variant_id,product_name_en,product_name_ur,
      variant_name_en,variant_name_ur,quantity,unit_price_pkr,line_total_pkr
    ) values (
      v_order_id,v_product_id,v_variant_id,v_product_name_en,v_product_name_ur,
      v_variant_name_en,v_variant_name_ur,v_quantity,v_unit_price,v_unit_price*v_quantity
    );
  end loop;

  insert into public.audit_logs(actor_id,action,entity,entity_id,details)
  values (null,'guest.store_order_created','store_order',v_order_id::text,
    jsonb_build_object('business_id',p_business_id,'payment_method',p_payment_method,
      'item_count',jsonb_array_length(p_items),'total_pkr',v_subtotal+v_delivery_fee));

  return jsonb_build_object(
    'order_id',v_order_id,'order_number',v_order_number,
    'items_subtotal_pkr',v_subtotal,'delivery_fee_pkr',v_delivery_fee,
    'total_pkr',v_subtotal+v_delivery_fee,'payment_method',p_payment_method,
    'payment_status',v_payment_status,'fulfillment_status','pending','replayed',false
  );
end
$function$;

revoke all on function private.create_guest_store_order(uuid,jsonb,text,text,text,uuid,text,uuid,text,text) from public, anon, authenticated;
grant execute on function private.create_guest_store_order(uuid,jsonb,text,text,text,uuid,text,uuid,text,text) to service_role;

commit;
