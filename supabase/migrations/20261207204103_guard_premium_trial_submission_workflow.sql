-- Ensure trial submissions are created/reviewed only through their dedicated RPCs.
begin;
create or replace function private.guard_premium_trial_submission_changes()
returns trigger language plpgsql set search_path='' as $function$
begin
 if tg_op='INSERT' then
  if new.type='premium_trial_request' and current_setting('app.premium_trial_submit',true) is distinct from 'true'
  then raise exception 'Premium trial requests must use the Owner trial request workflow';end if;
  return new;
 end if;
 if old.type='premium_trial_request' or new.type='premium_trial_request' then
  if current_setting('app.premium_trial_review',true) is distinct from 'true'
  then raise exception 'Premium trial requests must use the dedicated Admin review workflow';end if;
 end if;
 return new;
end;$function$;
revoke all on function private.guard_premium_trial_submission_changes() from public,anon,authenticated;
drop trigger if exists guard_premium_trial_submission_changes on public.submissions;
create trigger guard_premium_trial_submission_changes before insert or update on public.submissions
for each row execute function private.guard_premium_trial_submission_changes();
do $upgrade$ declare d text;n text;begin
 d:=pg_get_functiondef('public.submit_premium_trial_request(uuid,text)'::regprocedure);
 n:=replace(d,'  insert into public.submissions(type,business_id,payload,submitted_by,status)',
 '  perform set_config(''app.premium_trial_submit'',''true'',true);'||E'\n'||'  insert into public.submissions(type,business_id,payload,submitted_by,status)');
 if n=d then raise exception 'Could not add dedicated trial submission context';end if;execute n;
 d:=pg_get_functiondef('public.review_premium_trial_request(uuid,text,text)'::regprocedure);
 n:=replace(d,'    update public.submissions'||E'\n'||'    set status=''done''',
 '    perform set_config(''app.premium_trial_review'',''true'',true);'||E'\n'||'    update public.submissions'||E'\n'||'    set status=''done''');
 n:=replace(n,'    update public.submissions'||E'\n'||'    set status=''rejected''',
 '    perform set_config(''app.premium_trial_review'',''true'',true);'||E'\n'||'    update public.submissions'||E'\n'||'    set status=''rejected''');
 if n=d or position('app.premium_trial_review' in n)=0 then raise exception 'Could not add dedicated trial review context';end if;execute n;
end;$upgrade$;
commit;