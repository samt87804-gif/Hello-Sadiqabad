create or replace function private.owner_global_search(p_business_id uuid, p_query text)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $function$
declare
  v_owner uuid := auth.uid();
  v_query text := nullif(btrim(coalesce(p_query, '')), '');
  v_plan_code text;
  v_product_limit integer := 0;
  v_result jsonb;
begin
  if v_owner is null then
    raise exception 'Active Owner account required' using errcode = '42501';
  end if;
  if p_business_id is null or v_query is null
     or char_length(v_query) < 2 or char_length(v_query) > 80 then
    raise exception 'Invalid global search request' using errcode = '22023';
  end if;
  if not exists (
    select 1 from public.profiles p
    where p.id = v_owner and p.role = 'owner' and p.is_active = true
  ) then
    raise exception 'Active Owner account required' using errcode = '42501';
  end if;
  select case
    when b.plan_expires_at is not null and b.plan_expires_at <= now() then 'free'
    else coalesce(b.plan_code, 'free')
  end
  into v_plan_code
  from public.businesses b
  where b.id = p_business_id and b.owner_id = v_owner;
  if not found then
    raise exception 'Business access denied' using errcode = '42501';
  end if;
  if v_plan_code not in ('basic', 'premium') then
    return '[]'::jsonb;
  end if;
  select coalesce(nullif(pl.limits ->> 'products', '')::integer, 0)
    into v_product_limit
  from public.plans pl
  where pl.code = v_plan_code;
  v_product_limit := coalesce(v_product_limit, 0);

  with
  order_matches as (
    select 'order'::text as entity_type, o.id,
      o.order_number as title, 'Order'::text as subtitle,
      o.created_at, 1 as entity_order,
      case when left(lower(o.order_number), char_length(v_query)) = lower(v_query) then 0 else 1 end as relevance
    from private.store_orders o
    where o.business_id = p_business_id and o.deleted_at is null
      and (position(lower(v_query) in lower(o.order_number)) > 0
        or position(lower(v_query) in lower(o.customer_name)) > 0)
    order by relevance, o.created_at desc, o.id
    limit 5
  ),
  product_matches as (
    select 'product'::text as entity_type, p.id,
      p.name_en as title, 'Product'::text as subtitle,
      p.created_at, 2 as entity_order,
      case when left(lower(p.name_en), char_length(v_query)) = lower(v_query) then 0 else 1 end as relevance
    from public.business_products p
    where v_product_limit > 0 and p.business_id = p_business_id and p.deleted_at is null
      and (position(lower(v_query) in lower(p.name_en)) > 0
        or position(lower(v_query) in lower(coalesce(p.name_ur, ''))) > 0)
    order by relevance, p.created_at desc, p.id
    limit 5
  ),
  customer_matches as (
    select 'customer'::text as entity_type, c.id,
      c.full_name as title, 'Customer'::text as subtitle,
      c.created_at, 3 as entity_order,
      case when left(lower(c.full_name), char_length(v_query)) = lower(v_query) then 0 else 1 end as relevance
    from private.business_customers c
    where v_plan_code = 'premium' and c.business_id = p_business_id and c.archived_at is null
      and position(lower(v_query) in lower(c.full_name)) > 0
    order by relevance, c.created_at desc, c.id
    limit 5
  ),
  expense_matches as (
    select 'expense'::text as entity_type, e.id,
      e.description as title,
      initcap(e.category) || ' · ' || to_char(e.expense_date, 'DD Mon YYYY') as subtitle,
      e.created_at, 4 as entity_order,
      case when left(lower(e.description), char_length(v_query)) = lower(v_query) then 0 else 1 end as relevance
    from private.business_expenses e
    where v_plan_code = 'premium' and e.business_id = p_business_id and e.deleted_at is null
      and (position(lower(v_query) in lower(e.description)) > 0
        or position(lower(v_query) in lower(e.category)) > 0)
    order by relevance, e.expense_date desc, e.created_at desc, e.id
    limit 5
  ),
  all_matches as (
    select * from order_matches
    union all select * from product_matches
    union all select * from customer_matches
    union all select * from expense_matches
  )
  select coalesce(
    jsonb_agg(
      jsonb_build_object('id', q.id, 'type', q.entity_type, 'title', q.title, 'subtitle', q.subtitle)
      order by q.relevance, q.entity_order, q.created_at desc, q.id
    ),
    '[]'::jsonb
  )
  into v_result
  from (select * from all_matches order by relevance, entity_order, created_at desc, id limit 20) q;

  return v_result;
end
$function$;

revoke all on function private.owner_global_search(uuid, text) from public, anon, authenticated;
grant execute on function private.owner_global_search(uuid, text) to authenticated;

create or replace function public.owner_global_search(p_business_id uuid, p_query text)
returns jsonb
language sql
stable
set search_path = ''
as $function$
  select private.owner_global_search(p_business_id, p_query);
$function$;

revoke all on function public.owner_global_search(uuid, text) from public, anon, authenticated;
grant execute on function public.owner_global_search(uuid, text) to authenticated;
