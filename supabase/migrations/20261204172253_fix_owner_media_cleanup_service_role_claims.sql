begin;

create or replace function private.claim_business_media_cleanup_job(p_job_id uuid)
returns jsonb
language plpgsql
security invoker
set search_path=''
as $function$
declare j public.business_media_cleanup_jobs%rowtype;
begin
  if current_user<>'service_role' then raise exception 'Service role required' using errcode='42501'; end if;
  select * into j from public.business_media_cleanup_jobs
  where id=p_job_id and status in ('pending','retry') and next_attempt_at<=now()
  for update skip locked;
  if not found then return null; end if;
  update public.business_media_cleanup_jobs
  set status='processing',attempt_count=attempt_count+1,updated_at=now()
  where id=j.id returning * into j;
  return jsonb_build_object(
    'id',j.id,'business_id',j.business_id,'asset_id',j.asset_id,
    'private_bucket_id',j.private_bucket_id,'private_storage_path',j.private_storage_path,
    'public_storage_backend',j.public_storage_backend,'public_object_key',j.public_object_key,
    'attempt_count',j.attempt_count
  );
end
$function$;

create or replace function public.claim_business_media_cleanup_job(p_job_id uuid)
returns jsonb
language sql
security invoker
set search_path=''
as $function$
  select private.claim_business_media_cleanup_job(p_job_id)
$function$;

revoke all on function private.claim_business_media_cleanup_job(uuid) from public,anon,authenticated;
grant execute on function private.claim_business_media_cleanup_job(uuid) to service_role;
revoke all on function public.claim_business_media_cleanup_job(uuid) from public,anon,authenticated;
grant execute on function public.claim_business_media_cleanup_job(uuid) to service_role;

create or replace function private.finish_business_media_cleanup_job(
  p_job_id uuid,p_success boolean,p_error text default null
) returns boolean
language plpgsql
security invoker
set search_path=''
as $function$
declare j public.business_media_cleanup_jobs%rowtype;
begin
  if current_user<>'service_role' then raise exception 'Service role required' using errcode='42501'; end if;
  select * into j from public.business_media_cleanup_jobs where id=p_job_id for update;
  if not found then return false; end if;
  if j.status='completed' then return true; end if;
  if p_success then
    update public.business_media_cleanup_jobs
    set status='completed',last_error=null,completed_at=now(),updated_at=now()
    where id=p_job_id;
  else
    update public.business_media_cleanup_jobs
    set status='retry',
      last_error=left(coalesce(nullif(p_error,''),'Media object cleanup failed'),300),
      next_attempt_at=now()+make_interval(mins=>least(1440,(2^least(j.attempt_count,10))::integer)),
      updated_at=now()
    where id=p_job_id;
  end if;
  return true;
end
$function$;

create or replace function public.finish_business_media_cleanup_job(
  p_job_id uuid,p_success boolean,p_error text default null
) returns boolean
language sql
security invoker
set search_path=''
as $function$
  select private.finish_business_media_cleanup_job(p_job_id,p_success,p_error)
$function$;

revoke all on function private.finish_business_media_cleanup_job(uuid,boolean,text) from public,anon,authenticated;
grant execute on function private.finish_business_media_cleanup_job(uuid,boolean,text) to service_role;
revoke all on function public.finish_business_media_cleanup_job(uuid,boolean,text) from public,anon,authenticated;
grant execute on function public.finish_business_media_cleanup_job(uuid,boolean,text) to service_role;

commit;