-- Owner Business Management Center foundation: private customer book, expense register and safe order management.
begin;
create table private.business_customers (
 id uuid primary key default gen_random_uuid(),
 business_id uuid not null references public.businesses(id) on delete restrict,
 full_name text not null check (char_length(btrim(full_name)) between 2 and 100),
 phone_e164 text not null check (phone_e164 ~ '^\+923[0-9]{9}$'),
 email text check (email is null or char_length(email)<=254),
 delivery_address text check (delivery_address is null or char_length(delivery_address)<=500),
 area_id uuid references public.areas(id) on delete set null,
 notes text check (notes is null or char_length(notes)<=1000),
 last_order_at timestamptz,
 archived_at timestamptz,
 created_by uuid references public.profiles(id) on delete set null,
 updated_by uuid references public.profiles(id) on delete set null,
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now()
);
create unique index business_customers_active_phone_uidx on private.business_customers(business_id,phone_e164) where archived_at is null;
create index business_customers_business_created_idx on private.business_customers(business_id,created_at desc) where archived_at is null;
alter table private.business_customers enable row level security;
revoke all on private.business_customers from public,anon,authenticated;
grant all on private.business_customers to service_role;

create table private.business_expenses (
 id uuid primary key default gen_random_uuid(),
 business_id uuid not null references public.businesses(id) on delete restrict,
 expense_date date not null default ((now() at time zone 'Asia/Karachi')::date),
 category text not null check (category in ('inventory','rent','utilities','salaries','transport','marketing','maintenance','packaging','other')),
 description text not null check (char_length(btrim(description)) between 2 and 160),
 amount_pkr numeric(12,2) not null check (amount_pkr>0 and amount_pkr<=999999999.99),
 notes text check (notes is null or char_length(notes)<=1000),
 deleted_at timestamptz,
 created_by uuid references public.profiles(id) on delete set null,
 updated_by uuid references public.profiles(id) on delete set null,
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now()
);
create index business_expenses_business_date_idx on private.business_expenses(business_id,expense_date desc,created_at desc) where deleted_at is null;
alter table private.business_expenses enable row level security;
revoke all on private.business_expenses from public,anon,authenticated;
grant all on private.business_expenses to service_role;

alter table private.store_orders add column order_source text not null default 'guest',
 add column customer_id uuid references private.business_customers(id) on delete set null,
 add column paid_at timestamptz, add column deleted_at timestamptz;
alter table private.store_orders add constraint store_orders_order_source_check check (order_source in ('guest','owner_manual'));
alter table private.store_orders drop constraint store_orders_payment_method_check;
alter table private.store_orders add constraint store_orders_payment_method_check check (payment_method in ('bank_transfer','jazzcash','easypaisa','cod','cash'));
create index store_orders_business_paid_idx on private.store_orders(business_id,paid_at desc) where paid_at is not null and deleted_at is null;
create index store_orders_business_active_created_idx on private.store_orders(business_id,created_at desc) where deleted_at is null;

update private.store_orders o set paid_at=coalesce(
 (select max(al.created_at) from public.audit_logs al where al.entity='store_order' and al.entity_id=o.id::text and al.action in ('owner.store_payment_proof_verify','owner.store_order_cash_received')),
 (select max(e.reviewed_at) from private.store_order_payment_evidence e where e.order_id=o.id and e.status='verified'),o.updated_at)
where o.payment_status in ('verified','cash_received') and o.paid_at is null;

insert into private.business_customers(business_id,full_name,phone_e164,delivery_address,area_id,last_order_at)
select distinct on (o.business_id,o.phone_e164) o.business_id,o.customer_name,o.phone_e164,o.delivery_address,o.area_id,o.created_at
from private.store_orders o where o.deleted_at is null order by o.business_id,o.phone_e164,o.created_at desc
on conflict (business_id,phone_e164) where archived_at is null do update set
 full_name=excluded.full_name,delivery_address=excluded.delivery_address,area_id=excluded.area_id,
 last_order_at=greatest(coalesce(private.business_customers.last_order_at,excluded.last_order_at),excluded.last_order_at),updated_at=now();
update private.store_orders o set customer_id=c.id from private.business_customers c
where c.business_id=o.business_id and c.phone_e164=o.phone_e164 and c.archived_at is null and o.customer_id is null;

CREATE OR REPLACE FUNCTION private.owner_archive_business_customer(p_business_id uuid, p_customer_id uuid)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
 if auth.uid() is null or not exists(select 1 from public.profiles p where p.id=auth.uid() and p.role='owner' and p.is_active=true)
    or not exists(select 1 from public.businesses b where b.id=p_business_id and b.owner_id=auth.uid()) then
   raise exception 'Business access denied' using errcode='42501';
 end if;
 update private.business_customers set archived_at=now(),updated_by=auth.uid(),updated_at=now()
 where id=p_customer_id and business_id=p_business_id and archived_at is null;
 if not found then raise exception 'Customer was not found' using errcode='P0002'; end if;
 insert into public.audit_logs(actor_id,action,entity,entity_id,details)
 values(auth.uid(),'owner.customer_archived','business_customer',p_customer_id::text,jsonb_build_object('business_id',p_business_id));
end
$function$;

CREATE OR REPLACE FUNCTION private.owner_archive_business_expense(p_business_id uuid, p_expense_id uuid)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
 if auth.uid() is null or not exists(select 1 from public.profiles p where p.id=auth.uid() and p.role='owner' and p.is_active=true)
    or not exists(select 1 from public.businesses b where b.id=p_business_id and b.owner_id=auth.uid()) then
   raise exception 'Business access denied' using errcode='42501';
 end if;
 update private.business_expenses set deleted_at=now(),updated_by=auth.uid(),updated_at=now()
 where id=p_expense_id and business_id=p_business_id and deleted_at is null;
 if not found then raise exception 'Expense was not found' using errcode='P0002'; end if;
 insert into public.audit_logs(actor_id,action,entity,entity_id,details)
 values(auth.uid(),'owner.expense_archived','business_expense',p_expense_id::text,jsonb_build_object('business_id',p_business_id));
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

CREATE OR REPLACE FUNCTION private.owner_list_business_customers(p_business_id uuid, p_search text DEFAULT NULL::text, p_limit integer DEFAULT 50, p_offset integer DEFAULT 0)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare v_result jsonb; v_search text:=nullif(btrim(coalesce(p_search,'')),'');
begin
 if auth.uid() is null or p_business_id is null or p_limit not between 1 and 100 or p_offset not between 0 and 10000 or char_length(coalesce(v_search,''))>100 then
   raise exception 'Invalid customer list request' using errcode='22023';
 end if;
 if not exists(select 1 from public.profiles p where p.id=auth.uid() and p.role='owner' and p.is_active=true)
    or not exists(select 1 from public.businesses b where b.id=p_business_id and b.owner_id=auth.uid()) then
   raise exception 'Business access denied' using errcode='42501';
 end if;
 select coalesce(jsonb_agg(q.row_data order by q.created_at desc),'[]'::jsonb) into v_result from (
   select c.created_at,jsonb_build_object('id',c.id,'business_id',c.business_id,'full_name',c.full_name,
     'phone_e164',c.phone_e164,'email',c.email,'delivery_address',c.delivery_address,'area_id',c.area_id,
     'notes',c.notes,'last_order_at',c.last_order_at,'order_count',(select count(*) from private.store_orders o
       where o.customer_id=c.id and o.deleted_at is null),'created_at',c.created_at,'updated_at',c.updated_at)
     as row_data
   from private.business_customers c
   where c.business_id=p_business_id and c.archived_at is null
     and (v_search is null or position(lower(v_search) in lower(c.full_name))>0 or position(lower(v_search) in lower(c.phone_e164))>0)
   order by c.created_at desc,c.id desc limit p_limit offset p_offset
 ) q;
 return v_result;
end
$function$;

CREATE OR REPLACE FUNCTION private.owner_list_business_expenses(p_business_id uuid, p_start_date date DEFAULT NULL::date, p_end_date date DEFAULT NULL::date, p_search text DEFAULT NULL::text, p_limit integer DEFAULT 50, p_offset integer DEFAULT 0)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare v_items jsonb; v_total integer; v_sum numeric; v_search text:=nullif(btrim(coalesce(p_search,'')),'');
begin
 if auth.uid() is null or p_business_id is null or p_limit not between 1 and 100 or p_offset not between 0 and 10000
   or (p_start_date is not null and p_end_date is not null and p_start_date>p_end_date)
   or char_length(coalesce(v_search,''))>100 then
   raise exception 'Invalid expense list request' using errcode='22023';
 end if;
 if not exists(select 1 from public.profiles p where p.id=auth.uid() and p.role='owner' and p.is_active=true)
    or not exists(select 1 from public.businesses b where b.id=p_business_id and b.owner_id=auth.uid()) then
   raise exception 'Business access denied' using errcode='42501';
 end if;
 select count(*),coalesce(sum(e.amount_pkr),0) into v_total,v_sum
 from private.business_expenses e where e.business_id=p_business_id and e.deleted_at is null
   and (p_start_date is null or e.expense_date>=p_start_date) and (p_end_date is null or e.expense_date<=p_end_date)
   and (v_search is null or position(lower(v_search) in lower(e.description))>0 or position(lower(v_search) in lower(e.category))>0);
 select coalesce(jsonb_agg(to_jsonb(q) order by q.expense_date desc,q.created_at desc),'[]'::jsonb) into v_items
 from (select e.id,e.business_id,e.expense_date,e.category,e.description,e.amount_pkr,e.notes,e.created_at,e.updated_at
   from private.business_expenses e where e.business_id=p_business_id and e.deleted_at is null
     and (p_start_date is null or e.expense_date>=p_start_date) and (p_end_date is null or e.expense_date<=p_end_date)
     and (v_search is null or position(lower(v_search) in lower(e.description))>0 or position(lower(v_search) in lower(e.category))>0)
   order by e.expense_date desc,e.created_at desc limit p_limit offset p_offset) q;
 return jsonb_build_object('items',v_items,'total',v_total,'amount_total',v_sum);
end
$function$;

CREATE OR REPLACE FUNCTION private.owner_upsert_business_customer(p_business_id uuid, p_customer_id uuid, p_full_name text, p_phone_e164 text, p_email text, p_delivery_address text, p_area_id uuid, p_notes text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare v_row private.business_customers%rowtype;
begin
 if auth.uid() is null or p_business_id is null or p_full_name is null or char_length(btrim(p_full_name)) not between 2 and 100
   or p_phone_e164 is null or p_phone_e164 !~ '^\+923[0-9]{9}$'
   or char_length(coalesce(p_email,''))>254 or char_length(coalesce(p_delivery_address,''))>500
   or char_length(coalesce(p_notes,''))>1000 then
   raise exception 'Customer details are invalid' using errcode='22023';
 end if;
 if not exists(select 1 from public.profiles p where p.id=auth.uid() and p.role='owner' and p.is_active=true)
    or not exists(select 1 from public.businesses b where b.id=p_business_id and b.owner_id=auth.uid()) then
   raise exception 'Business access denied' using errcode='42501';
 end if;
 if p_area_id is not null and not exists(select 1 from public.areas a join public.businesses b on b.city_id=a.city_id
   where b.id=p_business_id and a.id=p_area_id and a.is_active=true) then
   raise exception 'Select a valid active area' using errcode='22023';
 end if;
 if p_customer_id is not null then
   update private.business_customers set full_name=btrim(p_full_name),phone_e164=p_phone_e164,
     email=nullif(btrim(coalesce(p_email,'')),''),delivery_address=nullif(btrim(coalesce(p_delivery_address,'')),''),
     area_id=p_area_id,notes=nullif(btrim(coalesce(p_notes,'')),''),updated_by=auth.uid(),updated_at=now()
   where id=p_customer_id and business_id=p_business_id and archived_at is null returning * into v_row;
   if not found then raise exception 'Customer was not found' using errcode='P0002'; end if;
 else
   insert into private.business_customers(business_id,full_name,phone_e164,email,delivery_address,area_id,notes,created_by,updated_by)
   values(p_business_id,btrim(p_full_name),p_phone_e164,nullif(btrim(coalesce(p_email,'')),''),
     nullif(btrim(coalesce(p_delivery_address,'')),''),p_area_id,nullif(btrim(coalesce(p_notes,'')),''),auth.uid(),auth.uid())
   on conflict (business_id,phone_e164) where archived_at is null
   do update set full_name=excluded.full_name,email=excluded.email,delivery_address=excluded.delivery_address,
     area_id=excluded.area_id,notes=excluded.notes,updated_by=auth.uid(),updated_at=now()
   returning * into v_row;
 end if;
 insert into public.audit_logs(actor_id,action,entity,entity_id,details)
 values(auth.uid(),case when p_customer_id is null then 'owner.customer_created' else 'owner.customer_updated' end,
   'business_customer',v_row.id::text,jsonb_build_object('business_id',p_business_id));
 return jsonb_build_object('id',v_row.id,'business_id',v_row.business_id,'full_name',v_row.full_name,
   'phone_e164',v_row.phone_e164,'email',v_row.email,'delivery_address',v_row.delivery_address,
   'area_id',v_row.area_id,'notes',v_row.notes,'last_order_at',v_row.last_order_at,'created_at',v_row.created_at,'updated_at',v_row.updated_at);
end
$function$;

CREATE OR REPLACE FUNCTION private.owner_upsert_business_expense(p_business_id uuid, p_expense_id uuid, p_expense_date date, p_category text, p_description text, p_amount_pkr numeric, p_notes text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare v_row private.business_expenses%rowtype;
begin
 if auth.uid() is null or p_business_id is null or p_expense_date is null or p_expense_date>(now() at time zone 'Asia/Karachi')::date
   or p_category not in ('inventory','rent','utilities','salaries','transport','marketing','maintenance','packaging','other')
   or p_description is null or char_length(btrim(p_description)) not between 2 and 160
   or p_amount_pkr is null or p_amount_pkr<=0 or p_amount_pkr>999999999.99
   or char_length(coalesce(p_notes,''))>1000 then
   raise exception 'Expense details are invalid' using errcode='22023';
 end if;
 if not exists(select 1 from public.profiles p where p.id=auth.uid() and p.role='owner' and p.is_active=true)
    or not exists(select 1 from public.businesses b where b.id=p_business_id and b.owner_id=auth.uid()) then
   raise exception 'Business access denied' using errcode='42501';
 end if;
 if p_expense_id is null then
   insert into private.business_expenses(business_id,expense_date,category,description,amount_pkr,notes,created_by,updated_by)
   values(p_business_id,p_expense_date,p_category,btrim(p_description),p_amount_pkr,nullif(btrim(coalesce(p_notes,'')),''),auth.uid(),auth.uid())
   returning * into v_row;
 else
   update private.business_expenses set expense_date=p_expense_date,category=p_category,description=btrim(p_description),
     amount_pkr=p_amount_pkr,notes=nullif(btrim(coalesce(p_notes,'')),''),updated_by=auth.uid(),updated_at=now()
   where id=p_expense_id and business_id=p_business_id and deleted_at is null returning * into v_row;
   if not found then raise exception 'Expense was not found' using errcode='P0002'; end if;
 end if;
 insert into public.audit_logs(actor_id,action,entity,entity_id,details)
 values(auth.uid(),case when p_expense_id is null then 'owner.expense_created' else 'owner.expense_updated' end,
   'business_expense',v_row.id::text,jsonb_build_object('business_id',p_business_id,'amount_pkr',v_row.amount_pkr,'category',v_row.category));
 return to_jsonb(v_row)-'deleted_at' ;
end
$function$;

CREATE OR REPLACE FUNCTION private.sync_store_order_customer()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare v_customer_id uuid;
begin
  if new.customer_id is null then
    insert into private.business_customers(business_id,full_name,phone_e164,delivery_address,area_id,last_order_at)
    values(new.business_id,new.customer_name,new.phone_e164,new.delivery_address,new.area_id,new.created_at)
    on conflict (business_id,phone_e164) where archived_at is null
    do update set full_name=excluded.full_name,delivery_address=excluded.delivery_address,
      area_id=excluded.area_id,last_order_at=greatest(coalesce(private.business_customers.last_order_at,excluded.last_order_at),excluded.last_order_at),
      updated_at=now()
    returning id into v_customer_id;
    update private.store_orders set customer_id=v_customer_id where id=new.id;
  else
    update private.business_customers
    set last_order_at=greatest(coalesce(last_order_at,new.created_at),new.created_at),updated_at=now()
    where id=new.customer_id and business_id=new.business_id and archived_at is null;
  end if;
  return new;
end
$function$;

CREATE OR REPLACE FUNCTION public.owner_archive_business_customer(p_business_id uuid, p_customer_id uuid)
 RETURNS void
 LANGUAGE sql
 SET search_path TO ''
AS $function$ select private.owner_archive_business_customer($1,$2); $function$;

CREATE OR REPLACE FUNCTION public.owner_archive_business_expense(p_business_id uuid, p_expense_id uuid)
 RETURNS void
 LANGUAGE sql
 SET search_path TO ''
AS $function$ select private.owner_archive_business_expense($1,$2); $function$;

CREATE OR REPLACE FUNCTION public.owner_archive_store_order(p_order_id uuid)
 RETURNS void
 LANGUAGE sql
 SET search_path TO ''
AS $function$ select private.owner_archive_store_order($1); $function$;

CREATE OR REPLACE FUNCTION public.owner_list_business_customers(p_business_id uuid, p_search text DEFAULT NULL::text, p_limit integer DEFAULT 50, p_offset integer DEFAULT 0)
 RETURNS jsonb
 LANGUAGE sql
 SET search_path TO ''
AS $function$ select private.owner_list_business_customers($1,$2,$3,$4); $function$;

CREATE OR REPLACE FUNCTION public.owner_list_business_expenses(p_business_id uuid, p_start_date date DEFAULT NULL::date, p_end_date date DEFAULT NULL::date, p_search text DEFAULT NULL::text, p_limit integer DEFAULT 50, p_offset integer DEFAULT 0)
 RETURNS jsonb
 LANGUAGE sql
 SET search_path TO ''
AS $function$ select private.owner_list_business_expenses($1,$2,$3,$4,$5,$6); $function$;

CREATE OR REPLACE FUNCTION public.owner_upsert_business_customer(p_business_id uuid, p_customer_id uuid, p_full_name text, p_phone_e164 text, p_email text DEFAULT NULL::text, p_delivery_address text DEFAULT NULL::text, p_area_id uuid DEFAULT NULL::uuid, p_notes text DEFAULT NULL::text)
 RETURNS jsonb
 LANGUAGE sql
 SET search_path TO ''
AS $function$ select private.owner_upsert_business_customer($1,$2,$3,$4,$5,$6,$7,$8); $function$;

CREATE OR REPLACE FUNCTION public.owner_upsert_business_expense(p_business_id uuid, p_expense_id uuid, p_expense_date date, p_category text, p_description text, p_amount_pkr numeric, p_notes text DEFAULT NULL::text)
 RETURNS jsonb
 LANGUAGE sql
 SET search_path TO ''
AS $function$ select private.owner_upsert_business_expense($1,$2,$3,$4,$5,$6,$7); $function$;


create trigger store_orders_sync_customer_after_insert after insert on private.store_orders
for each row execute function private.sync_store_order_customer();

grant usage on schema private to authenticated;
revoke all on function private.owner_archive_business_customer(uuid,uuid) from public,anon,authenticated;
grant execute on function private.owner_archive_business_customer(uuid,uuid) to authenticated;
revoke all on function private.owner_archive_business_expense(uuid,uuid) from public,anon,authenticated;
grant execute on function private.owner_archive_business_expense(uuid,uuid) to authenticated;
revoke all on function private.owner_archive_store_order(uuid) from public,anon,authenticated;
grant execute on function private.owner_archive_store_order(uuid) to authenticated;
revoke all on function private.owner_list_business_customers(uuid,text,integer,integer) from public,anon,authenticated;
grant execute on function private.owner_list_business_customers(uuid,text,integer,integer) to authenticated;
revoke all on function private.owner_list_business_expenses(uuid,date,date,text,integer,integer) from public,anon,authenticated;
grant execute on function private.owner_list_business_expenses(uuid,date,date,text,integer,integer) to authenticated;
revoke all on function private.owner_upsert_business_customer(uuid,uuid,text,text,text,text,uuid,text) from public,anon,authenticated;
grant execute on function private.owner_upsert_business_customer(uuid,uuid,text,text,text,text,uuid,text) to authenticated;
revoke all on function private.owner_upsert_business_expense(uuid,uuid,date,text,text,numeric,text) from public,anon,authenticated;
grant execute on function private.owner_upsert_business_expense(uuid,uuid,date,text,text,numeric,text) to authenticated;
revoke all on function private.sync_store_order_customer() from public,anon,authenticated;
revoke all on function public.owner_archive_business_customer(uuid,uuid) from public,anon;
grant execute on function public.owner_archive_business_customer(uuid,uuid) to authenticated;
revoke all on function public.owner_archive_business_expense(uuid,uuid) from public,anon;
grant execute on function public.owner_archive_business_expense(uuid,uuid) to authenticated;
revoke all on function public.owner_archive_store_order(uuid) from public,anon;
grant execute on function public.owner_archive_store_order(uuid) to authenticated;
revoke all on function public.owner_list_business_customers(uuid,text,integer,integer) from public,anon;
grant execute on function public.owner_list_business_customers(uuid,text,integer,integer) to authenticated;
revoke all on function public.owner_list_business_expenses(uuid,date,date,text,integer,integer) from public,anon;
grant execute on function public.owner_list_business_expenses(uuid,date,date,text,integer,integer) to authenticated;
revoke all on function public.owner_upsert_business_customer(uuid,uuid,text,text,text,text,uuid,text) from public,anon;
grant execute on function public.owner_upsert_business_customer(uuid,uuid,text,text,text,text,uuid,text) to authenticated;
revoke all on function public.owner_upsert_business_expense(uuid,uuid,date,text,text,numeric,text) from public,anon;
grant execute on function public.owner_upsert_business_expense(uuid,uuid,date,text,text,numeric,text) to authenticated;
commit;