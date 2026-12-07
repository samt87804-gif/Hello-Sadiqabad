create or replace function private.guard_business_product_photo_urls()
returns trigger language plpgsql set search_path=''
as $function$
begin
 if tg_op='INSERT' then
  if cardinality(coalesce(new.photo_urls,'{}'::text[]))>0
     and current_user not in ('service_role','postgres','supabase_admin') then
   raise exception 'Product photo URLs can only be set by the approved media workflow' using errcode='42501';
  end if;
 elsif new.photo_urls is distinct from old.photo_urls
    and current_user not in ('service_role','postgres','supabase_admin') then
  raise exception 'Product photo URLs can only be changed by the approved media workflow' using errcode='42501';
 end if;
 return new;
end
$function$;
revoke all on function private.guard_business_product_photo_urls() from public,anon,authenticated;
drop trigger if exists business_products_guard_photo_urls on public.business_products;
create trigger business_products_guard_photo_urls
before insert or update of photo_urls on public.business_products
for each row execute function private.guard_business_product_photo_urls();