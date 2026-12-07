begin;

alter table public.business_products add column if not exists deleted_at timestamptz;
alter table public.offers add column if not exists deleted_at timestamptz;

create index if not exists business_products_owner_visible_idx
  on public.business_products (business_id, created_at desc)
  where deleted_at is null;
create index if not exists offers_owner_visible_idx
  on public.offers (business_id, created_at desc)
  where deleted_at is null;

create or replace function private.guard_owner_deleted_content()
returns trigger language plpgsql set search_path=''
as $function$
begin
  if old.deleted_at is not null then
    if new.deleted_at is null then
      raise exception 'Deleted content cannot be restored from the Owner Portal' using errcode='42501';
    end if;
    if tg_table_name='business_products' then
      if new.is_active then raise exception 'Deleted products cannot be reactivated' using errcode='42501'; end if;
      if (to_jsonb(new)-array['updated_at','photo_urls','image_url'])
         is distinct from (to_jsonb(old)-array['updated_at','photo_urls','image_url']) then
        raise exception 'Deleted product details are read-only' using errcode='42501';
      end if;
      if new.image_url is not null and new.image_url is distinct from old.image_url then
        raise exception 'Deleted product media can only be cleared' using errcode='42501';
      end if;
      if exists(select 1 from unnest(coalesce(new.photo_urls,'{}'::text[])) as item(url)
        where not (item.url=any(coalesce(old.photo_urls,'{}'::text[])))) then
        raise exception 'Deleted product photos cannot be republished' using errcode='42501';
      end if;
    elsif tg_table_name='offers' then
      if new.status<>'paused' then raise exception 'Deleted offers cannot be reactivated' using errcode='42501'; end if;
      if (to_jsonb(new)-array['updated_at','image_url'])
         is distinct from (to_jsonb(old)-array['updated_at','image_url']) then
        raise exception 'Deleted offer details are read-only' using errcode='42501';
      end if;
      if new.image_url is not null and new.image_url is distinct from old.image_url then
        raise exception 'Deleted offer media can only be cleared' using errcode='42501';
      end if;
    end if;
  end if;
  if new.deleted_at is not null then
    if tg_table_name='business_products' then new.is_active:=false;
    elsif tg_table_name='offers' then new.status:='paused';
    end if;
  end if;
  return new;
end
$function$;

drop trigger if exists business_products_guard_owner_deleted_content on public.business_products;
create trigger business_products_guard_owner_deleted_content before update on public.business_products
for each row execute function private.guard_owner_deleted_content();
drop trigger if exists offers_guard_owner_deleted_content on public.offers;
create trigger offers_guard_owner_deleted_content before update on public.offers
for each row execute function private.guard_owner_deleted_content();

create or replace function private.owner_delete_business_product(p_product_id uuid)
returns boolean language plpgsql security definer set search_path=''
as $function$
declare v_business_id uuid; v_name text; v_deleted_at timestamptz; v_actor uuid:=auth.uid();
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
  if v_deleted_at is not null then return false; end if;
  update public.business_products set is_active=false,deleted_at=clock_timestamp(),updated_at=clock_timestamp()
  where id=p_product_id and business_id=v_business_id;
  insert into public.audit_logs(actor_id,action,entity,entity_id,details)
  values(v_actor,'owner.product_deleted','business_products',p_product_id::text,
    jsonb_build_object('business_id',v_business_id,'name_en',v_name,'method','soft_delete'));
  return true;
end
$function$;

create or replace function public.owner_delete_business_product(p_product_id uuid)
returns boolean language sql set search_path=''
as $function$ select private.owner_delete_business_product(p_product_id) $function$;

revoke all on function private.owner_delete_business_product(uuid) from public,anon;
grant execute on function private.owner_delete_business_product(uuid) to authenticated;
revoke all on function public.owner_delete_business_product(uuid) from public,anon;
grant execute on function public.owner_delete_business_product(uuid) to authenticated;

create or replace function private.owner_delete_offer(p_offer_id uuid)
returns boolean language plpgsql security definer set search_path=''
as $function$
declare v_business_id uuid; v_title text; v_deleted_at timestamptz; v_actor uuid:=auth.uid();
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

create or replace function public.owner_delete_offer(p_offer_id uuid)
returns boolean language sql set search_path=''
as $function$ select private.owner_delete_offer(p_offer_id) $function$;

revoke all on function private.owner_delete_offer(uuid) from public,anon;
grant execute on function private.owner_delete_offer(uuid) to authenticated;
revoke all on function public.owner_delete_offer(uuid) from public,anon;
grant execute on function public.owner_delete_offer(uuid) to authenticated;

commit;
