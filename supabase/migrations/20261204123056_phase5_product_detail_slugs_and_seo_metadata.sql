begin;
alter table public.business_products
 add column if not exists slug text,
 add column if not exists meta_title_en text,
 add column if not exists meta_description_en text;

update public.business_products
set slug = left(coalesce(nullif(trim(both '-' from regexp_replace(lower(coalesce(name_en,'')),'[^a-z0-9]+','-','g')),''),'product'),96)
 || '-' || substr(replace(id::text,'-',''),1,8)
where slug is null or btrim(slug)='';

alter table public.business_products alter column slug set not null;
alter table public.business_products
 add constraint business_products_slug_format_check
 check (char_length(slug) between 10 and 120 and slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$');
alter table public.business_products
 add constraint business_products_meta_title_length_check
 check (meta_title_en is null or char_length(meta_title_en)<=120);
alter table public.business_products
 add constraint business_products_meta_description_length_check
 check (meta_description_en is null or char_length(meta_description_en)<=160);
create unique index if not exists business_products_slug_uidx on public.business_products(slug);

create or replace function private.generate_business_product_slug()
returns trigger language plpgsql set search_path=''
as $function$
declare v_base text;
begin
 if tg_op='UPDATE' then
  if new.slug is distinct from old.slug then
   raise exception 'Product URL slug is permanent and cannot be changed' using errcode='42501';
  end if;
  return new;
 end if;
 v_base:=trim(both '-' from regexp_replace(lower(btrim(coalesce(new.name_en,''))),'[^a-z0-9]+','-','g'));
 if v_base='' then v_base:='product'; end if;
 new.slug:=left(v_base,96)||'-'||substr(replace(new.id::text,'-',''),1,8);
 return new;
end
$function$;
revoke all on function private.generate_business_product_slug() from public,anon,authenticated;
drop trigger if exists business_products_generate_slug on public.business_products;
create trigger business_products_generate_slug
before insert or update of slug on public.business_products
for each row execute function private.generate_business_product_slug();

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
begin
 if auth.uid() is null then raise exception 'Authentication required' using errcode='42501'; end if;
 if p_type not in ('owner_product','owner_service','owner_offer') then raise exception 'Unsupported owner content type'; end if;
 if p_payload is null or jsonb_typeof(p_payload)<>'object' or pg_column_size(p_payload)>8192 then raise exception 'Invalid or oversized content request'; end if;
 select b.owner_id into v_owner from public.businesses b where b.id=p_business_id for update;
 if not found or v_owner is distinct from auth.uid() then raise exception 'You do not own this business' using errcode='42501'; end if;
 v_action:=coalesce(p_payload->>'action','upsert');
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
 if exists(select 1 from public.submissions s where s.business_id=p_business_id and s.submitted_by=auth.uid()
  and s.type=p_type and s.status in ('new','in_review')
  and (p_type='owner_service' or coalesce(s.payload->>'id','')=coalesce(p_payload->>'id',''))) then
  raise exception 'A similar request is already awaiting Admin review';
 end if;
 insert into public.submissions(type,business_id,payload,submitted_by,status,created_at,updated_at)
 values(p_type,p_business_id,p_payload,auth.uid(),'new',now(),now()) returning id into v_id;
 return v_id;
end
$function$
;

CREATE OR REPLACE FUNCTION private.approve_submission(p_submission_id uuid, p_action text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  s public.submissions%rowtype;
  p jsonb;
  city uuid;
  new_id uuid;
  new_owner uuid;
  claim_owner uuid;
  v_content_id uuid;
  v_variant jsonb;
  v_variant_id uuid;
  v_variant_order integer;
begin
  if not private.staff_has_permission('moderation.review') then
    raise exception 'Permission denied';
  end if;
  if p_action not in ('approve','reject') then
    raise exception 'Invalid action';
  end if;

  select * into s from public.submissions where id=p_submission_id for update;
  if not found then raise exception 'Submission not found'; end if;
  p:=s.payload;
  perform set_config('app.approving_submission','true',true);

  if p_action='approve' then
    if s.type='new_business' then
      if s.submitted_by is not null then
        select id into new_owner from public.profiles
        where id=s.submitted_by and role='owner' and is_active;
        if new_owner is null then raise exception 'The submitter account is no longer an active owner account'; end if;
      end if;
      select id into city from public.cities where slug='sadiqabad';
      insert into public.businesses(
        city_id,owner_id,name_en,name_ur,slug,category_id,area_id,address_en,address_ur,
        phone_primary,whatsapp,description_en,description_ur,logo_url,cover_url,
        services_en,status,source,created_by,published_at
      )
      values(
        city,new_owner,coalesce(nullif(p->>'name_en',''),'New Sadiqabad Business'),p->>'name_ur',
        lower(regexp_replace(coalesce(nullif(p->>'name_en',''),'new-business'),'[^a-zA-Z0-9]+','-','g'))||'-'||substr(gen_random_uuid()::text,1,6),
        (p->>'category_id')::uuid,nullif(p->>'area_id','')::uuid,p->>'address_en',p->>'address_ur',
        coalesce(nullif(p->>'phone_primary',''),s.contact_phone),p->>'whatsapp',p->>'description_en',p->>'description_ur',
        null,null,
        case when jsonb_typeof(p->'services_en')='array' then array(select jsonb_array_elements_text(p->'services_en')) else '{}'::text[] end,
        'published','visitor_submission',auth.uid(),now()
      ) returning id into new_id;
      if new_owner is not null then
        insert into public.notifications(user_id,type,title_en,title_ur,body_en,body_ur,link_path,is_read,created_at)
        values(new_owner,'listing_status','Your business listing is approved','آپ کی کاروباری لسٹنگ منظور ہو گئی',
          'Your new business listing is now published and available in the Owner Portal.',
          'آپ کی نئی کاروباری لسٹنگ شائع ہو گئی ہے اور اب اونر پورٹل میں دستیاب ہے۔','/owner',false,now());
      end if;

    elsif s.type in('correction','phone_suggestion') and s.business_id is not null then
      update public.businesses
      set phone_primary=coalesce(nullif(p->>'phone_primary',''),phone_primary),
          address_en=coalesce(nullif(p->>'address_en',''),address_en),
          status=case when lower(coalesce(p->>'reason','')) like '%permanently closed%' then 'archived' else status end,
          updated_at=now()
      where id=s.business_id;

    elsif s.type='claim' and s.business_id is not null then
      if s.submitted_by is not null then
        select id into claim_owner from public.profiles
        where id=s.submitted_by and role='owner' and is_active;
        if claim_owner is null then raise exception 'The claimant account is no longer an active owner account'; end if;
        update public.businesses
        set owner_id=claim_owner,claimed_at=now(),is_verified=true,
            owner_name=coalesce(nullif(p->>'owner_name',''),owner_name),updated_at=now()
        where id=s.business_id and (owner_id is null or owner_id=claim_owner);
        if not found then raise exception 'This business is already assigned to another owner; manual review is required'; end if;
        insert into public.notifications(user_id,type,title_en,title_ur,body_en,body_ur,link_path,is_read,created_at)
        values(claim_owner,'claim','Business claim approved','کاروبار کی ملکیت منظور ہو گئی',
          'Your ownership claim has been approved. Your business is now available in the Owner Portal.',
          'آپ کی ملکیت کی درخواست منظور ہو گئی ہے۔ اب آپ کا کاروبار اونر پورٹل میں موجود ہے۔','/owner',false,now());
      else
        update public.businesses
        set claimed_at=now(),is_verified=true,
            owner_name=coalesce(nullif(p->>'owner_name',''),owner_name),updated_at=now()
        where id=s.business_id;
      end if;

    elsif s.type='report' and s.business_id is not null then
      update public.businesses
      set status=case when lower(coalesce(p->>'reason','')) like '%permanently closed%' then 'archived' else status end,
          updated_at=now()
      where id=s.business_id;

    elsif s.type='plan_upgrade' and s.business_id is not null then
      if p->>'requested_plan' in('basic','premium') then
        update public.businesses
        set plan_code=p->>'requested_plan',plan_expires_at=now()+interval '1 year',updated_at=now()
        where id=s.business_id;
      end if;

    elsif s.type in ('owner_product','owner_offer','owner_service') then
      if s.submitted_by is null or not exists(
        select 1 from public.businesses b
        where b.id=s.business_id and b.owner_id=s.submitted_by
      ) then
        raise exception 'The business is no longer assigned to the submitting owner';
      end if;

      if s.type='owner_product' then
        if coalesce(p->>'action','upsert')='delete' then
          delete from public.business_products
          where id=(p->>'id')::uuid and business_id=s.business_id;
          if not found then raise exception 'Product no longer exists'; end if;
        else
          v_content_id := coalesce(nullif(p->>'id','')::uuid,gen_random_uuid());
          insert into public.business_products(
            id,business_id,name_en,name_ur,description_en,description_ur,price,image_url,is_active,sort_order,
            meta_title_en,meta_description_en
          )
          values(
            v_content_id,s.business_id,btrim(p->>'name_en'),nullif(btrim(p->>'name_ur'),''),
            nullif(btrim(p->>'description_en'),''),nullif(btrim(p->>'description_ur'),''),
            nullif(p->>'price','')::numeric,nullif(btrim(p->>'image_url'),''),
            coalesce((p->>'is_active')::boolean,true),coalesce((p->>'sort_order')::integer,0),
            nullif(btrim(p->>'meta_title_en'),''),nullif(btrim(p->>'meta_description_en'),'')
          )
          on conflict(id) do update set
            name_en=excluded.name_en,name_ur=excluded.name_ur,
            description_en=excluded.description_en,description_ur=excluded.description_ur,
            price=excluded.price,image_url=excluded.image_url,is_active=excluded.is_active,
            sort_order=excluded.sort_order,meta_title_en=excluded.meta_title_en,
            meta_description_en=excluded.meta_description_en,updated_at=now()
          where public.business_products.business_id=s.business_id;
          if not found then raise exception 'Product could not be applied to this business'; end if;
          if p ? 'variants' then
            delete from public.business_product_variants v
            where v.product_id=v_content_id and v.business_id=s.business_id
              and not exists (select 1 from jsonb_array_elements(p->'variants') as requested(value)
                where nullif(requested.value->>'id','')::uuid=v.id);
            v_variant_order := 0;
            for v_variant in select value from jsonb_array_elements(p->'variants') as items(value) loop
              v_variant_id := coalesce(nullif(v_variant->>'id','')::uuid,gen_random_uuid());
              insert into public.business_product_variants(id,product_id,business_id,name_en,name_ur,price_override,is_active,sort_order)
              values(v_variant_id,v_content_id,s.business_id,btrim(v_variant->>'name_en'),
                nullif(btrim(v_variant->>'name_ur'),''),nullif(v_variant->>'price_override','')::numeric,
                coalesce((v_variant->>'is_active')::boolean,true),coalesce((v_variant->>'sort_order')::integer,v_variant_order))
              on conflict(id) do update set name_en=excluded.name_en,name_ur=excluded.name_ur,
                price_override=excluded.price_override,is_active=excluded.is_active,
                sort_order=excluded.sort_order,updated_at=now()
              where public.business_product_variants.product_id=v_content_id
                and public.business_product_variants.business_id=s.business_id;
              if not found then raise exception 'Variant could not be applied to this product'; end if;
              v_variant_order := v_variant_order + 1;
            end loop;
          end if;
        end if;

      elsif s.type='owner_offer' then
        if coalesce(p->>'action','upsert')='delete' then
          delete from public.offers where id=(p->>'id')::uuid and business_id=s.business_id;
          if not found then raise exception 'Offer no longer exists'; end if;
        else
          v_content_id := coalesce(nullif(p->>'id','')::uuid,gen_random_uuid());
          insert into public.offers(id,business_id,title,description,image_url,valid_from,valid_to,status)
          values(
            v_content_id,s.business_id,btrim(p->>'title'),nullif(btrim(p->>'description'),''),
            nullif(btrim(p->>'image_url'),''),(p->>'valid_from')::date,(p->>'valid_to')::date,
            coalesce(p->>'status','active')
          )
          on conflict(id) do update set
            title=excluded.title,description=excluded.description,image_url=excluded.image_url,
            valid_from=excluded.valid_from,valid_to=excluded.valid_to,status=excluded.status,updated_at=now()
          where public.offers.business_id=s.business_id;
          if not found then raise exception 'Offer could not be applied to this business'; end if;
        end if;

      elsif s.type='owner_service' then
        update public.businesses
        set services_en=case when jsonb_typeof(p->'services_en')='array'
              then array(select jsonb_array_elements_text(p->'services_en')) else '{}'::text[] end,
            services_ur=case when jsonb_typeof(p->'services_ur')='array'
              then array(select jsonb_array_elements_text(p->'services_ur')) else '{}'::text[] end,
            updated_at=now()
        where id=s.business_id;
      end if;

      insert into public.notifications(user_id,type,title_en,title_ur,body_en,body_ur,link_path,is_read,created_at)
      values(s.submitted_by,'general','Your content request was approved','آپ کی مواد کی درخواست منظور ہو گئی',
        'Your submitted business content has been approved and applied.',
        'آپ کا بھیجا گیا کاروباری مواد منظور کر کے لاگو کر دیا گیا ہے۔','/owner',false,now());
    end if;

    update public.submissions set status='done',updated_at=now() where id=p_submission_id;
  else
    update public.submissions set status='rejected',updated_at=now() where id=p_submission_id;
  end if;

  insert into public.audit_logs(actor_id,action,entity,entity_id,details)
  values(auth.uid(),'submission.'||p_action,'submissions',p_submission_id::text,
    jsonb_build_object('type',s.type,'business_id',s.business_id,'submitted_by',s.submitted_by));
end
$function$
;
commit;
