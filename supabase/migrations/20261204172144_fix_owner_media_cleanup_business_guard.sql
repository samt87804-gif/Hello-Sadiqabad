begin;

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
    perform set_config('app.approving_submission','true',true);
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

commit;