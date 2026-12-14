-- Keep Admin sidebar badges aligned with the actual queues.
-- Business Field Approval and Moderation Queue must not count the same
-- new-business submissions in both badges.
create or replace function public.admin_dashboard_counts()
returns jsonb
language sql
stable
set search_path to ''
as $function$
  select jsonb_build_object(
    'pending_businesses', (select count(*) from public.businesses where status = 'pending_approval'),
    'pending_reviews', (select count(*) from public.reviews where status = 'pending'),
    'new_submissions', (select count(*) from public.submissions where status in ('new', 'in_review')),
    'business_field_approvals', (
      select count(*) from public.submissions
      where type = 'new_business' and status in ('new', 'in_review')
    ),
    'moderation_queue', (
      (select count(*) from public.reviews where status = 'pending') +
      (select count(*) from public.submissions
       where type is distinct from 'new_business' and status in ('new', 'in_review'))
    ),
    'open_leads', (select count(*) from public.leads where status in ('new', 'contacted', 'interested')),
    'expiring_plans', (select count(*) from public.businesses where plan_expires_at between now() and now() + interval '30 days'),
    'published_businesses', (select count(*) from public.businesses where status = 'published')
  )
  where private.is_super_admin()
     or private.staff_has_permission('business.create')
     or private.staff_has_permission('moderation.review')
     or private.staff_has_permission('support.read')
$function$;
