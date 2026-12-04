-- Phase 6 Increment 1: Owner-configurable store payment methods and COD coverage.
-- Order/Finance tables are intentionally not created in this increment.
begin;

create table public.business_store_settings (
  business_id uuid primary key references public.businesses(id) on delete cascade,
  cod_enabled boolean not null default false,
  cod_delivery_fee_pkr numeric(12,2) not null default 0
    check (cod_delivery_fee_pkr >= 0 and cod_delivery_fee_pkr <= 9999999.99),
  cod_minimum_order_pkr numeric(12,2) not null default 0
    check (cod_minimum_order_pkr >= 0 and cod_minimum_order_pkr <= 9999999.99),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.business_store_payment_methods (
  business_id uuid not null references public.businesses(id) on delete cascade,
  method text not null check (method in ('bank_transfer','jazzcash','easypaisa')),
  is_enabled boolean not null default false,
  account_title text,
  bank_name text,
  account_number text,
  iban text,
  mobile_number text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (business_id, method),
  check (account_title is null or char_length(account_title) <= 120),
  check (bank_name is null or char_length(bank_name) <= 120),
  check (account_number is null or char_length(account_number) <= 64),
  check (iban is null or char_length(iban) <= 34),
  check (mobile_number is null or char_length(mobile_number) <= 30)
);

create table public.business_store_delivery_areas (
  business_id uuid not null references public.businesses(id) on delete cascade,
  area_id uuid not null references public.areas(id) on delete restrict,
  created_at timestamptz not null default now(),
  primary key (business_id, area_id)
);
create index business_store_delivery_areas_area_idx
  on public.business_store_delivery_areas(area_id, business_id);

alter table public.business_store_settings enable row level security;
alter table public.business_store_payment_methods enable row level security;
alter table public.business_store_delivery_areas enable row level security;

revoke all on public.business_store_settings from public, anon, authenticated;
revoke all on public.business_store_payment_methods from public, anon, authenticated;
revoke all on public.business_store_delivery_areas from public, anon, authenticated;
grant select on public.business_store_settings to anon, authenticated;
grant select on public.business_store_payment_methods to anon, authenticated;
grant select on public.business_store_delivery_areas to anon, authenticated;
grant all on public.business_store_settings to service_role;
grant all on public.business_store_payment_methods to service_role;
grant all on public.business_store_delivery_areas to service_role;

create policy business_store_settings_public_cod_read
on public.business_store_settings for select to anon, authenticated
using (
  cod_enabled
  and exists (
    select 1 from public.businesses b
    where b.id = business_store_settings.business_id and b.status = 'published'
  )
);
create policy business_store_settings_owner_read
on public.business_store_settings for select to authenticated
using (
  exists (
    select 1 from public.businesses b
    join public.profiles p on p.id = b.owner_id
    where b.id = business_store_settings.business_id
      and b.owner_id = (select auth.uid())
      and p.role = 'owner' and p.is_active = true
  )
  or private.is_super_admin()
);

create policy business_store_payment_methods_public_read
on public.business_store_payment_methods for select to anon, authenticated
using (
  is_enabled
  and exists (
    select 1 from public.businesses b
    where b.id = business_store_payment_methods.business_id and b.status = 'published'
  )
);
create policy business_store_payment_methods_owner_read
on public.business_store_payment_methods for select to authenticated
using (
  exists (
    select 1 from public.businesses b
    join public.profiles p on p.id = b.owner_id
    where b.id = business_store_payment_methods.business_id
      and b.owner_id = (select auth.uid())
      and p.role = 'owner' and p.is_active = true
  )
  or private.is_super_admin()
);

create policy business_store_delivery_areas_public_read
on public.business_store_delivery_areas for select to anon, authenticated
using (
  exists (
    select 1 from public.businesses b
    join public.business_store_settings s on s.business_id = b.id
    where b.id = business_store_delivery_areas.business_id
      and b.status = 'published' and s.cod_enabled = true
  )
);
create policy business_store_delivery_areas_owner_read
on public.business_store_delivery_areas for select to authenticated
using (
  exists (
    select 1 from public.businesses b
    join public.profiles p on p.id = b.owner_id
    where b.id = business_store_delivery_areas.business_id
      and b.owner_id = (select auth.uid())
      and p.role = 'owner' and p.is_active = true
  )
  or private.is_super_admin()
);

create or replace function private.owner_save_business_store_settings(
  p_business_id uuid,
  p_methods jsonb,
  p_cod_enabled boolean,
  p_cod_delivery_fee_pkr numeric,
  p_cod_minimum_order_pkr numeric,
  p_delivery_area_ids uuid[] default '{}'::uuid[]
) returns jsonb
language plpgsql security definer set search_path=''
as $function$
declare
  v_owner_id uuid := auth.uid();
  v_city_id uuid;
  v_method jsonb;
  v_method_key text;
  v_enabled boolean;
  v_account_title text;
  v_bank_name text;
  v_account_number text;
  v_iban text;
  v_mobile text;
  v_digits text;
  v_count integer;
  v_distinct_count integer;
  v_enabled_methods jsonb;
begin
  if v_owner_id is null then
    raise exception 'Authentication required' using errcode='42501';
  end if;
  if not exists (
    select 1 from public.profiles p
    where p.id = v_owner_id and p.role = 'owner' and p.is_active = true
  ) then
    raise exception 'An active Owner account is required' using errcode='42501';
  end if;

  select b.city_id into v_city_id
  from public.businesses b
  where b.id = p_business_id and b.owner_id = v_owner_id
  for update;
  if not found then
    raise exception 'You do not own this business' using errcode='42501';
  end if;

  if p_methods is null or jsonb_typeof(p_methods) <> 'array' then
    raise exception 'Payment methods must be supplied as a list' using errcode='22023';
  end if;
  select count(*), count(distinct item.value->>'method')
    into v_count, v_distinct_count
  from jsonb_array_elements(p_methods) as item(value);
  if v_count <> 3 or v_distinct_count <> 3 or exists (
    select 1 from jsonb_array_elements(p_methods) as item(value)
    where coalesce(item.value->>'method','') not in ('bank_transfer','jazzcash','easypaisa')
       or jsonb_typeof(item.value->'enabled') <> 'boolean'
  ) then
    raise exception 'Exactly one valid entry for each supported payment method is required' using errcode='22023';
  end if;

  if p_cod_enabled is null
     or p_cod_delivery_fee_pkr is null or p_cod_delivery_fee_pkr < 0 or p_cod_delivery_fee_pkr > 9999999.99
     or p_cod_minimum_order_pkr is null or p_cod_minimum_order_pkr < 0 or p_cod_minimum_order_pkr > 9999999.99 then
    raise exception 'COD settings contain an invalid amount or status' using errcode='22023';
  end if;

  if cardinality(coalesce(p_delivery_area_ids, '{}'::uuid[])) > 50 then
    raise exception 'No more than 50 delivery areas may be selected' using errcode='22023';
  end if;
  if cardinality(coalesce(p_delivery_area_ids, '{}'::uuid[])) <>
     (select count(distinct item.area_id) from unnest(coalesce(p_delivery_area_ids, '{}'::uuid[])) as item(area_id)) then
    raise exception 'Duplicate delivery areas are not allowed' using errcode='22023';
  end if;
  if p_cod_enabled and cardinality(coalesce(p_delivery_area_ids, '{}'::uuid[])) = 0 then
    raise exception 'Select at least one delivery area before enabling COD' using errcode='22023';
  end if;
  if exists (
    select 1 from unnest(coalesce(p_delivery_area_ids, '{}'::uuid[])) as item(area_id)
    where not exists (
      select 1 from public.areas a
      where a.id = item.area_id and a.city_id = v_city_id and a.is_active = true
    )
  ) then
    raise exception 'One or more delivery areas are inactive or outside this business city' using errcode='22023';
  end if;

  insert into public.business_store_settings(
    business_id,cod_enabled,cod_delivery_fee_pkr,cod_minimum_order_pkr,updated_at
  ) values (
    p_business_id,p_cod_enabled,p_cod_delivery_fee_pkr,p_cod_minimum_order_pkr,clock_timestamp()
  )
  on conflict (business_id) do update set
    cod_enabled=excluded.cod_enabled,
    cod_delivery_fee_pkr=excluded.cod_delivery_fee_pkr,
    cod_minimum_order_pkr=excluded.cod_minimum_order_pkr,
    updated_at=clock_timestamp();

  for v_method in select item.value from jsonb_array_elements(p_methods) as item(value)
  loop
    v_method_key := v_method->>'method';
    v_enabled := (v_method->>'enabled')::boolean;
    v_account_title := nullif(btrim(v_method->>'account_title'),'');
    v_bank_name := nullif(btrim(v_method->>'bank_name'),'');
    v_account_number := nullif(btrim(v_method->>'account_number'),'');
    v_iban := upper(regexp_replace(coalesce(v_method->>'iban',''), '\s', '', 'g'));
    if v_iban = '' then v_iban := null; end if;
    v_mobile := nullif(btrim(v_method->>'mobile_number'),'');

    if (v_account_title is not null and char_length(v_account_title)>120)
       or (v_bank_name is not null and char_length(v_bank_name)>120)
       or (v_account_number is not null and (char_length(v_account_number)<5 or char_length(v_account_number)>64))
       or (v_iban is not null and char_length(v_iban)>34)
       or (v_mobile is not null and char_length(v_mobile)>30) then
      raise exception 'Payment account details exceed the allowed field lengths' using errcode='22023';
    end if;

    if v_enabled then
      if v_account_title is null then
        raise exception 'Account holder/title is required for every enabled payment method' using errcode='22023';
      end if;
      if v_method_key='bank_transfer' then
        if v_bank_name is null or v_account_number is null then
          raise exception 'Bank name and account number are required for enabled bank transfer' using errcode='22023';
        end if;
        if v_account_number !~ '^[A-Za-z0-9 -]{5,64}$' then
          raise exception 'Bank account number contains unsupported characters' using errcode='22023';
        end if;
        if v_iban is not null and v_iban !~ '^[A-Z]{2}[0-9A-Z]{13,32}$' then
          raise exception 'IBAN format is invalid' using errcode='22023';
        end if;
        v_mobile := null;
      else
        if v_mobile is null then
          raise exception 'A JazzCash/Easypaisa mobile number is required' using errcode='22023';
        end if;
        v_digits := regexp_replace(v_mobile, '[^0-9]', '', 'g');
        if v_digits ~ '^03[0-9]{9}$' then
          v_mobile := '+92' || substr(v_digits,2);
        elsif v_digits ~ '^923[0-9]{9}$' then
          v_mobile := '+' || v_digits;
        elsif v_digits ~ '^3[0-9]{9}$' then
          v_mobile := '+92' || v_digits;
        else
          raise exception 'Enter a valid Pakistani JazzCash/Easypaisa mobile number' using errcode='22023';
        end if;
        v_bank_name := null;
        v_account_number := null;
        v_iban := null;
      end if;
    end if;

    insert into public.business_store_payment_methods(
      business_id,method,is_enabled,account_title,bank_name,account_number,iban,mobile_number,updated_at
    ) values (
      p_business_id,v_method_key,v_enabled,v_account_title,v_bank_name,v_account_number,v_iban,v_mobile,clock_timestamp()
    )
    on conflict (business_id,method) do update set
      is_enabled=excluded.is_enabled,
      account_title=excluded.account_title,
      bank_name=excluded.bank_name,
      account_number=excluded.account_number,
      iban=excluded.iban,
      mobile_number=excluded.mobile_number,
      updated_at=clock_timestamp();
  end loop;

  delete from public.business_store_delivery_areas where business_id=p_business_id;
  insert into public.business_store_delivery_areas(business_id,area_id)
  select p_business_id,item.area_id
  from unnest(coalesce(p_delivery_area_ids, '{}'::uuid[])) as item(area_id);

  select coalesce(jsonb_agg(m.method order by m.method),'[]'::jsonb)
  into v_enabled_methods
  from public.business_store_payment_methods m
  where m.business_id=p_business_id and m.is_enabled=true;

  insert into public.audit_logs(actor_id,action,entity,entity_id,details)
  values (
    v_owner_id,'owner.store_settings_updated','businesses',p_business_id::text,
    jsonb_build_object(
      'enabled_payment_methods',v_enabled_methods,
      'cod_enabled',p_cod_enabled,
      'cod_delivery_fee_pkr',p_cod_delivery_fee_pkr,
      'cod_minimum_order_pkr',p_cod_minimum_order_pkr,
      'delivery_area_count',cardinality(coalesce(p_delivery_area_ids, '{}'::uuid[]))
    )
  );

  return jsonb_build_object(
    'business_id',p_business_id,
    'cod_enabled',p_cod_enabled,
    'enabled_payment_methods',v_enabled_methods,
    'updated_at',clock_timestamp()
  );
end
$function$;

revoke all on function private.owner_save_business_store_settings(uuid,jsonb,boolean,numeric,numeric,uuid[]) from public,anon;
grant execute on function private.owner_save_business_store_settings(uuid,jsonb,boolean,numeric,numeric,uuid[]) to authenticated;

create or replace function public.owner_save_business_store_settings(
  p_business_id uuid,
  p_methods jsonb,
  p_cod_enabled boolean,
  p_cod_delivery_fee_pkr numeric,
  p_cod_minimum_order_pkr numeric,
  p_delivery_area_ids uuid[] default '{}'::uuid[]
) returns jsonb
language sql security invoker set search_path=''
as $function$
  select private.owner_save_business_store_settings(
    p_business_id,p_methods,p_cod_enabled,p_cod_delivery_fee_pkr,p_cod_minimum_order_pkr,p_delivery_area_ids
  )
$function$;

revoke all on function public.owner_save_business_store_settings(uuid,jsonb,boolean,numeric,numeric,uuid[]) from public,anon;
grant execute on function public.owner_save_business_store_settings(uuid,jsonb,boolean,numeric,numeric,uuid[]) to authenticated;

commit;
