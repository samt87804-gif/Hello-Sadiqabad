-- Consolidate all former Basic paid entitlements into Premium.
-- Keep historical Basic catalogue and Finance records, but expose Basic as Free access.

do $migration$
declare d text; n text; r record;
begin
 d:=pg_get_functiondef('private.effective_plan(uuid)'::regprocedure);
 n:=replace(d,'case when b.plan_expires_at is not null and b.plan_expires_at<now() then ''free'' else b.plan_code end',
 'case when b.plan_code=''basic'' or (b.plan_expires_at is not null and b.plan_expires_at<now()) then ''free'' else coalesce(b.plan_code,''free'') end');
 if n=d then raise exception 'effective_plan mapping not updated'; end if; execute n;

 d:=pg_get_functiondef('private.owner_require_business_plan(uuid,text)'::regprocedure);
 n:=replace(d,'p_minimum_plan not in (''basic'',''premium'')','p_minimum_plan is distinct from ''premium''');
 n:=regexp_replace(n,'if p_minimum_plan=''premium''.*?end if;[[:space:]]*if p_minimum_plan=''basic''.*?end if;',
 'if v_plan<>''premium'' then raise exception ''This feature requires an active Premium plan'' using errcode=''42501''; end if;','s');
 if n=d or position('basic' in lower(n))>0 then raise exception 'Premium entitlement helper not fully updated'; end if; execute n;

 for r in
  select p.oid,pg_get_functiondef(p.oid) definition
  from pg_proc p join pg_namespace ns on ns.oid=p.pronamespace
  where p.prokind='f' and ns.nspname in ('public','private')
    and (pg_get_functiondef(p.oid) like '%owner_require_business_plan(%'
      or pg_get_functiondef(p.oid) like '%owner_require_order_plan(%')
 loop
  n:=regexp_replace(r.definition,
    '(owner_require_business_plan|owner_require_order_plan)\(([^,]+),[[:space:]]*''basic''\)',
    E'\\1(\\2,''premium'')','g');
  if n<>r.definition then execute n; end if;
 end loop;

 d:=pg_get_functiondef('private.owner_global_search(uuid,text)'::regprocedure);
 n:=replace(d,'select case'||E'\n    when b.plan_expires_at is not null and b.plan_expires_at <= now() then ''free'''||E'\n    else coalesce(b.plan_code, ''free'')'||E'\n  end'||E'\n  into v_plan_code',
 'select private.effective_plan(b.id)'||E'\n  into v_plan_code');
 n:=replace(n,'if v_plan_code not in (''basic'', ''premium'') then','if v_plan_code <> ''premium'' then');
 if n=d or position('v_plan_code not in' in n)>0 then raise exception 'Owner global search gate not updated'; end if; execute n;

 d:=pg_get_functiondef('private.request_business_image_change(uuid,text,text,text,bigint)'::regprocedure);
 n:=replace(d,'select owner_id,status,plan_code into v_owner_id,v_business_status,v_plan_code',
 'select owner_id,status,private.effective_plan(id) into v_owner_id,v_business_status,v_plan_code');
 if n=d then raise exception 'Business image entitlement mapping not updated'; end if; execute n;

 d:=pg_get_functiondef('private.request_business_offer_poster(uuid,uuid,text,text,bigint)'::regprocedure);
 n:=replace(d,'Offer posters are available only on Basic and Premium plans','Offer posters require an active Premium plan');
 if n=d then raise exception 'Offer poster message not updated'; end if; execute n;

 d:=pg_get_functiondef('public.enforce_business_plan_limits()'::regprocedure);
 n:=replace(d,'plan_code:=case when new.plan_expires_at is not null and new.plan_expires_at<now() then ''free'' else new.plan_code end;',
 'plan_code:=case when new.plan_code=''basic'' or (new.plan_expires_at is not null and new.plan_expires_at<now()) then ''free'' else new.plan_code end;');
 if n=d then raise exception 'Business plan limit fallback not updated'; end if; execute n;

 d:=pg_get_functiondef('public.search_businesses(text,text,text,boolean,boolean,boolean,numeric,boolean,numeric,numeric,text,integer,integer)'::regprocedure);
 n:=replace(d,'case when m.plan_code=''premium'' then 3 when m.plan_code=''basic'' then 2 else 1 end',
 'case when m.plan_code=''premium'' then 3 else 1 end');
 n:=replace(n,'case when m.plan_expires_at is not null and m.plan_expires_at<now() then ''free'' else m.plan_code end',
 'case when m.plan_code=''basic'' or (m.plan_expires_at is not null and m.plan_expires_at<now()) then ''free'' else m.plan_code end');
 if n=d or position('when m.plan_code=''basic'' then 2' in n)>0 then raise exception 'Public business plan ranking/features not updated'; end if; execute n;

 d:=pg_get_functiondef('private.review_business_submission_fields_api(uuid,jsonb,text,boolean)'::regprocedure);
 n:=replace(d,'left join public.plans p on p.code=b.plan_code',
 'left join public.plans p on p.code=private.effective_plan(b.id)');
 if n=d then raise exception 'Business field review plan feature mapping not updated'; end if; execute n;

 d:=pg_get_functiondef('private.approve_submission(uuid,text)'::regprocedure);
 n:=regexp_replace(d,
 'elsif s.type=''plan_upgrade'' and s.business_id is not null then.*?elsif s.type in',
 'elsif s.type=''plan_upgrade'' and s.business_id is not null then'||E'\n      raise exception ''Plan upgrades must use the payment-verification review workflow'';'||E'\n    elsif s.type in','s');
 if n=d then raise exception 'Legacy generic plan approval branch not blocked'; end if; execute n;
end
$migration$;

do $assert$
declare n integer;
begin
 if position('p_minimum_plan is distinct from ''premium''' in pg_get_functiondef('private.owner_require_business_plan(uuid,text)'::regprocedure))=0 then
  raise exception 'Premium-only entitlement helper assertion failed'; end if;
 if position('case when b.plan_code=''basic''' in pg_get_functiondef('private.effective_plan(uuid)'::regprocedure))=0 then
  raise exception 'Basic fallback assertion failed'; end if;
 select count(*) into n from pg_proc p join pg_namespace ns on ns.oid=p.pronamespace
 where p.prokind='f' and ns.nspname in ('public','private')
 and (pg_get_functiondef(p.oid) ~ 'owner_require_business_plan\\([^,]+,[[:space:]]*''basic''\\)'
   or pg_get_functiondef(p.oid) ~ 'owner_require_order_plan\\([^,]+,[[:space:]]*''basic''\\)');
 if n<>0 then raise exception 'Legacy Basic entitlement calls remain: %',n; end if;
 if position('payment-verification review workflow' in pg_get_functiondef('private.approve_submission(uuid,text)'::regprocedure))=0 then
  raise exception 'Generic plan approval guard missing'; end if;
end
$assert$;
