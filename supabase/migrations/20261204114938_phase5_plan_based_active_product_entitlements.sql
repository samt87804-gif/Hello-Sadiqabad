-- Phase 5 first slice: plan-based active product entitlements.
update public.plans
set limits = jsonb_set(
  coalesce(limits, '{}'::jsonb),
  '{products}',
  to_jsonb(case code when 'basic' then 10 when 'premium' then 80 else 0 end),
  true
),
updated_at = now()
where code in ('free', 'basic', 'premium');

create or replace function public.enforce_business_product_limit()
returns trigger
language plpgsql
set search_path = ''
as $function$
declare
  v_max_products integer := 0;
  v_active_products integer := 0;
begin
  perform 1
  from public.businesses b
  where b.id = new.business_id
  for update;

  if not found then
    raise exception 'Business listing not found' using errcode = '23503';
  end if;

  if not new.is_active then
    return new;
  end if;

  if tg_op = 'UPDATE'
     and old.business_id = new.business_id
     and old.is_active
     and new.is_active then
    return new;
  end if;

  select coalesce(nullif(p.limits->>'products', '')::integer, 0)
  into v_max_products
  from public.plans p
  where p.code = private.effective_plan(new.business_id);

  v_max_products := coalesce(v_max_products, 0);

  select count(*)::integer
  into v_active_products
  from public.business_products p
  where p.business_id = new.business_id
    and p.is_active
    and p.id is distinct from new.id;

  if v_active_products >= v_max_products then
    raise exception 'Your current plan allows up to % active products. Upgrade your plan or hide an existing product.', v_max_products
      using errcode = '23514';
  end if;

  return new;
end
$function$;

drop trigger if exists enforce_business_product_limit on public.business_products;
create trigger enforce_business_product_limit
before insert or update of business_id, is_active
on public.business_products
for each row execute function public.enforce_business_product_limit();

-- Public product cards are available only while the published business has a
-- plan with a positive product entitlement. Owner/Admin read policies remain intact.
drop policy if exists business_products_public_read on public.business_products;
create policy business_products_public_read
on public.business_products
for select
to anon, authenticated
using (
  is_active
  and exists (
    select 1
    from public.businesses b
    join public.plans p
      on p.code = case
        when b.plan_expires_at is not null and b.plan_expires_at < now() then 'free'
        else b.plan_code
      end
    where b.id = business_products.business_id
      and b.status = 'published'
      and coalesce(nullif(p.limits->>'products', '')::integer, 0) > 0
  )
);
