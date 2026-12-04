begin;

create unique index if not exists offers_id_business_id_unique_idx
  on public.offers(id, business_id);

alter table public.business_media_assets
  add column if not exists offer_id uuid;

alter table public.business_media_assets
  drop constraint if exists business_media_assets_media_field_check;
alter table public.business_media_assets
  add constraint business_media_assets_media_field_check
  check (media_field in ('logo','cover','gallery','product','offer'));

alter table public.business_media_assets
  drop constraint if exists business_media_assets_offer_id_fkey;
alter table public.business_media_assets
  add constraint business_media_assets_offer_id_fkey
  foreign key (offer_id, business_id)
  references public.offers(id, business_id)
  on delete set null (offer_id);

alter table public.business_media_assets
  drop constraint if exists business_media_assets_offer_link_check;
alter table public.business_media_assets
  add constraint business_media_assets_offer_link_check
  check (
    (media_field = 'offer' and business_id is not null and product_id is null
      and (offer_id is not null or status in ('rejected','unpublished')))
    or (media_field <> 'offer' and offer_id is null)
  );

create index if not exists business_media_assets_offer_status_idx
  on public.business_media_assets(offer_id, status, created_at desc)
  where media_field = 'offer';

create or replace function private.request_business_offer_poster(
  p_business_id uuid,p_offer_id uuid,p_storage_path text,p_mime_type text,p_file_size_bytes bigint
) returns uuid language plpgsql security definer set search_path=''
as $function$
declare
  v_owner uuid; v_business_status text; v_plan text; v_offer_limit integer;
  v_offer_features boolean; v_offer_status text; v_offer_image text;
  v_asset_count integer; v_asset_id uuid; v_capability_count integer;
begin
  if auth.uid() is null then raise exception 'Authentication required' using errcode='42501'; end if;
  if p_mime_type<>'image/webp' or p_file_size_bytes<=0 or p_file_size_bytes>5242880 then
    raise exception 'Offer poster must be compressed WebP and no larger than 5 MB';
  end if;
  select owner_id,status into v_owner,v_business_status
  from public.businesses where id=p_business_id for update;
  if v_owner is distinct from auth.uid() then
    raise exception 'You can only upload posters for your own business' using errcode='42501';
  end if;
  if v_business_status<>'published' then raise exception 'Only published businesses can upload offer posters'; end if;
  select status,image_url into v_offer_status,v_offer_image
  from public.offers where id=p_offer_id and business_id=p_business_id for update;
  if not found or v_offer_status not in ('active','paused') then
    raise exception 'An approved offer belonging to this business is required';
  end if;
  if v_offer_image is not null then raise exception 'This offer already has a poster'; end if;
  v_plan:=private.effective_plan(p_business_id);
  select coalesce((limits->>'offers')::integer,0),coalesce((features->>'offers')::boolean,false)
    into v_offer_limit,v_offer_features
  from public.plans where code=v_plan and is_active=true;
  if coalesce(v_offer_limit,0)<=0 or coalesce(v_offer_features,false) is not true then
    raise exception 'Offer posters are available only on Basic and Premium plans';
  end if;
  select count(*)::integer into v_asset_count from public.business_media_assets
  where offer_id=p_offer_id and media_field='offer'
    and status in ('pending_review','approved_pending_promotion','approved_published','removal_requested');
  if v_asset_count>=1 then raise exception 'This offer already has a poster request or published poster'; end if;
  if p_storage_path !~ ('^r2-business/owners/'||auth.uid()::text||'/'||p_business_id::text||
    '/offers/'||p_offer_id::text||'/[0-9a-f-]{36}[.]webp$') then
    raise exception 'Invalid private offer-poster path';
  end if;
  select count(*) into v_capability_count from public.r2_media_capabilities c
  where c.operation='upload' and c.bucket_scope='private'
    and c.object_key=p_storage_path and c.content_type=p_mime_type
    and c.expected_size_bytes=p_file_size_bytes and c.created_by=auth.uid()
    and c.metadata->>'workflow'='owner_business_offer_poster'
    and c.metadata->>'business_id'=p_business_id::text
    and c.metadata->>'offer_id'=p_offer_id::text and c.metadata->>'media_field'='offer'
    and c.consumed_at is not null and c.created_at>=now()-interval '10 minutes';
  if v_capability_count<>1 then raise exception 'Uploaded private offer poster could not be verified'; end if;
  insert into public.business_media_assets(
    business_id,offer_id,uploader_id,media_field,bucket_id,storage_path,mime_type,file_size_bytes
  ) values(
    p_business_id,p_offer_id,auth.uid(),'offer','sadiqabad-media-private',
    p_storage_path,p_mime_type,p_file_size_bytes
  ) returning id into v_asset_id;
  return v_asset_id;
end
$function$;
revoke all on function private.request_business_offer_poster(uuid,uuid,text,text,bigint) from public,anon;
grant execute on function private.request_business_offer_poster(uuid,uuid,text,text,bigint) to authenticated;

create or replace function public.request_business_offer_poster(
  p_business_id uuid,p_offer_id uuid,p_storage_path text,p_mime_type text,p_file_size_bytes bigint
) returns uuid language sql security invoker set search_path=''
as $function$ select private.request_business_offer_poster(p_business_id,p_offer_id,p_storage_path,p_mime_type,p_file_size_bytes) $function$;
revoke all on function public.request_business_offer_poster(uuid,uuid,text,text,bigint) from public,anon;
grant execute on function public.request_business_offer_poster(uuid,uuid,text,text,bigint) to authenticated;

create or replace function private.request_business_offer_poster_removal(p_asset_id uuid)
returns boolean language plpgsql security definer set search_path=''
as $function$
declare a public.business_media_assets%rowtype;
begin
  if auth.uid() is null then raise exception 'Authentication required' using errcode='42501'; end if;
  select * into a from public.business_media_assets where id=p_asset_id and media_field='offer' for update;
  if not found then raise exception 'Offer poster not found'; end if;
  if a.uploader_id is distinct from auth.uid()
    or not exists(select 1 from public.businesses b where b.id=a.business_id and b.owner_id=auth.uid()) then
    raise exception 'You can only request removal of your own offer poster' using errcode='42501';
  end if;
  if a.status='removal_requested' then return false; end if;
  if a.status<>'approved_published' then raise exception 'Only a published offer poster can be submitted for removal'; end if;
  update public.business_media_assets set status='removal_requested',updated_at=now() where id=p_asset_id;
  insert into public.audit_logs(actor_id,action,entity,entity_id,details)
  values(auth.uid(),'offer_media.removal_requested','business_media_assets',p_asset_id::text,
    jsonb_build_object('business_id',a.business_id,'offer_id',a.offer_id));
  return true;
end
$function$;
revoke all on function private.request_business_offer_poster_removal(uuid) from public,anon;
grant execute on function private.request_business_offer_poster_removal(uuid) to authenticated;

create or replace function public.request_business_offer_poster_removal(p_asset_id uuid)
returns boolean language sql security invoker set search_path=''
as $function$ select private.request_business_offer_poster_removal(p_asset_id) $function$;
revoke all on function public.request_business_offer_poster_removal(uuid) from public,anon;
grant execute on function public.request_business_offer_poster_removal(uuid) to authenticated;

create or replace function public.finalize_business_offer_poster_review(
  p_asset_id uuid,p_action text,p_actor_id uuid,p_admin_note text default null,p_public_url text default null
) returns boolean language plpgsql security invoker set search_path=''
as $function$
declare
  a public.business_media_assets%rowtype; v_business_status text; v_plan text;
  v_offer_limit integer; v_offer_features boolean; v_offer_image text;
  v_offer_status text; v_expected_url text;
begin
  if current_user<>'service_role' then raise exception 'Service role required' using errcode='42501'; end if;
  if p_action not in ('approved_pending_promotion','approved_published','rejected','unpublished') then
    raise exception 'Invalid offer poster review status';
  end if;
  if p_actor_id is null then raise exception 'Review actor is required'; end if;
  if p_admin_note is not null and char_length(p_admin_note)>1000 then raise exception 'Admin note is too long'; end if;
  select * into a from public.business_media_assets where id=p_asset_id and media_field='offer' for update;
  if not found then raise exception 'Offer poster asset not found'; end if;
  if a.status=p_action then return false; end if;
  if a.status in ('rejected','unpublished') then raise exception 'Terminal offer poster status cannot be changed'; end if;
  if a.offer_id is null then raise exception 'Offer record is no longer available'; end if;
  v_expected_url:='https://media.hellosadiqabad.com/businesses/'||a.business_id::text||
    '/offers/'||a.offer_id::text||'/'||a.id::text||'.webp';
  if p_action='approved_pending_promotion' then
    if a.status not in ('pending_review','approved_pending_promotion') then
      raise exception 'Only pending offer posters can be deferred';
    end if;
  elsif p_action='approved_published' then
    if a.status not in ('pending_review','approved_pending_promotion') then
      raise exception 'Only pending offer posters can be published';
    end if;
    if p_public_url is null or p_public_url<>v_expected_url then raise exception 'Offer poster public URL is invalid'; end if;
    select status into v_business_status from public.businesses where id=a.business_id and status='published' for update;
    if not found then raise exception 'Business is no longer published'; end if;
    v_plan:=private.effective_plan(a.business_id);
    select coalesce((limits->>'offers')::integer,0),coalesce((features->>'offers')::boolean,false)
      into v_offer_limit,v_offer_features from public.plans where code=v_plan and is_active=true;
    if coalesce(v_offer_limit,0)<=0 or coalesce(v_offer_features,false) is not true then
      raise exception 'Offer poster entitlement is no longer available';
    end if;
    select image_url,status into v_offer_image,v_offer_status
    from public.offers where id=a.offer_id and business_id=a.business_id for update;
    if not found or v_offer_status not in ('active','paused') then raise exception 'Approved offer is no longer available'; end if;
    if v_offer_image is not null then raise exception 'This offer already has a poster'; end if;
    update public.offers set image_url=p_public_url,updated_at=now() where id=a.offer_id and business_id=a.business_id;
  elsif p_action='unpublished' then
    if a.status not in ('approved_published','removal_requested','unpublished') then
      raise exception 'Only a published offer poster can be unpublished';
    end if;
    update public.offers set image_url=null,updated_at=now()
    where id=a.offer_id and business_id=a.business_id and image_url=v_expected_url;
  elsif p_action='rejected' then
    if a.status not in ('pending_review','approved_pending_promotion') then
      raise exception 'Only pending offer posters can be rejected';
    end if;
  end if;
  update public.business_media_assets set status=p_action,reviewed_by=p_actor_id,
    reviewed_at=now(),admin_note=nullif(btrim(p_admin_note),''),updated_at=now() where id=p_asset_id;
  insert into public.audit_logs(actor_id,action,entity,entity_id,details)
  values(p_actor_id,'offer_media.'||p_action,'business_media_assets',p_asset_id::text,
    jsonb_build_object('business_id',a.business_id,'offer_id',a.offer_id,
      'storage_path',a.storage_path,'public_url',p_public_url,'admin_note',p_admin_note));
  return true;
end
$function$;
revoke all on function public.finalize_business_offer_poster_review(uuid,text,uuid,text,text) from public,anon,authenticated;
grant execute on function public.finalize_business_offer_poster_review(uuid,text,uuid,text,text) to service_role;

commit;
