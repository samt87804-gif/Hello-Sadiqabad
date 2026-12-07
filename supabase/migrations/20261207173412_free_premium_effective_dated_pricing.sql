-- Free/Premium effective-dated Premium pricing and legacy Basic cutover.
-- Keeps historical Basic rows and completed submissions; only new paths are disabled.

create table private.premium_plan_price_history (
 id uuid primary key default gen_random_uuid(),
 monthly_price_pkr numeric(12,2) not null check(monthly_price_pkr>0),
 yearly_price_pkr numeric(12,2) not null check(yearly_price_pkr>0),
 effective_at timestamptz not null default clock_timestamp(),
 created_at timestamptz not null default now(),
 created_by uuid,
 change_reason text
);
alter table private.premium_plan_price_history enable row level security;
revoke all on private.premium_plan_price_history from public,anon,authenticated,service_role;
create function private.reject_premium_price_history_mutation()
returns trigger language plpgsql set search_path=''
as $$ begin raise exception 'Premium price history is append-only'; end $$;
revoke all on function private.reject_premium_price_history_mutation() from public,anon,authenticated,service_role;
create trigger premium_price_history_immutable before update or delete on private.premium_plan_price_history
for each row execute function private.reject_premium_price_history_mutation();

insert into private.premium_plan_price_history(monthly_price_pkr,yearly_price_pkr,created_by,change_reason)
values(749,7190,auth.uid(),'Owner-approved Free/Premium initial price version');
update public.plans set monthly_price_pkr=0,yearly_price_pkr=0,is_active=true,updated_at=now() where code='free';
update public.plans set monthly_price_pkr=749,yearly_price_pkr=7190,is_active=true,updated_at=now() where code='premium';
update public.plans set is_active=false,updated_at=now() where code='basic';
alter table private.plan_assignments add column price_version_id uuid
references private.premium_plan_price_history(id) on delete restrict;

create function public.admin_update_premium_plan_prices(p_monthly_price_pkr numeric,p_yearly_price_pkr numeric,p_change_reason text default null)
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
revoke all on function public.admin_update_premium_plan_prices(numeric,numeric,text) from public,anon;
grant execute on function public.admin_update_premium_plan_prices(numeric,numeric,text) to authenticated;

create function public.admin_get_premium_plan_price_history()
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
revoke all on function public.admin_get_premium_plan_price_history() from public,anon;
grant execute on function public.admin_get_premium_plan_price_history() to authenticated;

do $migration$
declare d text; n text;
begin
 d:=pg_get_functiondef('public.admin_assign_business_plan(uuid,text,numeric,numeric,text,text,text)'::regprocedure);
 n:=replace(d,'p_plan_code not in (''free'',''basic'',''premium'')','p_plan_code not in (''free'',''premium'')');
 n:=replace(n,'v_standard:=case p_plan_code when ''basic'' then 500 when ''premium'' then 1200 else 0 end;',
 'select monthly_price_pkr into v_standard from public.plans where code=p_plan_code and is_active; if not found then raise exception ''Selected plan unavailable''; end if; if p_plan_code=''premium'' then select id into v_price_version_id from private.premium_plan_price_history order by effective_at desc,created_at desc limit 1; if v_price_version_id is null then raise exception ''Premium price version unavailable''; end if; end if;');
 n:=replace(n,'v_reference text;','v_reference text; v_price_version_id uuid;');
 n:=replace(n,'assigned_by,internal_note)','assigned_by,internal_note,billing_cycle,price_version_id)');
 n:=replace(n,'auth.uid(),nullif(btrim(p_admin_note),'''')) returning id into v_assignment_id;',
 'auth.uid(),nullif(btrim(p_admin_note),''''),''monthly'',v_price_version_id) returning id into v_assignment_id;');
 if n=d or position('v_price_version_id' in n)=0 then raise exception 'Admin assignment function could not be upgraded'; end if;
 execute n;

 d:=pg_get_functiondef('public.submit_plan_upgrade_request(uuid,text,text,text,boolean,text,text)'::regprocedure);
 n:=replace(d,'p_requested_plan is null or p_requested_plan not in (''basic'',''premium'')','p_requested_plan is distinct from ''premium''');
 n:=replace(n,'Choose Basic or Premium','Only Premium upgrade requests are available');
 n:=replace(n,'v_submission_id uuid;','v_submission_id uuid; v_price_version_id uuid;');
 n:=regexp_replace(n,'v_total:=case.*?v_payment:=case when v_cycle=''yearly'' then round\(v_total\*0\.40,2\) else v_total end;',
 'select id,case when v_cycle=''yearly'' then yearly_price_pkr else monthly_price_pkr end into v_price_version_id,v_total from private.premium_plan_price_history order by effective_at desc,created_at desc limit 1; if v_price_version_id is null then raise exception ''Premium price version unavailable''; end if; v_payment:=case when v_cycle=''yearly'' then round(v_total*0.40,2) else v_total end;','s');
 n:=replace(n,'''payment_amount_pkr'',v_payment,','''payment_amount_pkr'',v_payment,''price_version_id'',v_price_version_id,');
 if n=d or position('v_price_version_id' in n)=0 or position('v_total:=case' in n)>0 then raise exception 'Owner request function could not be upgraded'; end if;
 execute n;

 d:=pg_get_functiondef('public.review_plan_upgrade_request(uuid,text,text)'::regprocedure);
 n:=replace(d,'v_expiry timestamptz;','v_expiry timestamptz; v_price_version_id uuid; v_version_monthly numeric(12,2); v_version_yearly numeric(12,2);');
 n:=replace(n,'v_target_plan is null or v_target_plan not in (''basic'',''premium'')','v_target_plan is distinct from ''premium''');
 n:=replace(n,'Plan or billing cycle is invalid','Only valid Premium requests can be reviewed');
 n:=regexp_replace(n,'v_total:=case.*?v_payment:=case when v_cycle=''yearly'' then round\(v_total\*0\.40,2\) else v_total end;',
 'v_price_version_id:=nullif(v_payload->>''price_version_id'','''')::uuid; v_total:=nullif(v_payload->>''total_price_pkr'','''')::numeric; v_payment:=nullif(v_payload->>''payment_amount_pkr'','''')::numeric; if v_price_version_id is not null then select monthly_price_pkr,yearly_price_pkr into v_version_monthly,v_version_yearly from private.premium_plan_price_history where id=v_price_version_id; if not found then raise exception ''Quoted price version unavailable''; end if; if v_total is distinct from (case when v_cycle=''yearly'' then v_version_yearly else v_version_monthly end) then raise exception ''Saved quote does not match price version''; end if; else if v_total is null or v_total not in (1200,9999) then raise exception ''Legacy Premium quote invalid''; end if; end if; if v_payment is null then v_payment:=case when v_cycle=''yearly'' then round(v_total*0.40,2) else v_total end; end if;','s');
 if n=d or position('v_price_version_id' in n)=0 or position('v_total:=case' in n)>0 then raise exception 'Admin review function could not be upgraded'; end if;
 execute n;

 d:=pg_get_functiondef('private.record_verified_plan_upgrade_finance()'::regprocedure);
 n:=replace(d,'v_verified_at timestamptz;','v_verified_at timestamptz; v_price_version_id uuid; v_version_monthly numeric(12,2); v_version_yearly numeric(12,2);');
 n:=regexp_replace(n,'if v_plan not in.*?end if;',
 'v_price_version_id:=nullif(new.payload->>''price_version_id'','''')::uuid; if v_price_version_id is not null then select monthly_price_pkr,yearly_price_pkr into v_version_monthly,v_version_yearly from private.premium_plan_price_history where id=v_price_version_id; if not found then raise exception ''Premium price version unavailable''; end if; else v_version_monthly:=1200; v_version_yearly:=9999; end if; if v_plan is distinct from ''premium'' or v_cycle not in (''monthly'',''yearly'') or v_total is distinct from (case when v_cycle=''yearly'' then v_version_yearly else v_version_monthly end) or v_payment is distinct from (case when v_cycle=''yearly'' then round(v_total*0.40,2) else v_total end) or v_expiry is null or v_method not in (''jazzcash'',''easypaisa'',''ubl'') or v_reference is null then raise exception ''Verified Owner Premium payment is missing valid financial details''; end if;','s');
 n:=replace(n,'assigned_by,assigned_at,internal_note,billing_cycle','assigned_by,assigned_at,internal_note,billing_cycle,price_version_id');
 n:=replace(n,'v_cycle'||E'\n  )','v_cycle,v_price_version_id'||E'\n  )');
 if n=d or position('v_price_version_id' in n)=0 or position('if v_plan not in' in n)>0 then raise exception 'Finance trigger function could not be upgraded'; end if;
 execute n;
end
$migration$;
