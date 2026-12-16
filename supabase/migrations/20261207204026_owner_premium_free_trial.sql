-- Owner-requested, Admin-approved one-calendar-month Premium trial.
-- One approved trial per Owner account, attached to exactly one selected business.
begin;
alter table public.submissions drop constraint if exists submissions_type_check;
alter table public.submissions add constraint submissions_type_check check (type = any (array[
 'new_business','correction','claim','phone_suggestion','report','broken_image','plan_upgrade',
 'premium_trial_request','owner_product','owner_service','owner_offer']::text[]));
drop policy if exists submissions_owner_read on public.submissions;
create policy submissions_owner_read on public.submissions for select to authenticated
using (submitted_by=(select auth.uid()) and type=any(array[
 'new_business','claim','plan_upgrade','premium_trial_request','owner_product','owner_service','owner_offer']::text[]));
drop policy if exists submissions_read on public.submissions;
create policy submissions_read on public.submissions for select to authenticated
using (private.is_super_admin() or private.staff_has_permission('moderation.review') or
(submitted_by=(select auth.uid()) and type=any(array['new_business','claim','plan_upgrade','premium_trial_request']::text[])));

create table if not exists private.business_premium_trials (
 owner_id uuid primary key,business_id uuid not null unique,submission_id uuid not null unique,
 starts_at timestamptz not null,expires_at timestamptz not null,
 status text not null default 'active' check(status in ('active','expired','converted')),
 approved_by uuid not null,approved_at timestamptz not null default now(),expired_at timestamptz,converted_at timestamptz,
 constraint business_premium_trials_period_check check(expires_at=starts_at+interval '1 month'),
 constraint business_premium_trials_status_dates_check check((status<>'expired' or expired_at is not null) and (status<>'converted' or converted_at is not null))
);
create index if not exists business_premium_trials_business_status_idx on private.business_premium_trials(business_id,status,expires_at);
alter table private.business_premium_trials enable row level security;
revoke all on table private.business_premium_trials from public,anon,authenticated,service_role;
grant all on table private.business_premium_trials to postgres;

create or replace function private.guard_business_premium_trial_history()
returns trigger language plpgsql set search_path='' as $function$
begin
 if tg_op='DELETE' then raise exception 'Premium trial history cannot be deleted'; end if;
 if new.owner_id is distinct from old.owner_id or new.business_id is distinct from old.business_id
 or new.submission_id is distinct from old.submission_id or new.starts_at is distinct from old.starts_at
 or new.expires_at is distinct from old.expires_at or new.approved_by is distinct from old.approved_by
 or new.approved_at is distinct from old.approved_at then raise exception 'Premium trial history fields are immutable'; end if;
 if old.status<>'active' or new.status not in ('expired','converted') or new.status=old.status
 then raise exception 'Invalid Premium trial status transition'; end if;
 if new.status='expired' then new.expired_at:=coalesce(new.expired_at,now());new.converted_at:=null;
 else new.converted_at:=coalesce(new.converted_at,now());new.expired_at:=null; end if;
 return new;
end;$function$;
drop trigger if exists business_premium_trial_history_guard on private.business_premium_trials;
create trigger business_premium_trial_history_guard before update or delete on private.business_premium_trials
for each row execute function private.guard_business_premium_trial_history();
revoke all on function private.guard_business_premium_trial_history() from public,anon,authenticated;

create or replace function public.submit_premium_trial_request(p_business_id uuid,p_note text default null)
returns jsonb language plpgsql security definer set search_path='' as $function$
declare v_owner uuid:=auth.uid();v_business public.businesses%rowtype;v_submission_id uuid;
begin
 if v_owner is null then raise exception 'Please sign in with your Owner account'; end if;
 if not exists(select 1 from public.profiles p where p.id=v_owner and p.role='owner' and p.is_active=true)
 then raise exception 'An active Owner account is required'; end if;
 if p_business_id is null then raise exception 'Choose a business for the free trial'; end if;
 if p_note is not null and char_length(p_note)>500 then raise exception 'Trial note is too long'; end if;
 select * into v_business from public.businesses b where b.id=p_business_id and b.owner_id=v_owner for update;
 if not found then raise exception 'This business is not linked to your Owner account'; end if;
 if v_business.status<>'published' then raise exception 'Only a published business can request a Premium free trial'; end if;
 if private.effective_plan(v_business.id)<>'free' then raise exception 'This business already has an active Premium plan'; end if;
 if exists(select 1 from private.business_premium_trials t where t.owner_id=v_owner)
 then raise exception 'Your one-time Premium free trial has already been used'; end if;
 if exists(select 1 from public.submissions s where s.submitted_by=v_owner and s.type='premium_trial_request' and s.status in ('new','in_review'))
 then raise exception 'A Premium free trial request is already waiting for Admin review'; end if;
 if not public.check_rate_limit('premium-trial:owner:'||v_owner::text,2,86400)
 then raise exception 'Too many free-trial requests. Please try again tomorrow'; end if;
 insert into public.submissions(type,business_id,payload,submitted_by,status)
 values('premium_trial_request',v_business.id,jsonb_build_object('request_kind','premium_trial','owner_note',nullif(btrim(p_note),'')),v_owner,'new')
 returning id into v_submission_id;
 insert into public.audit_logs(actor_id,action,entity,entity_id,details)
 values(v_owner,'premium_trial.requested','businesses',v_business.id::text,jsonb_build_object('submission_id',v_submission_id,'business_id',v_business.id));
 return jsonb_build_object('submission_id',v_submission_id,'status','new','business_id',v_business.id);
end;$function$;
revoke all on function public.submit_premium_trial_request(uuid,text) from public,anon;
grant execute on function public.submit_premium_trial_request(uuid,text) to authenticated;

create or replace function public.review_premium_trial_request(p_submission_id uuid,p_action text,p_admin_note text default null)
returns jsonb language plpgsql security definer set search_path='' as $function$
declare v_submission public.submissions%rowtype;v_business public.businesses%rowtype;
 v_owner uuid;v_starts_at timestamptz;v_expires_at timestamptz;v_payload jsonb;
begin
 if not private.staff_has_permission('moderation.review') then raise exception 'Permission denied'; end if;
 if p_submission_id is null or p_action not in ('approve','reject') then raise exception 'Choose approve or reject'; end if;
 if p_admin_note is not null and char_length(p_admin_note)>1000 then raise exception 'Admin note is too long'; end if;
 select * into v_submission from public.submissions s where s.id=p_submission_id and s.type='premium_trial_request' for update;
 if not found or v_submission.status not in ('new','in_review') then raise exception 'Pending Premium trial request not found'; end if;
 v_owner:=v_submission.submitted_by;if v_owner is null then raise exception 'Trial request has no verified Owner account';end if;
 select * into v_business from public.businesses b where b.id=v_submission.business_id and b.owner_id=v_owner for update;
 if not found then raise exception 'Business ownership changed; trial request cannot be approved'; end if;
 v_payload:=v_submission.payload;
 if p_action='approve' then
  if exists(select 1 from private.business_premium_trials t where t.owner_id=v_owner)
  then raise exception 'This Owner account has already used its lifetime Premium trial'; end if;
  if v_business.status<>'published' or private.effective_plan(v_business.id)<>'free'
  then raise exception 'The selected business is no longer eligible for a Premium free trial'; end if;
  v_starts_at:=now();v_expires_at:=v_starts_at+interval '1 month';
  insert into private.business_premium_trials(owner_id,business_id,submission_id,starts_at,expires_at,status,approved_by,approved_at)
  values(v_owner,v_business.id,v_submission.id,v_starts_at,v_expires_at,'active',auth.uid(),v_starts_at);
  update public.businesses set plan_code='premium',plan_expires_at=v_expires_at,updated_at=now() where id=v_business.id;
  v_payload:=v_payload||jsonb_build_object('trial_status','active','trial_started_at',v_starts_at,'trial_expires_at',v_expires_at,'trial_approved_by',auth.uid(),'trial_approved_at',v_starts_at);
  update public.submissions set status='done',payload=v_payload,admin_note=nullif(btrim(p_admin_note),''),updated_at=now() where id=v_submission.id;
  insert into public.notifications(user_id,type,title_en,title_ur,body_en,body_ur,link_path,is_read,created_at,business_id)
  values(v_owner,'general','Your one-month Premium free trial is active','آپ کا ایک ماہ کا پریمیم مفت ٹرائل شروع ہو گیا ہے',
   'Your Premium trial for '||v_business.name_en||' is active until '||to_char(v_expires_at at time zone 'Asia/Karachi','DD Mon YYYY HH12:MI AM')||
   ' Pakistan time. You can submit a paid Premium upgrade request during the trial; verified paid time begins after the trial period.',
   'آپ کا پریمیم ٹرائل مقررہ تاریخ تک فعال ہے۔ آپ ٹرائل کے دوران بامعاوضہ پریمیم اپ گریڈ کی درخواست بھی دے سکتے ہیں۔',
   '/owner/plan',false,now(),v_business.id);
 else
  v_payload:=v_payload||jsonb_build_object('trial_status','rejected','trial_rejected_at',now(),'trial_rejected_by',auth.uid());
  update public.submissions set status='rejected',payload=v_payload,admin_note=coalesce(nullif(btrim(p_admin_note),''),'Premium free trial request was not approved'),updated_at=now()
  where id=v_submission.id;
  insert into public.notifications(user_id,type,title_en,title_ur,body_en,body_ur,link_path,is_read,created_at,business_id)
  values(v_owner,'general','Premium free trial request not approved','پریمیم مفت ٹرائل کی درخواست منظور نہیں ہوئی',
   coalesce(nullif(btrim(p_admin_note),''),'Your Premium free trial request was not approved. You may contact support for details.'),
   'آپ کی پریمیم مفت ٹرائل کی درخواست منظور نہیں ہوئی۔ مزید معلومات کے لیے سپورٹ سے رابطہ کریں۔',
   '/owner/plan',false,now(),v_business.id);
 end if;
 insert into public.audit_logs(actor_id,action,entity,entity_id,details)
 values(auth.uid(),'premium_trial.'||p_action,'submissions',v_submission.id::text,
 jsonb_build_object('owner_id',v_owner,'business_id',v_business.id,'trial_starts_at',case when p_action='approve' then v_starts_at else null end,
 'trial_expires_at',case when p_action='approve' then v_expires_at else null end,'admin_note',nullif(btrim(p_admin_note),'')));
 return jsonb_build_object('submission_id',v_submission.id,'status',case when p_action='approve' then 'done' else 'rejected' end,
 'business_id',v_business.id,'trial_starts_at',case when p_action='approve' then v_starts_at else null end,
 'trial_expires_at',case when p_action='approve' then v_expires_at else null end);
end;$function$;
revoke all on function public.review_premium_trial_request(uuid,text,text) from public,anon;
grant execute on function public.review_premium_trial_request(uuid,text,text) to authenticated;

create or replace function private.expire_business_premium_trials()
returns integer language plpgsql security definer set search_path='' as $function$
declare v_count integer;
begin update private.business_premium_trials set status='expired',expired_at=now() where status='active' and expires_at<=now();
 get diagnostics v_count=row_count;return v_count;end;$function$;
revoke all on function private.expire_business_premium_trials() from public,anon,authenticated;
do $schedule$ declare v_job_id bigint;begin
 select jobid into v_job_id from cron.job where jobname='expire-business-premium-trials';
 if v_job_id is not null then perform cron.unschedule(v_job_id);end if;
 perform cron.schedule('expire-business-premium-trials','*/15 * * * *','select private.expire_business_premium_trials();');
end;$schedule$;
commit;