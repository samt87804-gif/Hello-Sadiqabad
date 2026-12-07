-- Keep free trial access out of paid Finance subscription metrics and validate review actions.
begin;
do $upgrade$
declare d text;n text;old text;replacement text;
begin
 d:=pg_get_functiondef('public.admin_finance_dashboard()'::regprocedure);
 old:='from public.businesses where plan_code in(''basic'',''premium'') and plan_expires_at>now()';
 replacement:='from public.businesses b where b.plan_code in(''basic'',''premium'') and b.plan_expires_at>now() and not exists (select 1 from private.business_premium_trials t where t.business_id=b.id and t.status=''active'')';
 if (length(d)-length(replace(d,old,'')))/length(old)<>2 then raise exception 'Expected two paid-plan dashboard metrics to update'; end if;
 n:=replace(d,old,replacement);execute n;
 d:=pg_get_functiondef('public.review_premium_trial_request(uuid,text,text)'::regprocedure);
 n:=replace(d,'if p_submission_id is null or p_action not in (''approve'',''reject'') then',
 'if p_submission_id is null or p_action is null or p_action not in (''approve'',''reject'') then');
 if n=d then raise exception 'Trial review action null validation was not added'; end if;execute n;
end;$upgrade$;
commit;