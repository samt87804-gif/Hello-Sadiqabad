-- Owner-approved Increment 3: immediate removal of optional business content.
-- New publication and edits remain subject to the existing Admin approval workflow.


create or replace function public.enforce_business_plan_limits()
returns trigger language plpgsql security definer set search_path=''
as $function$
declare plan_code text; limits jsonb; features jsonb; social_count int; website_changed boolean;
begin
  if current_setting('app.owner_content_removal', true) = 'true' then return new; end if;
  if tg_op='UPDATE'
     and (to_jsonb(new)-array['owner_id','claimed_at','updated_at','logo_url'])
         =(to_jsonb(old)-array['owner_id','claimed_at','updated_at','logo_url']) then return new; end if;
  if current_user='service_role' or coalesce(auth.role(),'')='service_role' then return new; end if;
  if auth.uid() is not null and (private.is_super_admin() or private.staff_has_permission('business.edit_own') or private.staff_has_permission('business.publish')) then return new; end if;
  plan_code:=case when new.plan_expires_at is not null and new.plan_expires_at<now() then 'free' else new.plan_code end;
  select p.limits,p.features into limits,features from public.plans p where p.code=plan_code;
  if limits is null then raise exception 'Business plan is not configured'; end if;
  if coalesce(array_length(new.gallery_urls,1),0)>coalesce((limits->>'max_photos')::int,0) then raise exception 'Your plan photo limit has been reached'; end if;
  if coalesce(array_length(new.video_urls,1),0)>coalesce((limits->>'max_videos')::int,0) then raise exception 'Your plan video limit has been reached'; end if;
  website_changed:=case when tg_op='INSERT' then new.website_url is not null else new.website_url is distinct from old.website_url end;
  if website_changed and new.website_url is not null and coalesce((features->>'website_url')::boolean,false)=false then raise exception 'Website links are available on Basic and Premium plans'; end if;
  social_count:=(case when website_changed and new.website_url is not null then 1 else 0 end)
    +(new.facebook_url is not null)::int+(new.instagram_url is not null)::int
    +(new.youtube_url is not null)::int+(new.tiktok_url is not null)::int;
  if social_count>coalesce((limits->>'social_links')::int,0) then raise exception 'Your plan social link limit has been reached'; end if;
  if new.whatsapp is not null and coalesce((features->>'whatsapp')::boolean,false)=false then raise exception 'WhatsApp is not included in your current plan'; end if;
  if new.cover_url is not null and coalesce((features->>'cover')::boolean,false)=false then raise exception 'Cover images are not included in your current plan'; end if;
  if coalesce(array_length(new.gallery_urls,1),0)>0 and coalesce((features->>'gallery')::boolean,false)=false then raise exception 'Photo galleries are not included in your current plan'; end if;
  if coalesce(array_length(new.video_urls,1),0)>0 and coalesce((features->>'videos')::boolean,false)=false then raise exception 'Videos are not included in your current plan'; end if;
  if social_count>0 and coalesce((features->>'social_links')::boolean,false)=false then raise exception 'Social links are not included in your current plan'; end if;
  return new;
end
$function$;

create or replace function private.owner_remove_optional_business_content(
 p_business_id uuid,p_field_key text,p_value text default null
) returns public.businesses
language plpgsql security definer set search_path=''
as $function$
declare
 v_business public.businesses%rowtype; v_updated public.businesses%rowtype;
 v_current_values text[]; v_next_values text[]; v_target_index bigint;
 v_removed_value text; v_pending record; v_pending_index bigint;
 v_pending_values jsonb; v_pending_request_updated boolean:=false;
begin
 if auth.uid() is null then raise exception 'Authentication required' using errcode='42501'; end if;
 if not exists(select 1 from public.profiles where id=auth.uid() and role='owner' and is_active=true) then
  raise exception 'An active Owner account is required' using errcode='42501';
 end if;
 if p_field_key not in ('services_en','services_ur','video_urls','facebook_url','instagram_url','youtube_url','tiktok_url') then
  raise exception 'This optional content field cannot be removed' using errcode='22023';
 end if;
 if p_field_key in ('services_en','services_ur') then
  if p_value is null or btrim(p_value)='' or char_length(p_value)>100 then raise exception 'Select a valid saved service entry' using errcode='22023'; end if;
 elsif p_field_key='video_urls' then
  if p_value is null or btrim(p_value)='' or char_length(p_value)>1000 then raise exception 'Select a valid saved video URL' using errcode='22023'; end if;
 elsif p_value is not null then
  raise exception 'Social link removal does not accept a replacement value' using errcode='22023';
 end if;

 if p_field_key in ('services_en','services_ur') then
  perform 1 from public.submissions s
  where s.business_id=p_business_id and s.submitted_by=auth.uid()
    and s.type='owner_service' and s.status in ('new','in_review')
  for update;
 end if;

 select * into v_business from public.businesses b where b.id=p_business_id for update;
 if not found or v_business.owner_id is distinct from auth.uid() then
  raise exception 'You do not own this business' using errcode='42501';
 end if;

 if p_field_key='services_en' then v_current_values:=v_business.services_en;
 elsif p_field_key='services_ur' then v_current_values:=v_business.services_ur;
 elsif p_field_key='video_urls' then v_current_values:=v_business.video_urls;
 else
  v_removed_value:=case p_field_key
   when 'facebook_url' then v_business.facebook_url
   when 'instagram_url' then v_business.instagram_url
   when 'youtube_url' then v_business.youtube_url
   when 'tiktok_url' then v_business.tiktok_url
   else null end;
  if v_removed_value is null then raise exception 'This saved optional content no longer exists' using errcode='P0002'; end if;
 end if;

 if p_field_key in ('services_en','services_ur','video_urls') then
  v_target_index:=array_position(v_current_values,p_value);
  if v_target_index is null then raise exception 'This saved optional content no longer exists' using errcode='P0002'; end if;
  v_removed_value:=v_current_values[v_target_index];
  select coalesce(array_agg(item.value order by item.ordinality) filter(where item.ordinality<>v_target_index),'{}'::text[])
  into v_next_values
  from unnest(v_current_values) with ordinality as item(value,ordinality);

  if p_field_key in ('services_en','services_ur') then
   for v_pending in
    select s.id,s.payload from public.submissions s
    where s.business_id=p_business_id and s.submitted_by=auth.uid()
      and s.type='owner_service' and s.status in ('new','in_review')
    order by s.created_at,s.id for update
   loop
    if jsonb_typeof(v_pending.payload->p_field_key)='array' then
     select min(item.ordinality) into v_pending_index
     from jsonb_array_elements_text(v_pending.payload->p_field_key) with ordinality as item(value,ordinality)
     where item.value=p_value;
     if v_pending_index is not null then
      select coalesce(jsonb_agg(to_jsonb(item.value) order by item.ordinality) filter(where item.ordinality<>v_pending_index),'[]'::jsonb)
      into v_pending_values
      from jsonb_array_elements_text(v_pending.payload->p_field_key) with ordinality as item(value,ordinality);
      update public.submissions
      set payload=jsonb_set(v_pending.payload,array[p_field_key],v_pending_values,true),updated_at=now()
      where id=v_pending.id;
      v_pending_request_updated:=true;
     end if;
    end if;
   end loop;
  end if;
 end if;

 perform set_config('app.owner_content_removal','true',true);
 perform set_config('app.approving_submission','true',true);
 update public.businesses
 set services_en=case when p_field_key='services_en' then v_next_values else services_en end,
     services_ur=case when p_field_key='services_ur' then v_next_values else services_ur end,
     video_urls=case when p_field_key='video_urls' then v_next_values else video_urls end,
     facebook_url=case when p_field_key='facebook_url' then null else facebook_url end,
     instagram_url=case when p_field_key='instagram_url' then null else instagram_url end,
     youtube_url=case when p_field_key='youtube_url' then null else youtube_url end,
     tiktok_url=case when p_field_key='tiktok_url' then null else tiktok_url end,
     updated_at=now()
 where id=p_business_id returning * into v_updated;

 insert into public.audit_logs(actor_id,action,entity,entity_id,details)
 values(auth.uid(),'owner.optional_content_deleted','businesses',p_business_id::text,
  jsonb_build_object('field_key',p_field_key,'removed_value',v_removed_value,
    'pending_owner_service_request_updated',v_pending_request_updated));
 return v_updated;
end
$function$;

revoke all on function private.owner_remove_optional_business_content(uuid,text,text) from public,anon;
grant execute on function private.owner_remove_optional_business_content(uuid,text,text) to authenticated;

create or replace function public.owner_remove_optional_business_content(
 p_business_id uuid,p_field_key text,p_value text default null
) returns public.businesses
language sql security invoker set search_path=''
as $function$ select private.owner_remove_optional_business_content(p_business_id,p_field_key,p_value) $function$;

revoke all on function public.owner_remove_optional_business_content(uuid,text,text) from public,anon;
grant execute on function public.owner_remove_optional_business_content(uuid,text,text) to authenticated;
