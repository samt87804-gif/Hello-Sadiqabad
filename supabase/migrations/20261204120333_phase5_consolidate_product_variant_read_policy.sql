-- Consolidate authenticated product-variant reads into one permissive policy.
-- Public anonymous reads remain isolated to the public-only policy.
drop policy if exists business_product_variants_owner_read on public.business_product_variants;
drop policy if exists business_product_variants_public_read on public.business_product_variants;

create policy business_product_variants_public_read
on public.business_product_variants for select to anon
using (
 is_active and exists (
  select 1 from public.business_products bp
  join public.businesses b on b.id=bp.business_id
  join public.plans pl on pl.code=case
   when b.plan_expires_at is not null and b.plan_expires_at<now() then 'free'
   else b.plan_code end
  where bp.id=business_product_variants.product_id
   and bp.business_id=business_product_variants.business_id
   and bp.is_active and b.status='published'
   and coalesce(nullif(pl.limits->>'products','')::integer,0)>0
 )
);

create policy business_product_variants_authenticated_read
on public.business_product_variants for select to authenticated
using (
 (
  is_active and exists (
   select 1 from public.business_products bp
   join public.businesses b on b.id=bp.business_id
   join public.plans pl on pl.code=case
    when b.plan_expires_at is not null and b.plan_expires_at<now() then 'free'
    else b.plan_code end
   where bp.id=business_product_variants.product_id
    and bp.business_id=business_product_variants.business_id
    and bp.is_active and b.status='published'
    and coalesce(nullif(pl.limits->>'products','')::integer,0)>0
  )
 )
 or private.is_owner_of(business_id)
 or private.is_super_admin()
 or private.staff_has_permission('business.publish')
 or private.staff_has_permission('moderation.review')
);
