-- Serialize combined Offer + poster decisions and make duplicate approvals idempotent.
-- Rollback: drop the two new RPCs and private lock table; restore the previous
-- private.approve_owner_offer_submission_with_poster definition from migration
-- 20261216085516_restrict_atomic_offer_poster_review_to_edge_service.sql.

create table private.offer_poster_review_locks (
  asset_id uuid primary key references public.business_media_assets(id) on delete cascade,
  actor_id uuid not null references public.profiles(id) on delete cascade,
  expires_at timestamptz not null,
  created_at timestamptz not null default now()
);
alter table private.offer_poster_review_locks enable row level security;
revoke all on table private.offer_poster_review_locks from public,anon,authenticated;
grant all on table private.offer_poster_review_locks to service_role;

create or replace function public.claim_owner_offer_poster_review(p_actor_id uuid,p_submission_id uuid,p_asset_id uuid)
returns boolean language plpgsql security definer set search_path=''
as $function$
declare v_actor_role text;v_actor_active boolean;v_claimed uuid;
begin
 if auth.role() is distinct from 'service_role' then raise exception 'Service role required' using errcode='42501';end if;
 select role,is_active into v_actor_role,v_actor_active from public.profiles where id=p_actor_id;
 if v_actor_active is not true or v_actor_role not in('super_admin','staff') then raise exception 'Permission denied' using errcode='42501';end if;
 perform set_config('request.jwt.claim.sub',p_actor_id::text,true);
 perform set_config('request.jwt.claim.role','authenticated',true);
 if not private.staff_has_permission('moderation.review') then raise exception 'Permission denied' using errcode='42501';end if;
 perform 1 from public.submissions s where s.id=p_submission_id and s.type='owner_offer' and s.status in('new','in_review') for update;
 if not found then return false;end if;
 perform 1 from public.business_media_assets a join public.submissions s on s.id=p_submission_id
  where a.id=p_asset_id and a.submission_id=s.id and a.business_id=s.business_id and a.uploader_id=s.submitted_by
   and a.media_field='offer' and a.offer_id is null and a.status='pending_review'
  for update of a;
 if not found then return false;end if;
 insert into private.offer_poster_review_locks(asset_id,actor_id,expires_at)
  values(p_asset_id,p_actor_id,now()+interval '5 minutes')
  on conflict(asset_id) do update set actor_id=excluded.actor_id,expires_at=excluded.expires_at,created_at=now()
   where private.offer_poster_review_locks.expires_at<=now()
  returning asset_id into v_claimed;
 return v_claimed is not null;
end
$function$;
revoke all on function public.claim_owner_offer_poster_review(uuid,uuid,uuid) from public,anon,authenticated;
grant execute on function public.claim_owner_offer_poster_review(uuid,uuid,uuid) to service_role;

create or replace function public.release_owner_offer_poster_review(p_actor_id uuid,p_asset_id uuid)
returns boolean language plpgsql security definer set search_path=''
as $function$
begin
 if auth.role() is distinct from 'service_role' then raise exception 'Service role required' using errcode='42501';end if;
 delete from private.offer_poster_review_locks where asset_id=p_asset_id and actor_id=p_actor_id;
 return found;
end
$function$;
revoke all on function public.release_owner_offer_poster_review(uuid,uuid) from public,anon,authenticated;
grant execute on function public.release_owner_offer_poster_review(uuid,uuid) to service_role;

create or replace function private.approve_owner_offer_submission_with_poster(
 p_actor_id uuid,p_submission_id uuid,p_asset_id uuid,p_action text,p_public_url text default null,p_admin_note text default null
) returns boolean language plpgsql security definer set search_path=''
as $function$
declare
 s public.submissions%rowtype;a public.business_media_assets%rowtype;v_offer_id uuid;v_business_status text;v_owner_id uuid;
 v_plan text;v_offer_limit integer;v_offer_feature boolean;v_existing_image text;v_expected_url text;v_note text:=nullif(btrim(p_admin_note),'');
 v_actor_role text;v_actor_active boolean;
begin
 if auth.role() is distinct from 'service_role' then raise exception 'Service role required' using errcode='42501';end if;
 select role,is_active into v_actor_role,v_actor_active from public.profiles where id=p_actor_id;
 if v_actor_active is not true or v_actor_role not in ('super_admin','staff') then raise exception 'Permission denied' using errcode='42501';end if;
 perform set_config('request.jwt.claim.sub',p_actor_id::text,true);
 perform set_config('request.jwt.claim.role','authenticated',true);
 if not private.staff_has_permission('moderation.review') then raise exception 'Permission denied' using errcode='42501';end if;
 if p_action not in('approve','reject') then raise exception 'Invalid offer decision';end if;
 if p_admin_note is not null and char_length(p_admin_note)>1000 then raise exception 'Admin note is too long';end if;
 select * into s from public.submissions where id=p_submission_id for update;
 if not found or s.type<>'owner_offer' then raise exception 'Pending Offer request not found';end if;
 begin v_offer_id:=(s.payload->>'id')::uuid;exception when others then raise exception 'Offer ID is invalid';end;
 v_expected_url:='https://media.hellosadiqabad.com/businesses/'||s.business_id::text||'/offers/'||v_offer_id::text||'/'||p_asset_id::text||'.webp';
 select * into a from public.business_media_assets where id=p_asset_id and media_field='offer' for update;
 if not found or a.submission_id is distinct from s.id or a.business_id is distinct from s.business_id or a.uploader_id is distinct from s.submitted_by then raise exception 'Offer poster does not belong to this request';end if;
 if p_action='approve' and s.status='done' and a.status='approved_published' and a.offer_id=v_offer_id and p_public_url=v_expected_url then return false;end if;
 if p_action='reject' and s.status='rejected' and a.status='unpublished' then return false;end if;
 if not exists(select 1 from private.offer_poster_review_locks l where l.asset_id=a.id and l.actor_id=p_actor_id and l.expires_at>now()) then
  raise exception 'Offer poster review lock is missing, expired, or owned by another request' using errcode='55P03';
 end if;
 if s.status not in('new','in_review') or a.status<>'pending_review' then raise exception 'Offer request or poster is no longer awaiting review';end if;
 if a.bucket_id<>'sadiqabad-media-private' or a.mime_type<>'image/webp' or a.file_size_bytes<=0 or a.file_size_bytes>5242880
  or a.storage_path !~ ('^r2-business/owners/'||s.submitted_by::text||'/'||s.business_id::text||'/offers/'||v_offer_id::text||'/[0-9a-f-]{36}[.]webp$') then raise exception 'Private Offer poster metadata is invalid';end if;
 if p_action='reject' then
  if p_public_url is not null then raise exception 'Rejected Offer poster must remain private';end if;
  update public.submissions set admin_note=v_note,updated_at=now() where id=s.id and status in('new','in_review');
  perform private.approve_submission(s.id,'reject');
  update public.business_media_assets set reviewed_by=p_actor_id,reviewed_at=now(),admin_note=v_note,updated_at=now()
   where id=a.id and submission_id=s.id and status='unpublished';
  if not found then raise exception 'Offer poster rejection could not be finalized';end if;
  insert into public.audit_logs(actor_id,action,entity,entity_id,details)
   values(p_actor_id,'offer_media.rejected','business_media_assets',a.id::text,jsonb_build_object('submission_id',s.id,'business_id',s.business_id,'offer_id',v_offer_id,'admin_note',v_note));
  delete from private.offer_poster_review_locks where asset_id=a.id and actor_id=p_actor_id;
  return true;
 end if;
 if p_public_url is distinct from v_expected_url then raise exception 'Offer poster public URL is invalid';end if;
 if coalesce(s.payload->>'action','upsert')<>'upsert' then raise exception 'Only an Offer create/edit request can publish a poster';end if;
 select owner_id,status into v_owner_id,v_business_status from public.businesses where id=s.business_id for update;
 if v_business_status<>'published' or v_owner_id is distinct from s.submitted_by then raise exception 'Business must remain published and assigned to the submitting Owner';end if;
 v_plan:=private.effective_plan(s.business_id);
 select coalesce((limits->>'offers')::integer,0),coalesce((features->>'offers')::boolean,false) into v_offer_limit,v_offer_feature from public.plans where code=v_plan and is_active=true;
 if coalesce(v_offer_limit,0)<=0 or v_offer_feature is not true then raise exception 'Current plan does not include Offers and poster publication';end if;
 select image_url into v_existing_image from public.offers where id=v_offer_id and business_id=s.business_id for update;
 if found and v_existing_image is not null then raise exception 'This Offer already has a poster';end if;
 update public.submissions set payload=jsonb_set(s.payload,'{image_url}',to_jsonb(p_public_url),true),admin_note=v_note,updated_at=now()
  where id=s.id and status in('new','in_review');
 if not found then raise exception 'Offer request changed before approval';end if;
 perform private.approve_submission(s.id,'approve');
 update public.business_media_assets set status='approved_published',offer_id=v_offer_id,submission_id=null,
  reviewed_by=p_actor_id,reviewed_at=now(),admin_note=v_note,updated_at=now()
  where id=a.id and submission_id is null and offer_id=v_offer_id and status='pending_review';
 if not found then raise exception 'Offer and poster could not be finalized together';end if;
 insert into public.audit_logs(actor_id,action,entity,entity_id,details)
  values(p_actor_id,'offer_media.approved_published','business_media_assets',a.id::text,jsonb_build_object('submission_id',s.id,'business_id',s.business_id,'offer_id',v_offer_id,'public_url',p_public_url,'admin_note',v_note));
 delete from private.offer_poster_review_locks where asset_id=a.id and actor_id=p_actor_id;
 return true;
end
$function$;
revoke all on function private.approve_owner_offer_submission_with_poster(uuid,uuid,uuid,text,text,text) from public,anon,authenticated;
