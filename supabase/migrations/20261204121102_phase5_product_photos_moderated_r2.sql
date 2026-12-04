begin;

alter table public.business_products
  add column if not exists photo_urls text[] not null default '{}'::text[];
alter table public.business_products
  drop constraint if exists business_products_photo_urls_limit_check;
alter table public.business_products
  add constraint business_products_photo_urls_limit_check
  check (cardinality(photo_urls) <= 5);

alter table public.business_media_assets
  add column if not exists product_id uuid;
alter table public.business_media_assets
  drop constraint if exists business_media_assets_media_field_check;
alter table public.business_media_assets
  add constraint business_media_assets_media_field_check
  check (media_field in ('logo','cover','gallery','product'));
alter table public.business_media_assets
  add constraint business_media_assets_product_id_fkey
  foreign key (product_id) references public.business_products(id) on delete set null;
alter table public.business_media_assets
  drop constraint if exists business_media_assets_product_link_check;
alter table public.business_media_assets
  add constraint business_media_assets_product_link_check
  check (
    (media_field = 'product' and (product_id is not null or status in ('rejected','unpublished')))
    or (media_field <> 'product' and product_id is null)
  );
create index if not exists business_media_assets_product_status_idx
  on public.business_media_assets(product_id,status,created_at desc)
  where media_field='product';

update public.plans set limits=jsonb_set(coalesce(limits,'{}'::jsonb),'{product_photos}','0'::jsonb,true) where code='free';
update public.plans set limits=jsonb_set(coalesce(limits,'{}'::jsonb),'{product_photos}','2'::jsonb,true) where code='basic';
update public.plans set limits=jsonb_set(coalesce(limits,'{}'::jsonb),'{product_photos}','5'::jsonb,true) where code='premium';

create or replace function private.request_business_product_photo(
 p_business_id uuid,p_product_id uuid,p_storage_path text,p_mime_type text,p_file_size_bytes bigint
) returns uuid language plpgsql security definer set search_path=''
as $function$
declare
 v_owner uuid; v_status text; v_plan text; v_photo_limit integer; v_photo_count integer;
 v_asset_id uuid; v_capability_count integer;
begin
 if auth.uid() is null then raise exception 'Authentication required' using errcode='42501'; end if;
 if p_mime_type<>'image/webp' or p_file_size_bytes<=0 or p_file_size_bytes>5242880 then
  raise exception 'Product photo must be compressed WebP and no larger than 5 MB';
 end if;
 select owner_id,status into v_owner,v_status from public.businesses where id=p_business_id for update;
 if v_owner is distinct from auth.uid() then raise exception 'You can only upload photos for your own business' using errcode='42501'; end if;
 if v_status<>'published' then raise exception 'Only published businesses can upload product photos'; end if;
 perform 1 from public.business_products where id=p_product_id and business_id=p_business_id for update;
 if not found then raise exception 'Product does not belong to this business'; end if;
 v_plan:=private.effective_plan(p_business_id);
 select coalesce((limits->>'product_photos')::integer,0) into v_photo_limit
 from public.plans where code=v_plan and is_active=true;
 if coalesce(v_photo_limit,0)<=0 then raise exception 'Product photos are not included in this plan'; end if;
 select count(*)::integer into v_photo_count from public.business_media_assets
 where product_id=p_product_id and media_field='product'
 and status in ('pending_review','approved_pending_promotion','approved_published','removal_requested');
 if v_photo_count>=v_photo_limit then raise exception 'This product has reached its photo limit'; end if;
 if p_storage_path !~ ('^r2-business/owners/'||auth.uid()::text||'/'||p_business_id::text||
  '/products/'||p_product_id::text||'/[0-9a-f-]{36}[.]webp$') then
  raise exception 'Invalid private product-photo path';
 end if;
 select count(*) into v_capability_count from public.r2_media_capabilities c
 where c.operation='upload' and c.bucket_scope='private' and c.object_key=p_storage_path
 and c.content_type=p_mime_type and c.expected_size_bytes=p_file_size_bytes and c.created_by=auth.uid()
 and c.metadata->>'workflow'='owner_business_product_photo'
 and c.metadata->>'business_id'=p_business_id::text and c.metadata->>'product_id'=p_product_id::text
 and c.consumed_at is not null and c.created_at>=now()-interval '10 minutes';
 if v_capability_count<>1 then raise exception 'Uploaded private product photo could not be verified'; end if;
 insert into public.business_media_assets(business_id,product_id,uploader_id,media_field,bucket_id,storage_path,mime_type,file_size_bytes)
 values(p_business_id,p_product_id,auth.uid(),'product','sadiqabad-media-private',p_storage_path,p_mime_type,p_file_size_bytes)
 returning id into v_asset_id;
 return v_asset_id;
end
$function$;
revoke all on function private.request_business_product_photo(uuid,uuid,text,text,bigint) from public,anon;
grant execute on function private.request_business_product_photo(uuid,uuid,text,text,bigint) to authenticated;

create or replace function public.request_business_product_photo(
 p_business_id uuid,p_product_id uuid,p_storage_path text,p_mime_type text,p_file_size_bytes bigint
) returns uuid language sql security invoker set search_path=''
as $function$ select private.request_business_product_photo(p_business_id,p_product_id,p_storage_path,p_mime_type,p_file_size_bytes) $function$;
revoke all on function public.request_business_product_photo(uuid,uuid,text,text,bigint) from public,anon;
grant execute on function public.request_business_product_photo(uuid,uuid,text,text,bigint) to authenticated;

create or replace function private.request_business_product_photo_removal(p_asset_id uuid)
returns boolean language plpgsql security definer set search_path=''
as $function$
declare a public.business_media_assets%rowtype;
begin
 if auth.uid() is null then raise exception 'Authentication required' using errcode='42501'; end if;
 select * into a from public.business_media_assets where id=p_asset_id and media_field='product' for update;
 if not found then raise exception 'Product photo not found'; end if;
 if a.uploader_id is distinct from auth.uid()
  or not exists(select 1 from public.businesses b where b.id=a.business_id and b.owner_id=auth.uid()) then
  raise exception 'You can only request removal of your own product photo' using errcode='42501';
 end if;
 if a.status='removal_requested' then return false; end if;
 if a.status<>'approved_published' then raise exception 'Only a published product photo can be submitted for removal'; end if;
 update public.business_media_assets set status='removal_requested',updated_at=now() where id=p_asset_id;
 insert into public.audit_logs(actor_id,action,entity,entity_id,details)
 values(auth.uid(),'product_media.removal_requested','business_media_assets',p_asset_id::text,
  jsonb_build_object('business_id',a.business_id,'product_id',a.product_id));
 return true;
end
$function$;
revoke all on function private.request_business_product_photo_removal(uuid) from public,anon;
grant execute on function private.request_business_product_photo_removal(uuid) to authenticated;

create or replace function public.request_business_product_photo_removal(p_asset_id uuid)
returns boolean language sql security invoker set search_path=''
as $function$ select private.request_business_product_photo_removal(p_asset_id) $function$;
revoke all on function public.request_business_product_photo_removal(uuid) from public,anon;
grant execute on function public.request_business_product_photo_removal(uuid) to authenticated;

create or replace function public.finalize_business_product_photo_review(
 p_asset_id uuid,p_action text,p_actor_id uuid,p_admin_note text default null,p_public_url text default null
) returns boolean language plpgsql security invoker set search_path=''
as $function$
declare a public.business_media_assets%rowtype; product_row public.business_products%rowtype; v_limit integer;
begin
 if current_user<>'service_role' then raise exception 'Service role required' using errcode='42501'; end if;
 if p_action not in ('approved_pending_promotion','approved_published','rejected','unpublished') then raise exception 'Invalid product media review status'; end if;
 if p_actor_id is null then raise exception 'Review actor is required'; end if;
 if p_admin_note is not null and char_length(p_admin_note)>1000 then raise exception 'Admin note is too long'; end if;
 select * into a from public.business_media_assets where id=p_asset_id and media_field='product' for update;
 if not found then raise exception 'Product photo asset not found'; end if;
 if a.status=p_action then return false; end if;
 if a.status in ('rejected','unpublished') then raise exception 'Terminal product photo status cannot be changed'; end if;
 if p_action='approved_pending_promotion' then
  if a.status not in ('pending_review','approved_pending_promotion') then raise exception 'Only pending product photos can be deferred'; end if;
 elsif p_action='approved_published' then
  if a.status not in ('pending_review','approved_pending_promotion') then raise exception 'Only pending product photos can be published'; end if;
  if a.product_id is null or p_public_url is null or
   p_public_url !~ ('^https://media[.]hellosadiqabad[.]com/businesses/'||a.business_id::text||
   '/products/'||a.product_id::text||'/'||a.id::text||'[.]webp$') then raise exception 'Product photo public URL is invalid'; end if;
  select * into product_row from public.business_products where id=a.product_id and business_id=a.business_id for update;
  if not found or not product_row.is_active then raise exception 'Product is no longer active'; end if;
  if not exists(select 1 from public.businesses b where b.id=a.business_id and b.status='published') then raise exception 'Business is no longer published'; end if;
  select coalesce((p.limits->>'product_photos')::integer,0) into v_limit
  from public.plans p where p.code=private.effective_plan(a.business_id) and p.is_active=true;
  if coalesce(v_limit,0)<=0 then raise exception 'Product photo entitlement is no longer available'; end if;
  if cardinality(coalesce(product_row.photo_urls,'{}'::text[]))>=v_limit then raise exception 'Product photo limit was reached before approval'; end if;
  update public.business_products set photo_urls=array_append(coalesce(photo_urls,'{}'::text[]),p_public_url),updated_at=now()
  where id=a.product_id and business_id=a.business_id;
 elsif p_action='unpublished' then
  if a.status not in ('approved_published','removal_requested','unpublished') then raise exception 'Only a published product photo can be unpublished'; end if;
  if a.product_id is not null then
   update public.business_products set photo_urls=array_remove(coalesce(photo_urls,'{}'::text[]),
    'https://media.hellosadiqabad.com/businesses/'||a.business_id::text||'/products/'||a.product_id::text||'/'||a.id::text||'.webp'),
    updated_at=now() where id=a.product_id and business_id=a.business_id;
  end if;
 elsif p_action='rejected' then
  if a.status not in ('pending_review','approved_pending_promotion') then raise exception 'Only pending product photos can be rejected'; end if;
 end if;
 update public.business_media_assets set status=p_action,reviewed_by=p_actor_id,reviewed_at=now(),
  admin_note=nullif(btrim(p_admin_note),''),updated_at=now() where id=p_asset_id;
 insert into public.audit_logs(actor_id,action,entity,entity_id,details)
 values(p_actor_id,'product_media.'||p_action,'business_media_assets',p_asset_id::text,
  jsonb_build_object('business_id',a.business_id,'product_id',a.product_id,'storage_path',a.storage_path,
   'public_url',p_public_url,'admin_note',p_admin_note));
 return true;
end
$function$;
revoke all on function public.finalize_business_product_photo_review(uuid,text,uuid,text,text) from public,anon,authenticated;
grant execute on function public.finalize_business_product_photo_review(uuid,text,uuid,text,text) to service_role;

create or replace function public.prevent_product_delete_with_live_photos()
returns trigger language plpgsql set search_path=''
as $function$
begin
 if exists(select 1 from public.business_media_assets a where a.product_id=old.id and a.media_field='product'
  and a.status in ('pending_review','approved_pending_promotion','approved_published','removal_requested')) then
  raise exception 'Product photos must be rejected or unpublished before deleting this product';
 end if;
 return old;
end
$function$;
drop trigger if exists business_products_protect_live_media_delete on public.business_products;
create trigger business_products_protect_live_media_delete before delete on public.business_products
for each row execute function public.prevent_product_delete_with_live_photos();

commit;