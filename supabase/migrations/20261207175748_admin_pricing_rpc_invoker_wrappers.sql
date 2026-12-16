-- Keep pricing RPCs callable by signed-in Super Admins without exposing SECURITY DEFINER
-- functions in the public PostgREST schema. Private helpers retain explicit role checks.

create function private.admin_update_premium_plan_prices(p_monthly_price_pkr numeric,p_yearly_price_pkr numeric,p_change_reason text default null)
returns jsonb language plpgsql security definer set search_path=''
as $$
declare m numeric(12,2):=round(p_monthly_price_pkr,2); y numeric(12,2):=round(p_yearly_price_pkr,2);
 reason text:=coalesce(nullif(btrim(p_change_reason),''),'Admin-configured Premium price change'); vid uuid;
begin
 if not private.is_super_admin() then raise exception 'Only Super Admin can change Premium prices'; end if;
 if p_monthly_price_pkr is null or p_yearly_price_pkr is null or m<=0 or y<=0 or m>10000000 or y>10000000 then
  raise exception 'Enter valid positive Premium monthly and yearly prices'; end if;
 if char_length(reason)>500 then raise exception 'Price change reason is too long'; end if;
 perform 1 from public.plans where code='premium' and is_active for update;
 if not found then raise exception 'Premium plan catalogue entry is unavailable'; end if;
 if exists(select 1 from public.plans where code='premium' and monthly_price_pkr=m and yearly_price_pkr=y) then
  select id into vid from private.premium_plan_price_history order by effective_at desc,created_at desc limit 1;
  return jsonb_build_object('changed',false,'price_version_id',vid,'monthly_price_pkr',m,'yearly_price_pkr',y);
 end if;
 insert into private.premium_plan_price_history(monthly_price_pkr,yearly_price_pkr,created_by,change_reason)
 values(m,y,auth.uid(),reason) returning id into vid;
 update public.plans set monthly_price_pkr=m,yearly_price_pkr=y,updated_at=now() where code='premium';
 insert into public.audit_logs(actor_id,action,entity,entity_id,details)
 values(auth.uid(),'subscription.premium_price_changed','plans','premium',
 jsonb_build_object('price_version_id',vid,'monthly_price_pkr',m,'yearly_price_pkr',y,'change_reason',reason));
 return jsonb_build_object('changed',true,'price_version_id',vid,'monthly_price_pkr',m,'yearly_price_pkr',y);
end $$;
revoke all on function private.admin_update_premium_plan_prices(numeric,numeric,text) from public,anon;
grant usage on schema private to authenticated;
grant execute on function private.admin_update_premium_plan_prices(numeric,numeric,text) to authenticated;

create function private.admin_get_premium_plan_price_history()
returns jsonb language plpgsql security definer set search_path=''
as $$
declare cur jsonb; hist jsonb;
begin
 if not private.is_super_admin() then raise exception 'Only Super Admin can view Premium price history'; end if;
 select jsonb_build_object('monthly_price_pkr',p.monthly_price_pkr,'yearly_price_pkr',p.yearly_price_pkr,
 'price_version_id',h.id,'effective_at',h.effective_at) into cur
 from public.plans p left join lateral
 (select id,effective_at from private.premium_plan_price_history order by effective_at desc,created_at desc limit 1) h on true
 where p.code='premium';
 select coalesce(jsonb_agg(jsonb_build_object('id',x.id,'monthly_price_pkr',x.monthly_price_pkr,
 'yearly_price_pkr',x.yearly_price_pkr,'effective_at',x.effective_at,'created_at',x.created_at,
 'change_reason',x.change_reason) order by x.effective_at desc,x.created_at desc),'[]'::jsonb)
 into hist from (select * from private.premium_plan_price_history order by effective_at desc,created_at desc limit 50) x;
 return jsonb_build_object('current',cur,'history',hist);
end $$;
revoke all on function private.admin_get_premium_plan_price_history() from public,anon;
grant execute on function private.admin_get_premium_plan_price_history() to authenticated;

create or replace function public.admin_update_premium_plan_prices(p_monthly_price_pkr numeric,p_yearly_price_pkr numeric,p_change_reason text default null)
returns jsonb language sql security invoker set search_path=''
as $$ select private.admin_update_premium_plan_prices(p_monthly_price_pkr,p_yearly_price_pkr,p_change_reason); $$;
revoke all on function public.admin_update_premium_plan_prices(numeric,numeric,text) from public,anon;
grant execute on function public.admin_update_premium_plan_prices(numeric,numeric,text) to authenticated;

create or replace function public.admin_get_premium_plan_price_history()
returns jsonb language sql security invoker set search_path=''
as $$ select private.admin_get_premium_plan_price_history(); $$;
revoke all on function public.admin_get_premium_plan_price_history() from public,anon;
grant execute on function public.admin_get_premium_plan_price_history() to authenticated;
