-- Optional customer-provided delivery instructions. Private Owner detail only.
begin;

alter table private.store_orders
  add column delivery_instructions text;

alter table private.store_orders
  add constraint store_orders_delivery_instructions_length_check
  check (
    delivery_instructions is null
    or char_length(btrim(delivery_instructions)) between 1 and 500
  );

create or replace function private.create_guest_store_order(
  p_business_id uuid,
  p_items jsonb,
  p_customer_name text,
  p_phone_e164 text,
  p_delivery_address text,
  p_delivery_instructions text,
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
  v_instructions text := nullif(btrim(coalesce(p_delivery_instructions,'')), '');
  v_result jsonb;
  v_order_id uuid;
begin
  if v_instructions is not null and char_length(v_instructions) > 500 then
    raise exception 'Delivery instructions must not exceed 500 characters' using errcode='22023';
  end if;

  v_result := private.create_guest_store_order(
    p_business_id,p_items,p_customer_name,p_phone_e164,p_delivery_address,
    p_area_id,p_payment_method,p_idempotency_key,p_guest_token_hash,p_request_hash
  );
  v_order_id := (v_result->>'order_id')::uuid;

  update private.store_orders
  set delivery_instructions = v_instructions
  where id = v_order_id and business_id = p_business_id;

  if not found then
    raise exception 'Order could not be updated with delivery instructions' using errcode='P0002';
  end if;

  return v_result;
end
$function$;

revoke all on function private.create_guest_store_order(uuid,jsonb,text,text,text,text,uuid,text,uuid,text,text)
  from public, anon, authenticated;
grant execute on function private.create_guest_store_order(uuid,jsonb,text,text,text,text,uuid,text,uuid,text,text)
  to service_role;

create or replace function public.create_guest_store_order(
  p_business_id uuid,
  p_items jsonb,
  p_customer_name text,
  p_phone_e164 text,
  p_delivery_address text,
  p_delivery_instructions text,
  p_area_id uuid,
  p_payment_method text,
  p_idempotency_key uuid,
  p_guest_token_hash text,
  p_request_hash text
) returns jsonb
language sql
security invoker
set search_path = ''
as $function$
  select private.create_guest_store_order(
    p_business_id,p_items,p_customer_name,p_phone_e164,p_delivery_address,
    p_delivery_instructions,p_area_id,p_payment_method,p_idempotency_key,p_guest_token_hash,p_request_hash
  );
$function$;

revoke all on function public.create_guest_store_order(uuid,jsonb,text,text,text,text,uuid,text,uuid,text,text)
  from public, anon, authenticated;
grant execute on function public.create_guest_store_order(uuid,jsonb,text,text,text,text,uuid,text,uuid,text,text)
  to service_role;

do $migration$
declare
  v_definition text;
begin
  v_definition := pg_get_functiondef('private.owner_get_store_order_detail(uuid)'::regprocedure);
  v_definition := replace(
    v_definition,
    '''delivery_address'',v_order.delivery_address,',
    '''delivery_address'',v_order.delivery_address,''delivery_instructions'',v_order.delivery_instructions,'
  );
  if v_definition not like '%delivery_instructions%' then
    raise exception 'Could not safely extend the existing Owner order detail response';
  end if;
  execute v_definition;
end
$migration$;

commit;
