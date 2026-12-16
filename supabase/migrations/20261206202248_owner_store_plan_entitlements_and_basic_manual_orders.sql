-- Enforce Owner plan entitlements and allow Basic manual orders without Customer Book access.
begin;
create or replace function private.owner_require_business_plan(p_business_id uuid,p_minimum_plan text)
returns text language plpgsql stable security definer set search_path=''
as $function$
declare v_owner_id uuid:=auth.uid(); v_plan text;
begin
 if v_owner_id is null or p_business_id is null or p_minimum_plan not in ('basic','premium') then raise exception 'Invalid business entitlement request' using errcode='22023'; end if;
 if not exists(select 1 from public.profiles p where p.id=v_owner_id and p.role='owner' and p.is_active=true)
 or not exists(select 1 from public.businesses b where b.id=p_business_id and b.owner_id=v_owner_id) then raise exception 'Business access denied' using errcode='42501'; end if;
 v_plan:=coalesce(private.effective_plan(p_business_id),'free');
 if p_minimum_plan='premium' and v_plan<>'premium' then raise exception 'This feature requires an active Premium plan' using errcode='42501'; end if;
 if p_minimum_plan='basic' and v_plan not in ('basic','premium') then raise exception 'This feature requires an active Basic or Premium plan' using errcode='42501'; end if;
 return v_plan;
end $function$;
create or replace function private.owner_require_order_plan(p_order_id uuid,p_minimum_plan text)
returns text language plpgsql stable security definer set search_path=''
as $function$
declare v_business_id uuid;
begin
 if p_order_id is null then raise exception 'Order was not found' using errcode='P0002'; end if;
 select o.business_id into v_business_id from private.store_orders o where o.id=p_order_id;
 if not found then raise exception 'Order was not found' using errcode='P0002'; end if;
 return private.owner_require_business_plan(v_business_id,p_minimum_plan);
end $function$;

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
  if not found or v_customer.phone_e164<>p_phone_e164 then raise exception 'Select a valid saved customer for this business' using errcode='P0002'; end if;
  update private.business_customers set full_name=btrim(p_customer_name),delivery_address=btrim(p_delivery_address),
   area_id=p_area_id,updated_by=auth.uid(),updated_at=now() where id=p_customer_id and business_id=p_business_id;
  v_customer_id:=p_customer_id;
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

revoke all on function private.owner_require_business_plan(uuid,text) from public,anon,authenticated,service_role;
revoke all on function private.owner_require_order_plan(uuid,text) from public,anon,authenticated,service_role;
revoke all on function private.owner_create_manual_store_order(uuid,uuid,text,text,jsonb,text,uuid,numeric) from public,anon,authenticated,service_role;

create or replace function public.owner_list_business_customers(p_business_id uuid,p_search text default null,p_limit integer default 50,p_offset integer default 0)
returns jsonb language plpgsql security definer set search_path=''
as $function$ begin perform private.owner_require_business_plan(p_business_id,'premium'); return private.owner_list_business_customers(p_business_id,p_search,p_limit,p_offset); end $function$;
create or replace function public.owner_upsert_business_customer(p_business_id uuid,p_customer_id uuid,p_full_name text,p_phone_e164 text,p_email text default null,p_delivery_address text default null,p_area_id uuid default null,p_notes text default null)
returns jsonb language plpgsql security definer set search_path=''
as $function$ begin perform private.owner_require_business_plan(p_business_id,'premium'); return private.owner_upsert_business_customer(p_business_id,p_customer_id,p_full_name,p_phone_e164,p_email,p_delivery_address,p_area_id,p_notes); end $function$;
create or replace function public.owner_archive_business_customer(p_business_id uuid,p_customer_id uuid)
returns void language plpgsql security definer set search_path=''
as $function$ begin perform private.owner_require_business_plan(p_business_id,'premium'); perform private.owner_archive_business_customer(p_business_id,p_customer_id); end $function$;

create or replace function public.owner_list_business_expenses(p_business_id uuid,p_start_date date default null,p_end_date date default null,p_search text default null,p_limit integer default 50,p_offset integer default 0)
returns jsonb language plpgsql security definer set search_path=''
as $function$ begin perform private.owner_require_business_plan(p_business_id,'premium'); return private.owner_list_business_expenses(p_business_id,p_start_date,p_end_date,p_search,p_limit,p_offset); end $function$;
create or replace function public.owner_upsert_business_expense(p_business_id uuid,p_expense_id uuid,p_expense_date date,p_category text,p_description text,p_amount_pkr numeric,p_notes text default null)
returns jsonb language plpgsql security definer set search_path=''
as $function$ begin perform private.owner_require_business_plan(p_business_id,'premium'); return private.owner_upsert_business_expense(p_business_id,p_expense_id,p_expense_date,p_category,p_description,p_amount_pkr,p_notes); end $function$;
create or replace function public.owner_archive_business_expense(p_business_id uuid,p_expense_id uuid)
returns void language plpgsql security definer set search_path=''
as $function$ begin perform private.owner_require_business_plan(p_business_id,'premium'); perform private.owner_archive_business_expense(p_business_id,p_expense_id); end $function$;

create or replace function public.owner_query_store_orders(p_business_id uuid,p_payment_status text default null,p_fulfillment_status text default null,p_search text default null,p_sort_order text default 'newest',p_limit integer default 50,p_offset integer default 0)
returns jsonb language plpgsql security definer set search_path=''
as $function$ begin perform private.owner_require_business_plan(p_business_id,'basic'); return private.owner_query_store_orders(p_business_id,p_payment_status,p_fulfillment_status,p_search,p_sort_order,p_limit,p_offset); end $function$;
create or replace function public.owner_list_store_orders(p_business_id uuid,p_payment_status text default null,p_fulfillment_status text default null,p_limit integer default 50,p_offset integer default 0)
returns jsonb language plpgsql security definer set search_path=''
as $function$ begin perform private.owner_require_business_plan(p_business_id,'basic'); return private.owner_list_store_orders(p_business_id,p_payment_status,p_fulfillment_status,p_limit,p_offset); end $function$;
create or replace function public.owner_get_store_order_detail(p_order_id uuid)
returns jsonb language plpgsql security definer set search_path=''
as $function$ begin perform private.owner_require_order_plan(p_order_id,'basic'); return private.owner_get_store_order_detail(p_order_id); end $function$;
create or replace function public.owner_create_store_order(p_business_id uuid,p_customer_id uuid,p_items jsonb,p_delivery_address text,p_area_id uuid,p_delivery_fee_pkr numeric default 0,p_mark_paid boolean default false)
returns jsonb language plpgsql security definer set search_path=''
as $function$ begin perform private.owner_require_business_plan(p_business_id,'premium'); return private.owner_create_store_order(p_business_id,p_customer_id,p_items,p_delivery_address,p_area_id,p_delivery_fee_pkr,p_mark_paid); end $function$;
create or replace function public.owner_create_manual_store_order(p_business_id uuid,p_customer_id uuid,p_customer_name text,p_phone_e164 text,p_items jsonb,p_delivery_address text,p_area_id uuid,p_delivery_fee_pkr numeric default 0)
returns jsonb language plpgsql security definer set search_path=''
as $function$ begin return private.owner_create_manual_store_order(p_business_id,p_customer_id,p_customer_name,p_phone_e164,p_items,p_delivery_address,p_area_id,p_delivery_fee_pkr); end $function$;
create or replace function public.owner_update_store_order(p_order_id uuid,p_customer_id uuid,p_customer_name text,p_phone_e164 text,p_delivery_address text,p_area_id uuid,p_delivery_fee_pkr numeric,p_items jsonb)
returns jsonb language plpgsql security definer set search_path=''
as $function$ begin perform private.owner_require_order_plan(p_order_id,'basic'); return private.owner_update_store_order(p_order_id,p_customer_id,p_customer_name,p_phone_e164,p_delivery_address,p_area_id,p_delivery_fee_pkr,p_items); end $function$;
create or replace function public.owner_archive_store_order(p_order_id uuid)
returns void language plpgsql security definer set search_path=''
as $function$ begin perform private.owner_require_order_plan(p_order_id,'basic'); perform private.owner_archive_store_order(p_order_id); end $function$;
create or replace function public.owner_mark_store_order_cash_received(p_order_id uuid)
returns jsonb language plpgsql security definer set search_path=''
as $function$ begin perform private.owner_require_order_plan(p_order_id,'basic'); return private.owner_mark_store_order_cash_received(p_order_id); end $function$;
create or replace function public.owner_update_store_order_fulfillment(p_order_id uuid,p_next_status text)
returns jsonb language plpgsql security definer set search_path=''
as $function$ begin perform private.owner_require_order_plan(p_order_id,'basic'); return private.owner_update_store_order_fulfillment(p_order_id,p_next_status); end $function$;
create or replace function public.owner_review_store_payment_proof(p_order_id uuid,p_evidence_id uuid,p_decision text,p_rejection_reason text default null)
returns jsonb language plpgsql security definer set search_path=''
as $function$ begin perform private.owner_require_order_plan(p_order_id,'basic'); return private.owner_review_store_payment_proof(p_order_id,p_evidence_id,p_decision,p_rejection_reason); end $function$;

revoke all on function private.owner_list_business_customers(uuid,text,integer,integer) from public,anon,authenticated;
revoke all on function private.owner_upsert_business_customer(uuid,uuid,text,text,text,text,uuid,text) from public,anon,authenticated;
revoke all on function private.owner_archive_business_customer(uuid,uuid) from public,anon,authenticated;
revoke all on function private.owner_list_business_expenses(uuid,date,date,text,integer,integer) from public,anon,authenticated;
revoke all on function private.owner_upsert_business_expense(uuid,uuid,date,text,text,numeric,text) from public,anon,authenticated;
revoke all on function private.owner_archive_business_expense(uuid,uuid) from public,anon,authenticated;
revoke all on function private.owner_query_store_orders(uuid,text,text,text,text,integer,integer) from public,anon,authenticated;
revoke all on function private.owner_list_store_orders(uuid,text,text,integer,integer) from public,anon,authenticated;
revoke all on function private.owner_get_store_order_detail(uuid) from public,anon,authenticated;
revoke all on function private.owner_create_store_order(uuid,uuid,jsonb,text,uuid,numeric,boolean) from public,anon,authenticated;
revoke all on function private.owner_update_store_order(uuid,uuid,text,text,text,uuid,numeric,jsonb) from public,anon,authenticated;
revoke all on function private.owner_archive_store_order(uuid) from public,anon,authenticated;
revoke all on function private.owner_mark_store_order_cash_received(uuid) from public,anon,authenticated;
revoke all on function private.owner_update_store_order_fulfillment(uuid,text) from public,anon,authenticated;
revoke all on function private.owner_review_store_payment_proof(uuid,uuid,text,text) from public,anon,authenticated;

revoke all on function public.owner_list_business_customers(uuid,text,integer,integer) from public,anon; grant execute on function public.owner_list_business_customers(uuid,text,integer,integer) to authenticated;
revoke all on function public.owner_upsert_business_customer(uuid,uuid,text,text,text,text,uuid,text) from public,anon; grant execute on function public.owner_upsert_business_customer(uuid,uuid,text,text,text,text,uuid,text) to authenticated;
revoke all on function public.owner_archive_business_customer(uuid,uuid) from public,anon; grant execute on function public.owner_archive_business_customer(uuid,uuid) to authenticated;
revoke all on function public.owner_list_business_expenses(uuid,date,date,text,integer,integer) from public,anon; grant execute on function public.owner_list_business_expenses(uuid,date,date,text,integer,integer) to authenticated;
revoke all on function public.owner_upsert_business_expense(uuid,uuid,date,text,text,numeric,text) from public,anon; grant execute on function public.owner_upsert_business_expense(uuid,uuid,date,text,text,numeric,text) to authenticated;
revoke all on function public.owner_archive_business_expense(uuid,uuid) from public,anon; grant execute on function public.owner_archive_business_expense(uuid,uuid) to authenticated;
revoke all on function public.owner_query_store_orders(uuid,text,text,text,text,integer,integer) from public,anon; grant execute on function public.owner_query_store_orders(uuid,text,text,text,text,integer,integer) to authenticated;
revoke all on function public.owner_list_store_orders(uuid,text,text,integer,integer) from public,anon; grant execute on function public.owner_list_store_orders(uuid,text,text,integer,integer) to authenticated;
revoke all on function public.owner_get_store_order_detail(uuid) from public,anon; grant execute on function public.owner_get_store_order_detail(uuid) to authenticated;
revoke all on function public.owner_create_store_order(uuid,uuid,jsonb,text,uuid,numeric,boolean) from public,anon; grant execute on function public.owner_create_store_order(uuid,uuid,jsonb,text,uuid,numeric,boolean) to authenticated;
revoke all on function public.owner_create_manual_store_order(uuid,uuid,text,text,jsonb,text,uuid,numeric) from public,anon; grant execute on function public.owner_create_manual_store_order(uuid,uuid,text,text,jsonb,text,uuid,numeric) to authenticated;
revoke all on function public.owner_update_store_order(uuid,uuid,text,text,text,uuid,numeric,jsonb) from public,anon; grant execute on function public.owner_update_store_order(uuid,uuid,text,text,text,uuid,numeric,jsonb) to authenticated;
revoke all on function public.owner_archive_store_order(uuid) from public,anon; grant execute on function public.owner_archive_store_order(uuid) to authenticated;
revoke all on function public.owner_mark_store_order_cash_received(uuid) from public,anon; grant execute on function public.owner_mark_store_order_cash_received(uuid) to authenticated;
revoke all on function public.owner_update_store_order_fulfillment(uuid,text) from public,anon; grant execute on function public.owner_update_store_order_fulfillment(uuid,text) to authenticated;
revoke all on function public.owner_review_store_payment_proof(uuid,uuid,text,text) from public,anon; grant execute on function public.owner_review_store_payment_proof(uuid,uuid,text,text) to authenticated;
commit;