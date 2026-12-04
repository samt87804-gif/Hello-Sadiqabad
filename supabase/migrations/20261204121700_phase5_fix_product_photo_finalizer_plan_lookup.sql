create or replace function public.finalize_business_product_photo_review(
 p_asset_id uuid,p_action text,p_actor_id uuid,p_admin_note text default null,p_public_url text default null
) returns boolean
language plpgsql security invoker set search_path=''
as $function$
declare
 a public.business_media_assets%rowtype;
 product_row public.business_products%rowtype;
 v_limit integer;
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
  from public.plans p join public.businesses b on b.id=a.business_id
   and p.code=case when b.plan_expires_at is not null and b.plan_expires_at<now() then 'free' else b.plan_code end
  where p.is_active=true;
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