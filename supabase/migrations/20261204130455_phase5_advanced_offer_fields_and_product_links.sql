
-- Phase 5: advanced offer details and same-business product links.
-- Additive only: existing offer rows, Owner requests and moderation history are preserved.

alter table public.offers
  add column if not exists discount_type text not null default 'none',
  add column if not exists discount_value numeric,
  add column if not exists terms_and_conditions text,
  add column if not exists meta_title_en text,
  add column if not exists meta_description_en text,
  add column if not exists slug text;

alter table public.offers
  drop constraint if exists offers_discount_type_check,
  add constraint offers_discount_type_check check (discount_type in ('none','percentage','fixed_amount')),
  drop constraint if exists offers_discount_value_check,
  add constraint offers_discount_value_check check (
    (discount_type = 'none' and discount_value is null)
    or (discount_type = 'percentage' and discount_value > 0 and discount_value <= 100)
    or (discount_type = 'fixed_amount' and discount_value > 0)
  ),
  drop constraint if exists offers_terms_length_check,
  add constraint offers_terms_length_check check (terms_and_conditions is null or char_length(terms_and_conditions) <= 2000),
  drop constraint if exists offers_meta_title_length_check,
  add constraint offers_meta_title_length_check check (meta_title_en is null or char_length(meta_title_en) <= 120),
  drop constraint if exists offers_meta_description_length_check,
  add constraint offers_meta_description_length_check check (meta_description_en is null or char_length(meta_description_en) <= 160);

create unique index if not exists offers_id_business_id_uidx on public.offers(id,business_id);
create unique index if not exists offers_slug_uidx on public.offers(slug) where slug is not null;

create table if not exists public.offer_products (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null,
  offer_id uuid not null,
  product_id uuid not null,
  sort_order integer not null default 0 check (sort_order >= 0),
  created_at timestamptz not null default now(),
  constraint offer_products_offer_business_fk foreign key (offer_id,business_id)
    references public.offers(id,business_id) on delete cascade,
  constraint offer_products_product_business_fk foreign key (product_id,business_id)
    references public.business_products(id,business_id) on delete cascade,
  constraint offer_products_offer_product_unique unique (offer_id,product_id)
);
create index if not exists offer_products_business_sort_idx on public.offer_products(business_id,offer_id,sort_order);
create index if not exists offer_products_product_idx on public.offer_products(product_id);

alter table public.offer_products enable row level security;
revoke all on table public.offer_products from anon,authenticated;
grant select on table public.offer_products to anon,authenticated;

drop policy if exists offer_products_public_read on public.offer_products;
create policy offer_products_public_read on public.offer_products for select to anon
using (exists (
  select 1 from public.offers o
  join public.businesses b on b.id=o.business_id
  join public.business_products bp on bp.id=offer_products.product_id and bp.business_id=offer_products.business_id
  join public.plans p on p.code=private.effective_plan(o.business_id)
  where o.id=offer_products.offer_id and o.business_id=offer_products.business_id
    and o.status='active'
    and o.valid_from <= (now() at time zone 'Asia/Karachi')::date
    and o.valid_to >= (now() at time zone 'Asia/Karachi')::date
    and b.status='published' and bp.is_active
    and coalesce(nullif(p.limits->>'products','')::integer,0)>0
));

drop policy if exists offer_products_authenticated_read on public.offer_products;
create policy offer_products_authenticated_read on public.offer_products for select to authenticated
using (
  private.is_owner_of(business_id) or private.is_super_admin()
  or private.staff_has_permission('moderation.review')
  or private.staff_has_permission('business.publish')
  or exists (
    select 1 from public.offers o
    join public.businesses b on b.id=o.business_id
    join public.business_products bp on bp.id=offer_products.product_id and bp.business_id=offer_products.business_id
    join public.plans p on p.code=private.effective_plan(o.business_id)
    where o.id=offer_products.offer_id and o.business_id=offer_products.business_id
      and o.status='active'
      and o.valid_from <= (now() at time zone 'Asia/Karachi')::date
      and o.valid_to >= (now() at time zone 'Asia/Karachi')::date
      and b.status='published' and bp.is_active
      and coalesce(nullif(p.limits->>'products','')::integer,0)>0
  )
);

create or replace function private.set_offer_slug()
returns trigger language plpgsql set search_path=''
as $function$
declare v_base text; v_suffix text;
begin
  if tg_op='UPDATE' and old.slug is not null then new.slug:=old.slug; return new; end if;
  if new.slug is null or btrim(new.slug)='' then
    v_base:=lower(regexp_replace(coalesce(new.title,''),'[^a-zA-Z0-9]+','-','g'));
    v_base:=trim(both '-' from v_base);
    if v_base='' then v_base:='offer'; end if;
    v_suffix:=substr(replace(coalesce(new.id,gen_random_uuid())::text,'-',''),1,8);
    new.slug:=trim(both '-' from left(v_base,100))||'-'||v_suffix;
  end if;
  return new;
end
$function$;
revoke all on function private.set_offer_slug() from public,anon,authenticated;
drop trigger if exists trg_set_offer_slug on public.offers;
create trigger trg_set_offer_slug before insert or update of title,slug on public.offers
for each row execute function private.set_offer_slug();
update public.offers set slug=null where slug is null;

create or replace function private.prepare_owner_offer_submission()
returns trigger language plpgsql security definer set search_path=''
as $function$
declare
  v_payload jsonb; v_action text; v_offer_id uuid; v_discount_type text;
  v_discount_value numeric; v_terms text; v_meta_title text; v_meta_description text;
  v_product_ids jsonb; v_product_count integer; v_valid_product_count integer; v_product_labels jsonb;
begin
  if new.type<>'owner_offer' then return new; end if;
  if new.submitted_by is null or new.submitted_by is distinct from auth.uid() then
    raise exception 'Owner identity could not be verified' using errcode='42501';
  end if;
  if not exists(select 1 from public.businesses b where b.id=new.business_id and b.owner_id=auth.uid()) then
    raise exception 'You do not own this business' using errcode='42501';
  end if;
  v_payload:=new.payload;
  v_action:=coalesce(v_payload->>'action','upsert');
  if v_action='delete' then return new; end if;
  if v_action<>'upsert' then raise exception 'Invalid offer action'; end if;

  if nullif(v_payload->>'id','') is null then
    v_offer_id:=gen_random_uuid();
    v_payload:=jsonb_set(v_payload,'{id}',to_jsonb(v_offer_id::text),true);
  else
    begin v_offer_id:=(v_payload->>'id')::uuid;
    exception when others then raise exception 'Invalid offer ID'; end;
    if not exists(select 1 from public.offers o where o.id=v_offer_id and o.business_id=new.business_id) then
      raise exception 'Offer not found for this business';
    end if;
  end if;

  v_discount_type:=coalesce(nullif(v_payload->>'discount_type',''),'none');
  if v_discount_type not in ('none','percentage','fixed_amount') then raise exception 'Invalid discount type'; end if;
  if nullif(v_payload->>'discount_value','') is null then
    v_discount_value:=null;
  else
    if jsonb_typeof(v_payload->'discount_value')<>'number' then raise exception 'Discount value must be a number'; end if;
    begin v_discount_value:=(v_payload->>'discount_value')::numeric;
    exception when others then raise exception 'Invalid discount value'; end;
  end if;
  if v_discount_type='none' and v_discount_value is not null then
    raise exception 'A discount value is not allowed when discount type is None';
  elsif v_discount_type='percentage' and (v_discount_value is null or v_discount_value<=0 or v_discount_value>100) then
    raise exception 'Percentage discount must be greater than 0 and no more than 100';
  elsif v_discount_type='fixed_amount' and (v_discount_value is null or v_discount_value<=0) then
    raise exception 'Fixed discount must be greater than zero';
  end if;

  v_terms:=nullif(btrim(coalesce(v_payload->>'terms_and_conditions','')),'');
  if char_length(coalesce(v_terms,''))>2000 then raise exception 'Offer terms must be 2000 characters or fewer'; end if;
  v_meta_title:=nullif(btrim(coalesce(v_payload->>'meta_title_en','')),'');
  v_meta_description:=nullif(btrim(coalesce(v_payload->>'meta_description_en','')),'');
  if char_length(coalesce(v_meta_title,''))>120 then raise exception 'Offer SEO title must be 120 characters or fewer'; end if;
  if char_length(coalesce(v_meta_description,''))>160 then raise exception 'Offer SEO description must be 160 characters or fewer'; end if;

  if v_payload ? 'product_ids' then
    v_product_ids:=v_payload->'product_ids';
    if jsonb_typeof(v_product_ids) is distinct from 'array' then raise exception 'Linked products must be an array'; end if;
  else
    select coalesce(jsonb_agg(op.product_id::text order by op.sort_order),'[]'::jsonb) into v_product_ids
    from public.offer_products op where op.offer_id=v_offer_id and op.business_id=new.business_id;
  end if;
  v_product_count:=jsonb_array_length(v_product_ids);
  if v_product_count>20 then raise exception 'An offer can link to at most 20 products'; end if;
  begin
    select count(distinct requested.value::uuid)::integer into v_valid_product_count
    from jsonb_array_elements_text(v_product_ids) requested(value)
    join public.business_products bp on bp.id=requested.value::uuid
      and bp.business_id=new.business_id and bp.is_active;
  exception when others then raise exception 'One or more linked product IDs are invalid'; end;
  if v_valid_product_count<>v_product_count then
    raise exception 'Every linked product must be active and belong to this business';
  end if;
  select coalesce(jsonb_agg(jsonb_build_object('id',bp.id,'name_en',bp.name_en) order by requested.ordinality),'[]'::jsonb)
    into v_product_labels
  from jsonb_array_elements_text(v_product_ids) with ordinality requested(value,ordinality)
  join public.business_products bp on bp.id=requested.value::uuid and bp.business_id=new.business_id;

  v_payload:=v_payload||jsonb_build_object(
    'id',v_offer_id::text,'discount_type',v_discount_type,'discount_value',v_discount_value,
    'terms_and_conditions',v_terms,'meta_title_en',v_meta_title,
    'meta_description_en',v_meta_description,'product_ids',v_product_ids,'product_labels',v_product_labels
  );
  new.payload:=v_payload;
  return new;
end
$function$;
revoke all on function private.prepare_owner_offer_submission() from public,anon,authenticated;
drop trigger if exists trg_prepare_owner_offer_submission on public.submissions;
create trigger trg_prepare_owner_offer_submission before insert on public.submissions
for each row execute function private.prepare_owner_offer_submission();

create or replace function private.sync_owner_offer_submission()
returns trigger language plpgsql security definer set search_path=''
as $function$
declare v_payload jsonb; v_offer_id uuid; v_product_count integer; v_valid_product_count integer;
begin
  if new.type<>'owner_offer' or new.status<>'done' or old.status not in ('new','in_review')
    or current_setting('app.approving_submission',true) is distinct from 'true' then return new; end if;
  if not private.staff_has_permission('moderation.review') then raise exception 'Permission denied' using errcode='42501'; end if;
  v_payload:=new.payload;
  if coalesce(v_payload->>'action','upsert')='delete' then return new; end if;
  begin v_offer_id:=(v_payload->>'id')::uuid;
  exception when others then raise exception 'Approved offer ID is invalid'; end;
  if not exists(select 1 from public.offers o where o.id=v_offer_id and o.business_id=new.business_id) then
    raise exception 'Approved offer record could not be found';
  end if;

  update public.offers
  set discount_type=coalesce(v_payload->>'discount_type','none'),
      discount_value=nullif(v_payload->>'discount_value','')::numeric,
      terms_and_conditions=nullif(btrim(v_payload->>'terms_and_conditions'),''),
      meta_title_en=nullif(btrim(v_payload->>'meta_title_en'),''),
      meta_description_en=nullif(btrim(v_payload->>'meta_description_en'),'')
  where id=v_offer_id and business_id=new.business_id;

  delete from public.offer_products where offer_id=v_offer_id and business_id=new.business_id;
  if jsonb_typeof(v_payload->'product_ids') is distinct from 'array' then raise exception 'Approved offer product list is invalid'; end if;
  v_product_count:=jsonb_array_length(v_payload->'product_ids');
  select count(distinct requested.value::uuid)::integer into v_valid_product_count
  from jsonb_array_elements_text(v_payload->'product_ids') with ordinality requested(value,ordinality)
  join public.business_products bp on bp.id=requested.value::uuid
    and bp.business_id=new.business_id and bp.is_active;
  if v_valid_product_count<>v_product_count then
    raise exception 'A linked product is no longer active or belongs to another business';
  end if;
  insert into public.offer_products(business_id,offer_id,product_id,sort_order)
  select new.business_id,v_offer_id,requested.value::uuid,(requested.ordinality-1)::integer
  from jsonb_array_elements_text(v_payload->'product_ids') with ordinality requested(value,ordinality);
  return new;
end
$function$;
revoke all on function private.sync_owner_offer_submission() from public,anon,authenticated;
drop trigger if exists trg_sync_owner_offer_submission on public.submissions;
create trigger trg_sync_owner_offer_submission after update of status on public.submissions
for each row execute function private.sync_owner_offer_submission();

create or replace function public.enforce_offer_plan_limit()
returns trigger language plpgsql set search_path=''
as $function$
declare
  max_offers integer;
  used_active integer;
  v_today date := (now() at time zone 'Asia/Karachi')::date;
  approval_context boolean := current_setting('app.approving_submission',true)='true';
begin
  if auth.uid() is not null and (private.is_super_admin() or private.staff_has_permission('tiers.manage')) then return new; end if;
  if not private.is_owner_of(new.business_id) and not approval_context then
    raise exception 'Only the business owner can manage offers' using errcode='42501';
  end if;
  perform 1 from public.businesses b where b.id=new.business_id for update;
  if new.status='active' and new.valid_from<=v_today and new.valid_to>=v_today then
    select coalesce((p.limits->>'offers')::integer,0) into max_offers
    from public.plans p where p.code=private.effective_plan(new.business_id);
    select count(*)::integer into used_active from public.offers o
    where o.business_id=new.business_id
      and o.id<>coalesce(new.id,'00000000-0000-0000-0000-000000000000'::uuid)
      and o.status='active' and o.valid_from<=v_today and o.valid_to>=v_today;
    if used_active>=coalesce(max_offers,0) then
      raise exception 'The business plan active offer limit has been reached' using errcode='23514';
    end if;
  end if;
  return new;
end
$function$;
