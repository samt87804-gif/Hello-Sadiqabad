begin;

create table if not exists public.business_media_cleanup_jobs (
  id uuid primary key default gen_random_uuid(),
  asset_id uuid not null unique references public.business_media_assets(id) on delete restrict,
  business_id uuid not null references public.businesses(id) on delete restrict,
  media_field text not null check (media_field in ('gallery','product','offer')),
  private_bucket_id text,
  private_storage_path text,
  public_storage_backend text check (public_storage_backend is null or public_storage_backend in ('r2','supabase','unsupported')),
  public_object_key text,
  status text not null default 'pending' check (status in ('pending','processing','retry','completed')),
  attempt_count integer not null default 0 check (attempt_count >= 0),
  next_attempt_at timestamptz not null default now(),
  last_error text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  completed_at timestamptz
);

create index if not exists business_media_cleanup_jobs_due_idx
  on public.business_media_cleanup_jobs(status,next_attempt_at,created_at)
  where status in ('pending','retry');
create index if not exists business_media_cleanup_jobs_business_idx
  on public.business_media_cleanup_jobs(business_id,status,created_at desc);

alter table public.business_media_cleanup_jobs enable row level security;
revoke all on table public.business_media_cleanup_jobs from public,anon,authenticated;
grant select,insert,update,delete on table public.business_media_cleanup_jobs to service_role;

create or replace function private.queue_owner_business_media_cleanup(
  p_asset_id uuid,
  p_actor_id uuid,
  p_reason text
) returns uuid
language plpgsql
security definer
set search_path=''
as $function$
declare
  a public.business_media_assets%rowtype;
  v_extension text;
  v_public_key text;
  v_public_backend text;
  v_job_id uuid;
  v_public_suffix text;
begin
  if p_actor_id is null or p_actor_id is distinct from auth.uid() then
    raise exception 'Authentication required' using errcode='42501';
  end if;
  if p_reason not in ('owner_request','parent_product_deleted','parent_offer_deleted') then
    raise exception 'Invalid media cleanup reason';
  end if;

  select * into a
  from public.business_media_assets
  where id=p_asset_id and media_field in ('gallery','product','offer')
  for update;
  if not found then raise exception 'Business media asset not found'; end if;

  if not exists (
    select 1
    from public.businesses b
    join public.profiles p on p.id=b.owner_id
    where b.id=a.business_id and b.owner_id=p_actor_id
      and p.role='owner' and p.is_active=true
  ) then
    raise exception 'You can remove media only from your own active business account' using errcode='42501';
  end if;

  if a.status='unpublished' then
    select id into v_job_id from public.business_media_cleanup_jobs where asset_id=a.id;
    if found then return v_job_id; end if;
  end if;
  if a.status not in ('pending_review','approved_pending_promotion','approved_published','removal_requested','rejected','unpublished') then
    raise exception 'This media asset cannot be removed in its current state';
  end if;

  v_extension := case a.mime_type
    when 'image/jpeg' then 'jpg'
    when 'image/png' then 'png'
    else 'webp'
  end;

  if a.media_field='gallery' then
    v_public_key := 'businesses/'||a.business_id::text||'/gallery/'||a.id::text||'.'||v_extension;
    v_public_suffix := '/'||a.id::text||'.'||v_extension;
    update public.businesses b
    set gallery_urls = array(
      select u.url from unnest(coalesce(b.gallery_urls,'{}'::text[])) as u(url)
      where right(u.url,char_length(v_public_suffix)) <> v_public_suffix
    ), updated_at=now()
    where b.id=a.business_id;
  elsif a.media_field='product' then
    if a.product_id is null then raise exception 'Product media relationship is missing'; end if;
    v_public_key := 'businesses/'||a.business_id::text||'/products/'||a.product_id::text||'/'||a.id::text||'.webp';
    v_public_suffix := '/products/'||a.product_id::text||'/'||a.id::text||'.webp';
    update public.business_products p
    set photo_urls = array(
      select u.url from unnest(coalesce(p.photo_urls,'{}'::text[])) as u(url)
      where right(u.url,char_length(v_public_suffix)) <> v_public_suffix
    ), updated_at=now()
    where p.id=a.product_id and p.business_id=a.business_id;
  else
    if a.offer_id is null then raise exception 'Offer media relationship is missing'; end if;
    v_public_key := 'businesses/'||a.business_id::text||'/offers/'||a.offer_id::text||'/'||a.id::text||'.webp';
    v_public_suffix := '/offers/'||a.offer_id::text||'/'||a.id::text||'.webp';
    perform set_config('app.approving_submission','true',true);
    update public.offers o
    set image_url=null,updated_at=now()
    where o.id=a.offer_id and o.business_id=a.business_id
      and right(coalesce(o.image_url,''),char_length(v_public_suffix))=v_public_suffix;
  end if;

  v_public_backend := case
    when a.bucket_id='sadiqabad-media-private' then 'r2'
    when a.bucket_id='hs-pending-business-media' then 'supabase'
    when a.bucket_id is null then null
    else 'unsupported'
  end;

  update public.business_media_assets
  set status='unpublished',updated_at=now()
  where id=a.id;

  insert into public.business_media_cleanup_jobs(
    asset_id,business_id,media_field,private_bucket_id,private_storage_path,
    public_storage_backend,public_object_key,status,next_attempt_at
  ) values (
    a.id,a.business_id,a.media_field,a.bucket_id,a.storage_path,
    case when a.bucket_id is null then null else v_public_backend end,
    case when a.bucket_id is null then null else v_public_key end,
    'pending',now()
  )
  on conflict(asset_id) do update
    set status=case when public.business_media_cleanup_jobs.status='completed'
      then 'completed' else 'retry' end,
      next_attempt_at=case when public.business_media_cleanup_jobs.status='completed'
        then public.business_media_cleanup_jobs.next_attempt_at else now() end,
      updated_at=now()
  returning id into v_job_id;

  insert into public.audit_logs(actor_id,action,entity,entity_id,details)
  values(p_actor_id,'owner.media_deleted','business_media_assets',a.id::text,
    jsonb_build_object(
      'business_id',a.business_id,
      'media_field',a.media_field,
      'product_id',a.product_id,
      'offer_id',a.offer_id,
      'reason',p_reason,
      'cleanup_job_id',v_job_id,
      'public_reference_removed',true
    ));

  return v_job_id;
end
$function$;

revoke all on function private.queue_owner_business_media_cleanup(uuid,uuid,text) from public,anon,authenticated;

create or replace function private.owner_delete_business_media_asset(p_asset_id uuid)
returns uuid
language plpgsql
security definer
set search_path=''
as $function$
declare v_actor uuid:=auth.uid(); v_job_id uuid;
begin
  if v_actor is null then raise exception 'Authentication required' using errcode='42501'; end if;
  select j.id into v_job_id
  from public.business_media_assets a
  join public.businesses b on b.id=a.business_id
  join public.profiles p on p.id=b.owner_id
  left join public.business_media_cleanup_jobs j on j.asset_id=a.id
  where a.id=p_asset_id and b.owner_id=v_actor and p.role='owner' and p.is_active=true;
  if not found then raise exception 'Business media asset not found for your active business account' using errcode='42501'; end if;
  return private.queue_owner_business_media_cleanup(p_asset_id,v_actor,'owner_request');
end
$function$;

create or replace function public.owner_delete_business_media_asset(p_asset_id uuid)
returns uuid
language sql
security invoker
set search_path=''
as $function$
  select private.owner_delete_business_media_asset(p_asset_id)
$function$;

revoke all on function private.owner_delete_business_media_asset(uuid) from public,anon;
grant execute on function private.owner_delete_business_media_asset(uuid) to authenticated;
revoke all on function public.owner_delete_business_media_asset(uuid) from public,anon;
grant execute on function public.owner_delete_business_media_asset(uuid) to authenticated;

create or replace function private.claim_business_media_cleanup_job(p_job_id uuid)
returns jsonb
language plpgsql
security definer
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
security definer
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

create or replace function private.owner_delete_business_product(p_product_id uuid)
returns boolean
language plpgsql
security definer
set search_path=''
as $function$
declare
  v_business_id uuid;
  v_name text;
  v_deleted_at timestamptz;
  v_actor uuid:=auth.uid();
  v_asset record;
begin
  if v_actor is null then raise exception 'Authentication required' using errcode='42501'; end if;
  select p.business_id,p.name_en,p.deleted_at into v_business_id,v_name,v_deleted_at
  from public.business_products p
  join public.businesses b on b.id=p.business_id
  join public.profiles owner_profile on owner_profile.id=b.owner_id
  where p.id=p_product_id and b.owner_id=v_actor
    and owner_profile.role='owner' and owner_profile.is_active=true
  for update of p,b;
  if not found then raise exception 'Product not found for your active business account' using errcode='42501'; end if;

  for v_asset in
    select id from public.business_media_assets
    where product_id=p_product_id and media_field='product'
      and status in ('pending_review','approved_pending_promotion','approved_published','removal_requested','rejected','unpublished')
    order by created_at
    for update
  loop
    perform private.queue_owner_business_media_cleanup(v_asset.id,v_actor,'parent_product_deleted');
  end loop;

  if v_deleted_at is not null then return false; end if;
  update public.business_products
  set is_active=false,deleted_at=clock_timestamp(),updated_at=clock_timestamp()
  where id=p_product_id and business_id=v_business_id;
  insert into public.audit_logs(actor_id,action,entity,entity_id,details)
  values(v_actor,'owner.product_deleted','business_products',p_product_id::text,
    jsonb_build_object('business_id',v_business_id,'name_en',v_name,'method','soft_delete'));
  return true;
end
$function$;

create or replace function private.owner_delete_offer(p_offer_id uuid)
returns boolean
language plpgsql
security definer
set search_path=''
as $function$
declare
  v_business_id uuid;
  v_title text;
  v_deleted_at timestamptz;
  v_actor uuid:=auth.uid();
  v_asset record;
begin
  if v_actor is null then raise exception 'Authentication required' using errcode='42501'; end if;
  select o.business_id,o.title,o.deleted_at into v_business_id,v_title,v_deleted_at
  from public.offers o
  join public.businesses b on b.id=o.business_id
  join public.profiles owner_profile on owner_profile.id=b.owner_id
  where o.id=p_offer_id and b.owner_id=v_actor
    and owner_profile.role='owner' and owner_profile.is_active=true
  for update of o,b;
  if not found then raise exception 'Offer not found for your active business account' using errcode='42501'; end if;

  for v_asset in
    select id from public.business_media_assets
    where offer_id=p_offer_id and media_field='offer'
      and status in ('pending_review','approved_pending_promotion','approved_published','removal_requested','rejected','unpublished')
    order by created_at
    for update
  loop
    perform private.queue_owner_business_media_cleanup(v_asset.id,v_actor,'parent_offer_deleted');
  end loop;

  if v_deleted_at is not null then return false; end if;
  perform set_config('app.approving_submission','true',true);
  update public.offers set status='paused',deleted_at=clock_timestamp(),updated_at=clock_timestamp()
  where id=p_offer_id and business_id=v_business_id;
  insert into public.audit_logs(actor_id,action,entity,entity_id,details)
  values(v_actor,'owner.offer_deleted','offers',p_offer_id::text,
    jsonb_build_object('business_id',v_business_id,'title',v_title,'method','soft_delete'));
  return true;
end
$function$;

commit;