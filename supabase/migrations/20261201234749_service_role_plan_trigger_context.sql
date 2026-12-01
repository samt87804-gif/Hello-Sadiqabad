begin;

-- The plan trigger is SECURITY DEFINER so current_user is its owner (postgres),
-- not the calling PostgREST role. Preserve the existing service-role bypass by
-- checking the signed JWT role claim as well; ordinary authenticated clients
-- cannot forge this claim.
create or replace function public.enforce_business_plan_limits()
returns trigger
language plpgsql
security definer
set search_path=''
as $function$
declare
  plan_code text;
  limits jsonb;
  features jsonb;
  social_count int;
  website_changed boolean;
begin
  if tg_op='UPDATE'
     and (to_jsonb(new)-array['owner_id','claimed_at','updated_at','logo_url'])
         =(to_jsonb(old)-array['owner_id','claimed_at','updated_at','logo_url']) then
    return new;
  end if;

  if current_user='service_role' or coalesce(auth.role(),'')='service_role' then
    return new;
  end if;

  if auth.uid() is not null and (
    private.is_super_admin()
    or private.staff_has_permission('business.edit_own')
    or private.staff_has_permission('business.publish')
  ) then
    return new;
  end if;

  plan_code:=case
    when new.plan_expires_at is not null and new.plan_expires_at<now() then 'free'
    else new.plan_code
  end;
  select p.limits,p.features into limits,features
  from public.plans p where p.code=plan_code;
  if limits is null then raise exception 'Business plan is not configured'; end if;
  if coalesce(array_length(new.gallery_urls,1),0)>coalesce((limits->>'max_photos')::int,0) then raise exception 'Your plan photo limit has been reached'; end if;
  if coalesce(array_length(new.video_urls,1),0)>coalesce((limits->>'max_videos')::int,0) then raise exception 'Your plan video limit has been reached'; end if;

  website_changed:=case when tg_op='INSERT' then new.website_url is not null else new.website_url is distinct from old.website_url end;
  if website_changed and new.website_url is not null and coalesce((features->>'website_url')::boolean,false)=false then raise exception 'Website links are available on Basic and Premium plans'; end if;
  social_count:=(case when website_changed and new.website_url is not null then 1 else 0 end)
    +(new.facebook_url is not null)::int
    +(new.instagram_url is not null)::int
    +(new.youtube_url is not null)::int
    +(new.tiktok_url is not null)::int;
  if social_count>coalesce((limits->>'social_links')::int,0) then raise exception 'Your plan social link limit has been reached'; end if;
  if new.whatsapp is not null and coalesce((features->>'whatsapp')::boolean,false)=false then raise exception 'WhatsApp is not included in your current plan'; end if;
  if new.cover_url is not null and coalesce((features->>'cover')::boolean,false)=false then raise exception 'Cover images are not included in your current plan'; end if;
  if coalesce(array_length(new.gallery_urls,1),0)>0 and coalesce((features->>'gallery')::boolean,false)=false then raise exception 'Photo galleries are not included in your current plan'; end if;
  if coalesce(array_length(new.video_urls,1),0)>0 and coalesce((features->>'videos')::boolean,false)=false then raise exception 'Videos are not included in your current plan'; end if;
  if social_count>0 and coalesce((features->>'social_links')::boolean,false)=false then raise exception 'Social links are not included in your current plan'; end if;

  return new;
end
$function$;

commit;
