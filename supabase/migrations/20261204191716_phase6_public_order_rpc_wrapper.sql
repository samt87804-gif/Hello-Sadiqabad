-- Expose a narrowly granted public Data API wrapper for the private order transaction.
begin;
create or replace function public.create_guest_store_order(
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
language sql
security invoker
set search_path = ''
as $function$
  select private.create_guest_store_order(
    p_business_id,p_items,p_customer_name,p_phone_e164,p_delivery_address,
    p_area_id,p_payment_method,p_idempotency_key,p_guest_token_hash,p_request_hash
  );
$function$;
revoke all on function public.create_guest_store_order(uuid,jsonb,text,text,text,uuid,text,uuid,text,text)
  from public,anon,authenticated;
grant execute on function public.create_guest_store_order(uuid,jsonb,text,text,text,uuid,text,uuid,text,text)
  to service_role;
commit;
