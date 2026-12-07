alter table public.business_media_assets drop constraint if exists business_media_assets_offer_link_check;
alter table public.business_media_assets add constraint business_media_assets_offer_link_check
check((media_field='offer' and business_id is not null and product_id is null and
 (offer_id is not null or submission_id is not null or status in('rejected','unpublished')))
 or(media_field<>'offer' and offer_id is null));
create unique index if not exists business_media_assets_offer_submission_unique_idx on public.business_media_assets(submission_id)
where media_field='offer' and submission_id is not null and status in('pending_review','approved_pending_promotion','approved_published','removal_requested');

create or replace function private.request_business_offer_poster(p_business_id uuid,p_offer_id uuid,p_storage_path text,p_mime_type text,p_file_size_bytes bigint)
returns uuid language plpgsql security definer set search_path=''
as $function$
declare v_owner uuid;v_business_status text;v_plan text;v_offer_limit integer;v_offer_features boolean;v_offer_status text;v_offer_image text;
v_submission_id uuid;v_asset_count integer;v_asset_id uuid;v_capability_count integer;
begin
 if auth.uid() is null then raise exception 'Authentication required' using errcode='42501';end if;
 if p_mime_type<>'image/webp' or p_file_size_bytes<=0 or p_file_size_bytes>5242880 then raise exception 'Offer poster must be compressed WebP and no larger than 5 MB';end if;
 select owner_id,status into v_owner,v_business_status from public.businesses where id=p_business_id for update;
 if v_owner is distinct from auth.uid() then raise exception 'You can only upload posters for your own business' using errcode='42501';end if;
 if v_business_status<>'published' then raise exception 'Only published businesses can upload offer posters';end if;
 select status,image_url into v_offer_status,v_offer_image from public.offers where id=p_offer_id and business_id=p_business_id for update;
 if found then
  if v_offer_status not in('active','paused') then raise exception 'An approved offer belonging to this business is required';end if;
  if v_offer_image is not null then raise exception 'This offer already has a poster';end if;
 else
  select s.id into v_submission_id from public.submissions s where s.type='owner_offer' and s.business_id=p_business_id and s.submitted_by=auth.uid()
   and s.status in('new','in_review') and s.payload->>'id'=p_offer_id::text and coalesce(s.payload->>'action','upsert')='upsert' for update;
  if v_submission_id is null then raise exception 'A pending offer request belonging to this business is required';end if;
 end if;
 v_plan:=private.effective_plan(p_business_id);
 select coalesce((limits->>'offers')::integer,0),coalesce((features->>'offers')::boolean,false) into v_offer_limit,v_offer_features
 from public.plans where code=v_plan and is_active=true;
 if coalesce(v_offer_limit,0)<=0 or coalesce(v_offer_features,false) is not true then raise exception 'Offer posters require an active Premium plan';end if;
 select count(*)::integer into v_asset_count from public.business_media_assets where media_field='offer'
  and status in('pending_review','approved_pending_promotion','approved_published','removal_requested')
  and((v_submission_id is not null and submission_id=v_submission_id)or(v_submission_id is null and offer_id=p_offer_id));
 if v_asset_count>=1 then raise exception 'This offer already has a poster request or published poster';end if;
 if p_storage_path !~('^r2-business/owners/'||auth.uid()::text||'/'||p_business_id::text||'/offers/'||p_offer_id::text||'/[0-9a-f-]{36}[.]webp$') then raise exception 'Invalid private offer-poster path';end if;
 select count(*) into v_capability_count from public.r2_media_capabilities c where c.operation='upload' and c.bucket_scope='private'
  and c.object_key=p_storage_path and c.content_type=p_mime_type and c.expected_size_bytes=p_file_size_bytes and c.created_by=auth.uid()
  and c.metadata->>'workflow'='owner_business_offer_poster' and c.metadata->>'business_id'=p_business_id::text
  and c.metadata->>'offer_id'=p_offer_id::text and c.metadata->>'media_field'='offer' and c.consumed_at is not null and c.created_at>=now()-interval '10 minutes';
 if v_capability_count<>1 then raise exception 'Uploaded private offer poster could not be verified';end if;
 insert into public.business_media_assets(submission_id,business_id,offer_id,uploader_id,media_field,bucket_id,storage_path,mime_type,file_size_bytes)
 values(v_submission_id,p_business_id,case when v_submission_id is null then p_offer_id else null end,auth.uid(),'offer','sadiqabad-media-private',p_storage_path,p_mime_type,p_file_size_bytes)
 returning id into v_asset_id;return v_asset_id;
end
$function$;
revoke all on function private.request_business_offer_poster(uuid,uuid,text,text,bigint) from public,anon;
grant execute on function private.request_business_offer_poster(uuid,uuid,text,text,bigint) to authenticated;
create or replace function public.request_business_offer_poster(p_business_id uuid,p_offer_id uuid,p_storage_path text,p_mime_type text,p_file_size_bytes bigint)
returns uuid language sql security invoker set search_path='' as $function$
select private.request_business_offer_poster(p_business_id,p_offer_id,p_storage_path,p_mime_type,p_file_size_bytes)
$function$;
revoke all on function public.request_business_offer_poster(uuid,uuid,text,text,bigint) from public,anon;
grant execute on function public.request_business_offer_poster(uuid,uuid,text,text,bigint) to authenticated;

create or replace function private.link_owner_offer_submission_poster()
returns trigger language plpgsql security definer set search_path=''
as $function$
declare v_offer_id uuid;a public.business_media_assets%rowtype;v_public_key text;
begin
 if new.type<>'owner_offer' or old.status not in('new','in_review') or new.status not in('done','rejected')
  or current_setting('app.approving_submission',true) is distinct from 'true' then return new;end if;
 if not private.staff_has_permission('moderation.review') then raise exception 'Permission denied' using errcode='42501';end if;
 begin v_offer_id:=(new.payload->>'id')::uuid;exception when others then raise exception 'Offer ID is invalid';end;
 if new.status='done' then
  if not exists(select 1 from public.offers o where o.id=v_offer_id and o.business_id=new.business_id) then raise exception 'Approved offer record could not be found';end if;
  update public.business_media_assets set offer_id=v_offer_id,submission_id=null,updated_at=now()
   where submission_id=new.id and business_id=new.business_id and media_field='offer' and status='pending_review';
 else
  for a in select * from public.business_media_assets where submission_id=new.id and business_id=new.business_id and media_field='offer' and status='pending_review' for update loop
   update public.business_media_assets set status='unpublished',updated_at=now() where id=a.id;
   v_public_key:='businesses/'||new.business_id::text||'/offers/'||v_offer_id::text||'/'||a.id::text||'.webp';
   insert into public.business_media_cleanup_jobs(asset_id,business_id,media_field,private_bucket_id,private_storage_path,public_storage_backend,public_object_key,status,next_attempt_at)
   values(a.id,a.business_id,'offer',a.bucket_id,a.storage_path,case when a.bucket_id='sadiqabad-media-private' then 'r2' when a.bucket_id='hs-pending-business-media' then 'supabase' else null end,v_public_key,'pending',now())
   on conflict(asset_id) do nothing;
  end loop;
 end if;return new;
end
$function$;
revoke all on function private.link_owner_offer_submission_poster() from public,anon,authenticated;
drop trigger if exists zzz_link_owner_offer_submission_poster on public.submissions;
create trigger zzz_link_owner_offer_submission_poster after update of status on public.submissions for each row execute function private.link_owner_offer_submission_poster();
