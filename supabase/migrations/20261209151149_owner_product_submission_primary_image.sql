-- Phase 1: secure submission-scoped product primary images with one Admin decision.
begin;
CREATE OR REPLACE FUNCTION private.submit_owner_content_request(p_business_id uuid, p_type text, p_payload jsonb)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare v_owner uuid; v_action text; v_id uuid; v_services_en text[]; v_services_ur text[];
 v_name text; v_price numeric; v_image text; v_valid_from date; v_valid_to date; v_sort_order integer; v_is_active boolean;
 v_variant jsonb; v_variant_id uuid; v_variant_name text; v_variant_name_ur text;
 v_variant_price numeric; v_variant_sort_order integer; v_variant_count integer := 0;
 v_variant_ids uuid[] := '{}'::uuid[]; v_variant_names text[] := '{}'::text[];
 v_max_products integer := 0; v_active_products integer := 0; v_pending_products integer := 0;
 v_existing_request uuid; v_existing_payload jsonb; v_existing_status text;
begin
 if auth.uid() is null then raise exception 'Authentication required' using errcode='42501'; end if;
 if p_type not in ('owner_product','owner_service','owner_offer') then raise exception 'Unsupported owner content type'; end if;
 if p_payload is null or jsonb_typeof(p_payload)<>'object' or pg_column_size(p_payload)>8192 then raise exception 'Invalid or oversized content request'; end if;
 select b.owner_id into v_owner from public.businesses b where b.id=p_business_id for update;
 if not found or v_owner is distinct from auth.uid() then raise exception 'You do not own this business' using errcode='42501'; end if;
 v_action:=coalesce(p_payload->>'action','upsert');
 if coalesce((p_payload->>'primary_image_required')::boolean,false) then
  if p_type<>'owner_product' or v_action<>'upsert' or (p_payload ? 'id')
   or p_payload->>'new_product_id' is distinct from p_payload->>'request_key'
   or p_payload->>'request_key' !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$' then
   raise exception 'Invalid primary product image request';
  end if;
 end if;

 -- Reserve capacity for active new-product requests while holding the business lock.
 if p_type='owner_product' and v_action='upsert' and not (p_payload ? 'id') then
  if nullif(p_payload->>'request_key','') is not null then
   if (p_payload->>'request_key') !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$' then
    raise exception 'Invalid product request key';
   end if;
   select s.id,s.payload,s.status into v_existing_request,v_existing_payload,v_existing_status
   from public.submissions s
   where s.business_id=p_business_id and s.submitted_by=auth.uid()
    and s.type='owner_product'
    and s.payload->>'request_key'=p_payload->>'request_key'
   limit 1;
   if v_existing_request is not null then
    if v_existing_status='rejected' then
     raise exception 'This product request was rejected. Start a new request if you want to submit it again';
    end if;
    if v_existing_status='done' then return v_existing_request; end if;
    if v_existing_status not in ('new','in_review') then
     raise exception 'This product request is no longer editable';
    end if;
    if v_existing_payload-ARRAY['request_key','id','image_url','primary_image_asset_id','primary_image_public_path']::text[]
       is distinct from p_payload-'request_key' then
     raise exception 'Product request key has already been used for different product details';
    end if;
    return v_existing_request;
   end if;
  end if;

  if coalesce((p_payload->>'is_active')::boolean,true) then
   select coalesce(nullif(p.limits->>'products','')::integer,0) into v_max_products
   from public.plans p where p.code=private.effective_plan(p_business_id) and p.is_active=true;
   v_max_products:=coalesce(v_max_products,0);
   select count(*)::integer into v_active_products from public.business_products bp
   where bp.business_id=p_business_id and bp.is_active;
   select count(*)::integer into v_pending_products from public.submissions s
   where s.business_id=p_business_id and s.type='owner_product'
    and s.status in ('new','in_review')
    and coalesce(s.payload->>'action','upsert')='upsert'
    and coalesce(s.payload->>'id','')=''
    and coalesce((s.payload->>'is_active')::boolean,true);
   if v_max_products<=0 or v_active_products+v_pending_products>=v_max_products then
    raise exception 'Your current plan allows up to % active products. Hide an active product or wait for a pending product request to be resolved before adding another.',
      v_max_products using errcode='23514';
   end if;
  end if;
 end if;
 if p_type='owner_product' then
  if v_action not in ('upsert','delete') then raise exception 'Invalid product action'; end if;
  if p_payload ? 'id' then
   begin v_id:=(p_payload->>'id')::uuid; exception when others then raise exception 'Invalid product ID'; end;
   if not exists(select 1 from public.business_products where id=v_id and business_id=p_business_id) then raise exception 'Product not found for this business'; end if;
  end if;
  if v_action='upsert' then
   v_name:=btrim(coalesce(p_payload->>'name_en',''));
   if char_length(v_name)<2 or char_length(v_name)>120 then raise exception 'Product name must be 2–120 characters'; end if;
   if coalesce(p_payload->>'name_ur','')<>'' and char_length(p_payload->>'name_ur')>120 then raise exception 'Urdu product name is too long'; end if;
   if coalesce(p_payload->>'description_en','')<>'' and char_length(p_payload->>'description_en')>1000 then raise exception 'Product description is too long'; end if;
   if coalesce(p_payload->>'description_ur','')<>'' and char_length(p_payload->>'description_ur')>1000 then raise exception 'Urdu product description is too long'; end if;
   if coalesce(p_payload->>'meta_title_en','')<>'' and char_length(p_payload->>'meta_title_en')>120 then raise exception 'Product SEO title must be 120 characters or fewer'; end if;
   if coalesce(p_payload->>'meta_description_en','')<>'' and char_length(p_payload->>'meta_description_en')>160 then raise exception 'Product SEO description must be 160 characters or fewer'; end if;
   if nullif(p_payload->>'price','') is not null then begin v_price:=(p_payload->>'price')::numeric; exception when others then raise exception 'Invalid product price'; end; if v_price<0 then raise exception 'Product price cannot be negative'; end if; end if;
   if nullif(p_payload->>'sort_order','') is not null then begin v_sort_order:=(p_payload->>'sort_order')::integer; exception when others then raise exception 'Invalid product sort order'; end; end if;
   if nullif(p_payload->>'is_active','') is not null then begin v_is_active:=(p_payload->>'is_active')::boolean; exception when others then raise exception 'Invalid product visibility'; end; end if;
   if v_id is null then
    if nullif(btrim(p_payload->>'image_url'),'') is not null then raise exception 'Product images are managed by Admin'; end if;
   elsif (p_payload->>'image_url') is distinct from (select image_url from public.business_products where id=v_id and business_id=p_business_id) then
    raise exception 'Product images are managed by Admin';
   end if;
   if p_payload ? 'variants' then
    if jsonb_typeof(p_payload->'variants') is distinct from 'array' then raise exception 'Product variants must be an array'; end if;
    if jsonb_array_length(p_payload->'variants') > 30 then raise exception 'A product can have at most 30 variants'; end if;
    v_variant_ids := '{}'::uuid[]; v_variant_names := '{}'::text[]; v_variant_count := 0;
    for v_variant in select value from jsonb_array_elements(p_payload->'variants') as items(value) loop
     v_variant_count := v_variant_count + 1;
     if jsonb_typeof(v_variant) <> 'object' then raise exception 'Invalid product variant'; end if;
     if exists(select 1 from jsonb_object_keys(v_variant) as keys(key) where key not in ('id','name_en','name_ur','price_override','is_active','sort_order')) then raise exception 'Unsupported product variant field'; end if;
     v_variant_name := btrim(coalesce(v_variant->>'name_en',''));
     if char_length(v_variant_name)<1 or char_length(v_variant_name)>80 then raise exception 'Variant name must be 1–80 characters'; end if;
     if lower(v_variant_name)=any(v_variant_names) then raise exception 'Variant names must be unique within a product'; end if;
     v_variant_names := array_append(v_variant_names,lower(v_variant_name));
     if v_variant ? 'name_ur' and jsonb_typeof(v_variant->'name_ur') not in ('string','null') then raise exception 'Invalid Urdu variant name'; end if;
     v_variant_name_ur := nullif(btrim(v_variant->>'name_ur'),'');
     if char_length(coalesce(v_variant_name_ur,''))>80 then raise exception 'Urdu variant name is too long'; end if;
     if v_variant ? 'price_override' and jsonb_typeof(v_variant->'price_override') not in ('number','null') then raise exception 'Variant price must be a number or null'; end if;
     if nullif(v_variant->>'price_override','') is not null then
      begin v_variant_price := (v_variant->>'price_override')::numeric; exception when others then raise exception 'Invalid variant price'; end;
      if v_variant_price<0 then raise exception 'Variant price cannot be negative'; end if;
     end if;
     if v_variant ? 'is_active' and jsonb_typeof(v_variant->'is_active') not in ('boolean','null') then raise exception 'Invalid variant visibility'; end if;
     if v_variant ? 'sort_order' and jsonb_typeof(v_variant->'sort_order') not in ('number','null') then raise exception 'Invalid variant sort order'; end if;
     if nullif(v_variant->>'sort_order','') is not null then
      begin v_variant_sort_order := (v_variant->>'sort_order')::integer; exception when others then raise exception 'Invalid variant sort order'; end;
      if v_variant_sort_order<0 then raise exception 'Variant sort order cannot be negative'; end if;
     end if;
     if nullif(v_variant->>'id','') is not null then
      if v_id is null then raise exception 'New products cannot reference existing variants'; end if;
      begin v_variant_id := (v_variant->>'id')::uuid; exception when others then raise exception 'Invalid variant ID'; end;
      if not exists(select 1 from public.business_product_variants where id=v_variant_id and product_id=v_id and business_id=p_business_id) then raise exception 'Variant does not belong to this product'; end if;
      if v_variant_id=any(v_variant_ids) then raise exception 'Duplicate variant ID'; end if;
      v_variant_ids := array_append(v_variant_ids,v_variant_id);
     end if;
    end loop;
   end if;
  end if;
 elsif p_type='owner_offer' then
  if v_action not in ('upsert','delete') then raise exception 'Invalid offer action'; end if;
  if p_payload ? 'id' then
   begin v_id:=(p_payload->>'id')::uuid; exception when others then raise exception 'Invalid offer ID'; end;
   if not exists(select 1 from public.offers where id=v_id and business_id=p_business_id) then raise exception 'Offer not found for this business'; end if;
  end if;
  if v_action='upsert' then
   if char_length(btrim(coalesce(p_payload->>'title','')))<2 or char_length(btrim(coalesce(p_payload->>'title','')))>160 then raise exception 'Offer title must be 2–160 characters'; end if;
   if coalesce(p_payload->>'description','')<>'' and char_length(p_payload->>'description')>1500 then raise exception 'Offer description is too long'; end if;
   if v_id is null then
    if nullif(btrim(p_payload->>'image_url'),'') is not null then raise exception 'Offer images are managed by Admin'; end if;
   elsif (p_payload->>'image_url') is distinct from (select image_url from public.offers where id=v_id and business_id=p_business_id) then
    raise exception 'Offer images are managed by Admin';
   end if;
   begin v_valid_from:=(p_payload->>'valid_from')::date; v_valid_to:=(p_payload->>'valid_to')::date; exception when others then raise exception 'Offer dates are invalid'; end;
   if v_valid_to<v_valid_from then raise exception 'Offer end date must be on or after start date'; end if;
   if coalesce(p_payload->>'status','active') not in ('active','paused') then raise exception 'Invalid offer status'; end if;
  end if;
 elsif p_type='owner_service' then
  if v_action<>'upsert' then raise exception 'Invalid service request action'; end if;
  if jsonb_typeof(p_payload->'services_en') is distinct from 'array' or jsonb_typeof(p_payload->'services_ur') is distinct from 'array' then raise exception 'Service lists must be arrays'; end if;
  select coalesce(array_agg(btrim(value) order by ord),'{}'::text[]) into v_services_en from jsonb_array_elements_text(p_payload->'services_en') with ordinality as x(value,ord) where btrim(value)<>'';
  select coalesce(array_agg(btrim(value) order by ord),'{}'::text[]) into v_services_ur from jsonb_array_elements_text(p_payload->'services_ur') with ordinality as x(value,ord) where btrim(value)<>'';
  if cardinality(v_services_en)>2 or cardinality(v_services_ur)>2 then raise exception 'A maximum of two services is allowed'; end if;
  if exists(select 1 from unnest(v_services_en||v_services_ur) s where char_length(s)>100) then raise exception 'Service names must be 100 characters or fewer'; end if;
 end if;
 if exists (
  select 1 from public.submissions s
  where s.business_id=p_business_id and s.submitted_by=auth.uid()
   and s.type=p_type and s.status in ('new','in_review')
   and (
    p_type='owner_service'
    or (
     p_type='owner_product' and (
      (v_action='upsert' and v_id is null and (
       (nullif(p_payload->>'request_key','') is not null and s.payload->>'request_key'=p_payload->>'request_key')
       or (nullif(p_payload->>'request_key','') is null and coalesce(s.payload->>'id','')='')
      ))
      or ((v_id is not null or v_action='delete')
       and coalesce(s.payload->>'id','')=coalesce(p_payload->>'id',''))
     )
    )
    or (p_type='owner_offer'
     and coalesce(s.payload->>'id','')=coalesce(p_payload->>'id',''))
   )
 ) then
  raise exception 'A similar request is already awaiting Admin review';
 end if;
 insert into public.submissions(type,business_id,payload,submitted_by,status,created_at,updated_at)
 values(p_type,p_business_id,p_payload,auth.uid(),'new',now(),now()) returning id into v_id;
 return v_id;
end
$function$
;
-- Submission-scoped primary product images: one Owner request and one Admin decision.
alter table public.business_media_assets drop constraint if exists business_media_assets_product_link_check;
alter table public.business_media_assets add constraint business_media_assets_product_link_check
 check ((media_field='product' and (product_id is not null or (submission_id is not null and status='pending_review') or status in ('rejected','unpublished'))) or (media_field<>'product' and product_id is null));

create unique index if not exists business_media_assets_product_submission_unique_idx
 on public.business_media_assets(submission_id)
 where media_field='product' and submission_id is not null
 and status in ('pending_review','approved_pending_promotion','approved_published','removal_requested');

create or replace function private.request_business_product_submission_photo(
 p_business_id uuid,p_submission_id uuid,p_storage_path text,p_mime_type text,p_file_size_bytes bigint
) returns uuid language plpgsql security definer set search_path=''
as $function$
declare
 v_owner uuid; v_status text; v_payload jsonb; v_asset_id uuid; v_existing_path text;
 v_plan text; v_product_limit integer; v_capability_count integer;
begin
 if auth.uid() is null then raise exception 'Authentication required' using errcode='42501'; end if;
 if p_mime_type<>'image/webp' or p_file_size_bytes<=0 or p_file_size_bytes>5242880 then
  raise exception 'Primary product image must be compressed WebP and no larger than 5 MB';
 end if;
 select owner_id,status into v_owner,v_status from public.businesses where id=p_business_id for update;
 if not found or v_owner is distinct from auth.uid() then raise exception 'You can only upload images for your own business' using errcode='42501'; end if;
 if v_status<>'published' then raise exception 'Only published businesses can submit product images'; end if;
 select payload into v_payload from public.submissions
 where id=p_submission_id and business_id=p_business_id and submitted_by=auth.uid()
  and type='owner_product' and status in ('new','in_review') for update;
 if not found then raise exception 'Pending product request not found'; end if;
 if coalesce((v_payload->>'primary_image_required')::boolean,false) is not true
  or v_payload->>'new_product_id' is distinct from v_payload->>'request_key'
  or v_payload->>'request_key' !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$' then
  raise exception 'This product request is not awaiting a primary image';
 end if;
 v_plan:=private.effective_plan(p_business_id);
 select coalesce(nullif(limits->>'products','')::integer,0) into v_product_limit
 from public.plans where code=v_plan and is_active=true;
 if coalesce(v_product_limit,0)<=0 then raise exception 'Product catalogue is not included in the current plan'; end if;
 if p_storage_path !~ ('^r2-business/owners/'||auth.uid()::text||'/'||p_business_id::text||
  '/product-submissions/'||p_submission_id::text||'/[0-9a-f-]{36}[.]webp$') then
  raise exception 'Invalid private primary product image path';
 end if;
 select id,storage_path into v_asset_id,v_existing_path from public.business_media_assets
 where submission_id=p_submission_id and media_field='product'
  and status in ('pending_review','approved_pending_promotion','approved_published','removal_requested') for update;
 if found then
  if v_existing_path=p_storage_path then return v_asset_id; end if;
  raise exception 'A primary image is already attached to this product request';
 end if;
 select count(*) into v_capability_count from public.r2_media_capabilities c
 where c.operation='upload' and c.bucket_scope='private' and c.object_key=p_storage_path
  and c.content_type=p_mime_type and c.expected_size_bytes=p_file_size_bytes and c.created_by=auth.uid()
  and c.metadata->>'workflow'='owner_business_product_submission'
  and c.metadata->>'business_id'=p_business_id::text and c.metadata->>'submission_id'=p_submission_id::text
  and c.consumed_at is not null and c.created_at>=now()-interval '10 minutes';
 if v_capability_count<>1 then raise exception 'Uploaded primary product image could not be verified'; end if;
 insert into public.business_media_assets(business_id,submission_id,uploader_id,media_field,bucket_id,storage_path,mime_type,file_size_bytes,status)
 values(p_business_id,p_submission_id,auth.uid(),'product','sadiqabad-media-private',p_storage_path,p_mime_type,p_file_size_bytes,'pending_review')
 returning id into v_asset_id;
 return v_asset_id;
end
$function$;
revoke all on function private.request_business_product_submission_photo(uuid,uuid,text,text,bigint) from public,anon;
grant execute on function private.request_business_product_submission_photo(uuid,uuid,text,text,bigint) to authenticated;

create or replace function public.request_business_product_submission_photo(
 p_business_id uuid,p_submission_id uuid,p_storage_path text,p_mime_type text,p_file_size_bytes bigint
) returns uuid language sql security invoker set search_path=''
as $function$ select private.request_business_product_submission_photo(p_business_id,p_submission_id,p_storage_path,p_mime_type,p_file_size_bytes) $function$;
revoke all on function public.request_business_product_submission_photo(uuid,uuid,text,text,bigint) from public,anon;
grant execute on function public.request_business_product_submission_photo(uuid,uuid,text,text,bigint) to authenticated;

create or replace function private.link_owner_product_submission_primary_image()
returns trigger language plpgsql security definer set search_path=''
as $function$
declare v_asset public.business_media_assets%rowtype; v_product_id uuid; v_expected_url text; v_expected_path text;
begin
 if new.type<>'owner_product' or old.status not in ('new','in_review') or new.status not in ('done','rejected')
  or coalesce((new.payload->>'primary_image_required')::boolean,false) is not true then return new; end if;
 select * into v_asset from public.business_media_assets where submission_id=new.id and media_field='product' for update;
 if new.status='rejected' then
  if found then
   if v_asset.status<>'pending_review' then raise exception 'Primary product image is not in a rejectable state'; end if;
   update public.business_media_assets set status='rejected',reviewed_by=auth.uid(),reviewed_at=now(),admin_note=new.admin_note,updated_at=now() where id=v_asset.id;
   insert into public.audit_logs(actor_id,action,entity,entity_id,details)
   values(auth.uid(),'business_media.primary_product_image_rejected','business_media_assets',v_asset.id::text,jsonb_build_object('business_id',new.business_id,'submission_id',new.id));
  end if;
  return new;
 end if;
 if not found then raise exception 'Primary product image must be attached before approval'; end if;
 if v_asset.status<>'pending_review' or v_asset.product_id is not null then raise exception 'Primary product image is not awaiting approval'; end if;
 v_product_id:=nullif(new.payload->>'id','')::uuid;
 if v_product_id is null or v_product_id is distinct from nullif(new.payload->>'new_product_id','')::uuid
  or v_product_id is distinct from nullif(new.payload->>'request_key','')::uuid then
  raise exception 'Approved product ID does not match the reserved request ID';
 end if;
 v_expected_path:='businesses/'||new.business_id::text||'/products/'||v_product_id::text||'/'||v_asset.id::text||'.webp';
 v_expected_url:='https://media.hellosadiqabad.com/'||v_expected_path;
 if new.payload->>'primary_image_asset_id' is distinct from v_asset.id::text
  or new.payload->>'primary_image_public_path' is distinct from v_expected_path
  or new.payload->>'image_url' is distinct from v_expected_url then
  raise exception 'Primary product image publication reference is invalid';
 end if;
 if not exists(select 1 from public.business_products p where p.id=v_product_id and p.business_id=new.business_id and p.image_url=v_expected_url) then
  raise exception 'Approved product does not reference its primary image';
 end if;
 update public.business_media_assets set product_id=v_product_id,status='approved_published',reviewed_by=auth.uid(),
  reviewed_at=now(),admin_note=new.admin_note,updated_at=now() where id=v_asset.id and status='pending_review';
 if not found then raise exception 'Primary product image could not be finalized'; end if;
 insert into public.audit_logs(actor_id,action,entity,entity_id,details)
 values(auth.uid(),'business_media.primary_product_image_approved','business_media_assets',v_asset.id::text,
  jsonb_build_object('business_id',new.business_id,'submission_id',new.id,'product_id',v_product_id,'public_path',v_expected_path));
 return new;
end
$function$;
revoke all on function private.link_owner_product_submission_primary_image() from public,anon,authenticated;
drop trigger if exists zzzz_link_owner_product_submission_primary_image on public.submissions;
create trigger zzzz_link_owner_product_submission_primary_image after update of status on public.submissions
for each row execute function private.link_owner_product_submission_primary_image();

commit;
