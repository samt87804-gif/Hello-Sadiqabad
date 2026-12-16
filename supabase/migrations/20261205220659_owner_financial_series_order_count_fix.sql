-- PKT financial series: orders by creation date, collected sales by paid_at, expenses by expense_date.
begin;
CREATE OR REPLACE FUNCTION private.owner_dashboard_business_summary(p_business_id uuid, p_days integer DEFAULT 30)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
 v_today date:=(now() at time zone 'Asia/Karachi')::date;
 v_days integer:=greatest(1,least(coalesce(p_days,30),90));
 v_start date; v_result jsonb;
begin
 if auth.uid() is null or p_business_id is null or p_days is null or p_days not in (1,7,30,90) then
  raise exception 'Invalid dashboard report request' using errcode='22023';
 end if;
 if not exists(select 1 from public.profiles p where p.id=auth.uid() and p.role='owner' and p.is_active=true)
  or not exists(select 1 from public.businesses b where b.id=p_business_id and b.owner_id=auth.uid()) then
  raise exception 'Business access denied' using errcode='42501';
 end if;
 v_start:=v_today-(v_days-1);
 select jsonb_build_object(
  'period_days',v_days,'start_date',v_start,'end_date',v_today,
  'sales_amount',coalesce((select sum(o.total_pkr) from private.store_orders o where o.business_id=p_business_id and o.deleted_at is null and o.paid_at is not null and o.payment_status in ('verified','cash_received') and (o.paid_at at time zone 'Asia/Karachi')::date between v_start and v_today),0),
  'orders_count',(select count(*) from private.store_orders o where o.business_id=p_business_id and o.deleted_at is null and (o.created_at at time zone 'Asia/Karachi')::date between v_start and v_today),
  'expenses_amount',coalesce((select sum(e.amount_pkr) from private.business_expenses e where e.business_id=p_business_id and e.deleted_at is null and e.expense_date between v_start and v_today),0),
  'today_sales_amount',coalesce((select sum(o.total_pkr) from private.store_orders o where o.business_id=p_business_id and o.deleted_at is null and o.paid_at is not null and o.payment_status in ('verified','cash_received') and (o.paid_at at time zone 'Asia/Karachi')::date=v_today),0),
  'today_orders_count',(select count(*) from private.store_orders o where o.business_id=p_business_id and o.deleted_at is null and (o.created_at at time zone 'Asia/Karachi')::date=v_today),
  'today_expenses_amount',coalesce((select sum(e.amount_pkr) from private.business_expenses e where e.business_id=p_business_id and e.deleted_at is null and e.expense_date=v_today),0),
  'cash_due_amount',coalesce((select sum(o.total_pkr) from private.store_orders o where o.business_id=p_business_id and o.deleted_at is null and o.payment_status='cash_due'),0),
  'active_customers_count',(select count(*) from private.business_customers c where c.business_id=p_business_id and c.archived_at is null),
  'series',coalesce((
   select jsonb_agg(jsonb_build_object('date',d.day,'sales_amount',coalesce(s.sales_amount,0),
    'orders_count',coalesce(o.orders_count,0),'expenses_amount',coalesce(x.expenses_amount,0)) order by d.day)
   from generate_series(v_start,v_today,interval '1 day') d(day)
   left join lateral (
    select sum(so.total_pkr) sales_amount from private.store_orders so
    where so.business_id=p_business_id and so.deleted_at is null and so.paid_at is not null
     and so.payment_status in ('verified','cash_received') and (so.paid_at at time zone 'Asia/Karachi')::date=d.day::date
   ) s on true
   left join lateral (
    select count(*) orders_count from private.store_orders oo
    where oo.business_id=p_business_id and oo.deleted_at is null and (oo.created_at at time zone 'Asia/Karachi')::date=d.day::date
   ) o on true
   left join lateral (
    select sum(e.amount_pkr) expenses_amount from private.business_expenses e
    where e.business_id=p_business_id and e.deleted_at is null and e.expense_date=d.day::date
   ) x on true
  ),'[]'::jsonb)
 ) into v_result;
 return v_result;
end
$function$;

CREATE OR REPLACE FUNCTION public.owner_dashboard_business_summary(p_business_id uuid, p_days integer DEFAULT 30)
 RETURNS jsonb
 LANGUAGE sql
 STABLE
 SET search_path TO ''
AS $function$ select private.owner_dashboard_business_summary(p_business_id,p_days); $function$;
revoke all on function private.owner_dashboard_business_summary(uuid,integer) from public,anon,authenticated;
grant execute on function private.owner_dashboard_business_summary(uuid,integer) to authenticated;
revoke all on function public.owner_dashboard_business_summary(uuid,integer) from public,anon;
grant execute on function public.owner_dashboard_business_summary(uuid,integer) to authenticated;
commit;