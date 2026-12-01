begin;

-- Keep existing business/ad/media rows while allowing their deleted image references to be cleared.
alter table public.ads alter column image_url drop not null;
alter table public.business_media_assets alter column bucket_id drop not null;
alter table public.business_media_assets alter column storage_path drop not null;

create or replace function private.strip_legacy_supabase_media_urls(p_value jsonb)
returns jsonb
language plpgsql
immutable
set search_path=''
as $function$
declare
  v_result jsonb;
begin
  if p_value is null then
    return null;
  end if;

  if jsonb_typeof(p_value) = 'string' then
    if (p_value #>> '{}') like 'https://efwohfzqitevkuybnyif.supabase.co/storage/v1/object/%'
       or (p_value #>> '{}') like 'http://efwohfzqitevkuybnyif.supabase.co/storage/v1/object/%' then
      return 'null'::jsonb;
    end if;
    return p_value;
  elsif jsonb_typeof(p_value) = 'array' then
    select coalesce(jsonb_agg(cleaned_value order by item_order), '[]'::jsonb)
      into v_result
    from (
      select item_order, private.strip_legacy_supabase_media_urls(item_value) as cleaned_value,
             item_value
      from jsonb_array_elements(p_value) with ordinality as items(item_value, item_order)
    ) as cleaned
    where not (
      jsonb_typeof(item_value) = 'string'
      and (
        (item_value #>> '{}') like 'https://efwohfzqitevkuybnyif.supabase.co/storage/v1/object/%'
        or (item_value #>> '{}') like 'http://efwohfzqitevkuybnyif.supabase.co/storage/v1/object/%'
      )
    );
    return v_result;
  elsif jsonb_typeof(p_value) = 'object' then
    select coalesce(jsonb_object_agg(item_key, cleaned_value), '{}'::jsonb)
      into v_result
    from (
      select item_key, private.strip_legacy_supabase_media_urls(item_value) as cleaned_value,
             item_value
      from jsonb_each(p_value) as items(item_key, item_value)
    ) as cleaned
    where not (
      jsonb_typeof(item_value) = 'string'
      and (
        (item_value #>> '{}') like 'https://efwohfzqitevkuybnyif.supabase.co/storage/v1/object/%'
        or (item_value #>> '{}') like 'http://efwohfzqitevkuybnyif.supabase.co/storage/v1/object/%'
      )
    );
    return v_result;
  end if;

  return p_value;
end
$function$;

revoke all on function private.strip_legacy_supabase_media_urls(jsonb) from public, anon, authenticated;
grant execute on function private.strip_legacy_supabase_media_urls(jsonb) to service_role;

create or replace function public.purge_legacy_supabase_media_references(p_actor_id uuid)
returns jsonb
language plpgsql
security definer
set search_path=''
as $function$
declare
  v_ads integer := 0;
  v_authority_profiles integer := 0;
  v_business_products integer := 0;
  v_business_logos integer := 0;
  v_business_covers integer := 0;
  v_business_owner_photos integer := 0;
  v_business_galleries integer := 0;
  v_government_jobs integer := 0;
  v_government_schemes integer := 0;
  v_news_covers integer := 0;
  v_news_galleries integer := 0;
  v_offers integer := 0;
  v_owner_photos integer := 0;
  v_profile_avatars integer := 0;
  v_sdk_approved_images integer := 0;
  v_sdk_pending_paths integer := 0;
  v_site_settings integer := 0;
  v_submission_payloads integer := 0;
  v_media_assets integer := 0;
  v_media_requests integer := 0;
begin
  if coalesce(auth.role(),'') <> 'service_role' then
    raise exception 'Service role required' using errcode='42501';
  end if;
  if p_actor_id is null then
    raise exception 'Super Admin actor is required' using errcode='22004';
  end if;

  update public.ads set image_url = null
  where image_url like 'https://efwohfzqitevkuybnyif.supabase.co/storage/v1/object/%'
     or image_url like 'http://efwohfzqitevkuybnyif.supabase.co/storage/v1/object/%';
  get diagnostics v_ads = row_count;

  update public.authority_profiles set photo_url = null
  where photo_url like 'https://efwohfzqitevkuybnyif.supabase.co/storage/v1/object/%'
     or photo_url like 'http://efwohfzqitevkuybnyif.supabase.co/storage/v1/object/%';
  get diagnostics v_authority_profiles = row_count;

  update public.business_products set image_url = null
  where image_url like 'https://efwohfzqitevkuybnyif.supabase.co/storage/v1/object/%'
     or image_url like 'http://efwohfzqitevkuybnyif.supabase.co/storage/v1/object/%';
  get diagnostics v_business_products = row_count;

  update public.businesses set logo_url = null
  where logo_url like 'https://efwohfzqitevkuybnyif.supabase.co/storage/v1/object/%'
     or logo_url like 'http://efwohfzqitevkuybnyif.supabase.co/storage/v1/object/%';
  get diagnostics v_business_logos = row_count;

  update public.businesses set cover_url = null
  where cover_url like 'https://efwohfzqitevkuybnyif.supabase.co/storage/v1/object/%'
     or cover_url like 'http://efwohfzqitevkuybnyif.supabase.co/storage/v1/object/%';
  get diagnostics v_business_covers = row_count;

  update public.businesses set owner_photo_url = null
  where owner_photo_url like 'https://efwohfzqitevkuybnyif.supabase.co/storage/v1/object/%'
     or owner_photo_url like 'http://efwohfzqitevkuybnyif.supabase.co/storage/v1/object/%';
  get diagnostics v_business_owner_photos = row_count;

  update public.businesses as business
  set gallery_urls = array(
    select url
    from unnest(coalesce(business.gallery_urls, array[]::text[])) as items(url)
    where url is null
       or (
         url not like 'https://efwohfzqitevkuybnyif.supabase.co/storage/v1/object/%'
         and url not like 'http://efwohfzqitevkuybnyif.supabase.co/storage/v1/object/%'
       )
  )
  where exists (
    select 1 from unnest(coalesce(business.gallery_urls, array[]::text[])) as items(url)
    where url like 'https://efwohfzqitevkuybnyif.supabase.co/storage/v1/object/%'
       or url like 'http://efwohfzqitevkuybnyif.supabase.co/storage/v1/object/%'
  );
  get diagnostics v_business_galleries = row_count;

  update public.government_jobs set image_url = null
  where image_url like 'https://efwohfzqitevkuybnyif.supabase.co/storage/v1/object/%'
     or image_url like 'http://efwohfzqitevkuybnyif.supabase.co/storage/v1/object/%';
  get diagnostics v_government_jobs = row_count;

  update public.government_schemes set image_url = null
  where image_url like 'https://efwohfzqitevkuybnyif.supabase.co/storage/v1/object/%'
     or image_url like 'http://efwohfzqitevkuybnyif.supabase.co/storage/v1/object/%';
  get diagnostics v_government_schemes = row_count;

  update public.news_articles set cover_image_url = null
  where cover_image_url like 'https://efwohfzqitevkuybnyif.supabase.co/storage/v1/object/%'
     or cover_image_url like 'http://efwohfzqitevkuybnyif.supabase.co/storage/v1/object/%';
  get diagnostics v_news_covers = row_count;

  update public.news_articles as article
  set image_urls = array(
    select url
    from unnest(coalesce(article.image_urls, array[]::text[])) as items(url)
    where url is null
       or (
         url not like 'https://efwohfzqitevkuybnyif.supabase.co/storage/v1/object/%'
         and url not like 'http://efwohfzqitevkuybnyif.supabase.co/storage/v1/object/%'
       )
  )
  where exists (
    select 1 from unnest(coalesce(article.image_urls, array[]::text[])) as items(url)
    where url like 'https://efwohfzqitevkuybnyif.supabase.co/storage/v1/object/%'
       or url like 'http://efwohfzqitevkuybnyif.supabase.co/storage/v1/object/%'
  );
  get diagnostics v_news_galleries = row_count;

  update public.offers set image_url = null
  where image_url like 'https://efwohfzqitevkuybnyif.supabase.co/storage/v1/object/%'
     or image_url like 'http://efwohfzqitevkuybnyif.supabase.co/storage/v1/object/%';
  get diagnostics v_offers = row_count;

  update public.owner_public_profiles set photo_url = null
  where photo_url like 'https://efwohfzqitevkuybnyif.supabase.co/storage/v1/object/%'
     or photo_url like 'http://efwohfzqitevkuybnyif.supabase.co/storage/v1/object/%';
  get diagnostics v_owner_photos = row_count;

  -- public_photo_url is generated from photo_url and clears automatically.

  update public.profiles set avatar_url = null
  where avatar_url like 'https://efwohfzqitevkuybnyif.supabase.co/storage/v1/object/%'
     or avatar_url like 'http://efwohfzqitevkuybnyif.supabase.co/storage/v1/object/%';
  get diagnostics v_profile_avatars = row_count;

  update public.sdk_jobs set approved_image_url = null
  where approved_image_url like 'https://efwohfzqitevkuybnyif.supabase.co/storage/v1/object/%'
     or approved_image_url like 'http://efwohfzqitevkuybnyif.supabase.co/storage/v1/object/%';
  get diagnostics v_sdk_approved_images = row_count;

  update public.sdk_jobs set pending_media_path = null
  where pending_media_path like 'sdk-jobs/pending/%';
  get diagnostics v_sdk_pending_paths = row_count;

  update public.site_settings
  set value = private.strip_legacy_supabase_media_urls(value)
  where key in ('hero_banner_url', 'directory_image_urls', 'plan_payment_methods')
    and value::text like '%efwohfzqitevkuybnyif.supabase.co/storage/v1/object/%';
  get diagnostics v_site_settings = row_count;

  update public.submissions
  set payload = private.strip_legacy_supabase_media_urls(payload)
  where payload::text like '%efwohfzqitevkuybnyif.supabase.co/storage/v1/object/%';
  get diagnostics v_submission_payloads = row_count;

  update public.business_image_change_requests as request
  set status = 'unpublished', reviewed_by = p_actor_id, reviewed_at = now()
  where request.status in ('pending_review', 'approved_pending_promotion', 'approved_published')
    and exists (
      select 1
      from public.business_media_assets as asset
      where asset.id = request.media_asset_id
        and asset.bucket_id in ('Hello Sadiqabad', 'hs-pending-business-media')
    );
  get diagnostics v_media_requests = row_count;

  update public.business_media_assets
  set bucket_id = null,
      storage_path = null,
      status = case
        when status in ('pending_review', 'approved_pending_promotion', 'approved_published', 'removal_requested')
          then 'unpublished'
        else status
      end,
      reviewed_by = case
        when status in ('pending_review', 'approved_pending_promotion', 'approved_published', 'removal_requested')
          then p_actor_id
        else reviewed_by
      end,
      reviewed_at = case
        when status in ('pending_review', 'approved_pending_promotion', 'approved_published', 'removal_requested')
          then now()
        else reviewed_at
      end,
      updated_at = now()
  where bucket_id in ('Hello Sadiqabad', 'hs-pending-business-media');
  get diagnostics v_media_assets = row_count;

  insert into public.audit_logs(actor_id, action, entity, entity_id, details)
  values (
    p_actor_id,
    'supabase_media.legacy_references_cleared',
    'storage',
    null,
    jsonb_build_object(
      'ads', v_ads,
      'authority_profiles', v_authority_profiles,
      'business_products', v_business_products,
      'business_logos', v_business_logos,
      'business_covers', v_business_covers,
      'business_owner_photos', v_business_owner_photos,
      'business_galleries', v_business_galleries,
      'government_jobs', v_government_jobs,
      'government_schemes', v_government_schemes,
      'news_covers', v_news_covers,
      'news_galleries', v_news_galleries,
      'offers', v_offers,
      'owner_photos', v_owner_photos,
      'profile_avatars', v_profile_avatars,
      'sdk_approved_images', v_sdk_approved_images,
      'sdk_pending_paths', v_sdk_pending_paths,
      'site_settings', v_site_settings,
    'submission_payloads', v_submission_payloads,
      'submission_payloads', v_submission_payloads,
      'business_media_assets', v_media_assets,
      'business_image_change_requests', v_media_requests
    )
  );

  return jsonb_build_object(
    'ads', v_ads,
    'authority_profiles', v_authority_profiles,
    'business_products', v_business_products,
    'business_logos', v_business_logos,
    'business_covers', v_business_covers,
    'business_owner_photos', v_business_owner_photos,
    'business_galleries', v_business_galleries,
    'government_jobs', v_government_jobs,
    'government_schemes', v_government_schemes,
    'news_covers', v_news_covers,
    'news_galleries', v_news_galleries,
    'offers', v_offers,
    'owner_photos', v_owner_photos,
    'profile_avatars', v_profile_avatars,
    'sdk_approved_images', v_sdk_approved_images,
    'sdk_pending_paths', v_sdk_pending_paths,
    'site_settings', v_site_settings,
    'business_media_assets', v_media_assets,
    'business_image_change_requests', v_media_requests
  );
end
$function$;

revoke all on function public.purge_legacy_supabase_media_references(uuid) from public, anon, authenticated;
grant execute on function public.purge_legacy_supabase_media_references(uuid) to service_role;

commit;
