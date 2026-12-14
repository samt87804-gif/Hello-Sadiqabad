-- Count actionable items shown by each Admin review page, including the
-- secondary media/password/offer-poster queues, without counting linked media twice.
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
      (
        select count(*)
        from public.submissions s
        where s.type = 'new_business'
          and (
            s.status in ('new', 'in_review')
            or (
              s.status = 'done'
              and (
                exists (
                  select 1 from public.business_media_assets a
                  where a.submission_id = s.id
                    and a.status in ('pending_review', 'approved_pending_promotion')
                    and coalesce(a.storage_path, '') not like '%/product-submissions/%'
                )
                or exists (
                  select 1 from public.owner_registration_requests r
                  where r.submission_id = s.id
                    and (
                      (r.invitation_requested is true and r.invitation_status is distinct from 'sent')
                      or (r.direct_auth_user_id is not null and r.status in ('pending', 'processing'))
                    )
                )
              )
            )
          )
      )
      + (select count(*) from public.owner_password_change_requests where status = 'pending')
      + (
        select count(*)
        from public.business_media_assets a
        where a.status in ('pending_review', 'approved_pending_promotion', 'removal_requested')
          and coalesce(a.storage_path, '') not like '%/product-submissions/%'
          and not exists (
            select 1 from public.submissions s
            where s.id = a.submission_id
              and s.type = 'new_business'
              and (
                s.status in ('new', 'in_review')
                or (
                  s.status = 'done'
                  and (
                    exists (
                      select 1 from public.business_media_assets linked
                      where linked.submission_id = s.id
                        and linked.status in ('pending_review', 'approved_pending_promotion')
                        and coalesce(linked.storage_path, '') not like '%/product-submissions/%'
                    )
                    or exists (
                      select 1 from public.owner_registration_requests r
                      where r.submission_id = s.id
                        and (
                          (r.invitation_requested is true and r.invitation_status is distinct from 'sent')
                          or (r.direct_auth_user_id is not null and r.status in ('pending', 'processing'))
                        )
                    )
                  )
                )
              )
          )
      )
    ),
    'moderation_queue', (
      (select count(*) from public.reviews where status = 'pending')
      + (select count(*) from public.submissions
         where type is distinct from 'new_business' and status in ('new', 'in_review'))
      + (select count(*) from public.business_media_assets
         where media_field = 'offer' and status = 'pending_review')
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
