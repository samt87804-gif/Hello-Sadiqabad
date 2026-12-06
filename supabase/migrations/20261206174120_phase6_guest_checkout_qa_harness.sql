begin;

insert into public.business_products (
  id,business_id,name_en,name_ur,description_en,description_ur,price,image_url,
  is_active,sort_order,photo_urls,slug,meta_title_en,meta_description_en,deleted_at
) values (
  '6f6a5d1b-7c31-4f25-9a3b-2c7e1d8a5f40',
  'a483c7b6-0eae-4172-b724-56279216da51',
  'QA PH6 Synthetic Product',
  'QA PH6 ٹیسٹ پروڈکٹ',
  'Temporary synthetic checkout test fixture. Not for sale.',
  null,1.00,null,false,999,'{}',
  'qa-ph6-synthetic-product-20261206',
  null,null,now()
);

insert into public.business_store_payment_methods (
  business_id,method,is_enabled,account_title,bank_name,account_number,iban,mobile_number
) values (
  'a483c7b6-0eae-4172-b724-56279216da51',
  'bank_transfer',false,'QA TEST ONLY','NOT A REAL BANK','0000000000',null,null
);

create or replace function private.phase6_qa_create_guest_store_order(
  p_idempotency_key uuid,
  p_guest_token_hash text,
  p_request_hash text
) returns jsonb
language plpgsql
security definer
set search_path=''
as $function$
declare
  v_product public.business_products%rowtype;
  v_method public.business_store_payment_methods%rowtype;
  v_result jsonb;
begin
  if p_idempotency_key is null
     or p_guest_token_hash is null or p_guest_token_hash !~ '^[0-9a-f]{64}$'
     or p_request_hash is null or p_request_hash !~ '^[0-9a-f]{64}$' then
    raise exception 'Invalid Phase 6 QA request' using errcode='22023';
  end if;

  select p.* into v_product
  from public.business_products p
  where p.id='6f6a5d1b-7c31-4f25-9a3b-2c7e1d8a5f40'
    and p.business_id='a483c7b6-0eae-4172-b724-56279216da51'
    and p.slug='qa-ph6-synthetic-product-20261206'
    and p.name_en='QA PH6 Synthetic Product'
    and p.price=1.00
    and p.is_active=false
    and p.deleted_at is not null
  for update;
  if not found then
    raise exception 'Phase 6 QA product fixture is unavailable' using errcode='P0002';
  end if;

  select m.* into v_method
  from public.business_store_payment_methods m
  where m.business_id='a483c7b6-0eae-4172-b724-56279216da51'
    and m.method='bank_transfer'
    and m.is_enabled=false
    and m.account_title='QA TEST ONLY'
    and m.bank_name='NOT A REAL BANK'
    and m.account_number='0000000000'
  for update;
  if not found then
    raise exception 'Phase 6 QA payment fixture is unavailable' using errcode='P0002';
  end if;

  -- Temporarily enable only inside this transaction. Other sessions never see
  -- the active product or payment method because these changes are uncommitted.
  update public.business_products
  set is_active=true,deleted_at=null
  where id=v_product.id;
  update public.business_store_payment_methods
  set is_enabled=true
  where business_id=v_method.business_id and method=v_method.method;

  v_result := private.create_guest_store_order(
    'a483c7b6-0eae-4172-b724-56279216da51',
    jsonb_build_array(jsonb_build_object(
      'product_id','6f6a5d1b-7c31-4f25-9a3b-2c7e1d8a5f40',
      'variant_id',null,
      'quantity',1
    )),
    'QA PH6 Synthetic Guest',
    '+923000000000',
    'QA ONLY - Phase 6 synthetic test. DO NOT DELIVER.',
    '9b8d6fc5-36f4-4209-9bd5-7a5d04e6adcd',
    'bank_transfer',
    p_idempotency_key,
    p_guest_token_hash,
    p_request_hash
  );

  update public.business_products
  set is_active=v_product.is_active,deleted_at=v_product.deleted_at,updated_at=v_product.updated_at
  where id=v_product.id;
  update public.business_store_payment_methods
  set is_enabled=v_method.is_enabled,updated_at=v_method.updated_at
  where business_id=v_method.business_id and method=v_method.method;

  return v_result;
end
$function$;

create or replace function public.phase6_qa_create_guest_store_order(
  p_idempotency_key uuid,
  p_guest_token_hash text,
  p_request_hash text
) returns jsonb
language sql
security invoker
set search_path=''
as $function$
  select private.phase6_qa_create_guest_store_order(p_idempotency_key,p_guest_token_hash,p_request_hash);
$function$;

revoke all on function private.phase6_qa_create_guest_store_order(uuid,text,text) from public,anon,authenticated;
grant execute on function private.phase6_qa_create_guest_store_order(uuid,text,text) to service_role;
revoke all on function public.phase6_qa_create_guest_store_order(uuid,text,text) from public,anon,authenticated;
grant execute on function public.phase6_qa_create_guest_store_order(uuid,text,text) to service_role;

commit;