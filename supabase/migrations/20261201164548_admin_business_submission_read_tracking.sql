-- Persist per-Admin read state for the Business Field Approval queue.
-- This is additive: it does not modify submissions or field-review decisions.
begin;

create table public.admin_business_submission_reads (
  user_id uuid not null references auth.users(id) on delete cascade,
  submission_id uuid not null references public.submissions(id) on delete cascade,
  read_at timestamptz,
  created_at timestamptz not null default now(),
  primary key (user_id, submission_id)
);

create index admin_business_submission_reads_submission_idx
  on public.admin_business_submission_reads(submission_id);

alter table public.admin_business_submission_reads enable row level security;

revoke all on public.admin_business_submission_reads from anon, authenticated;
grant select, insert, update on public.admin_business_submission_reads to authenticated;

create policy admin_business_submission_reads_select_own
  on public.admin_business_submission_reads
  for select to authenticated
  using (
    user_id = (select auth.uid())
    and (private.is_super_admin() or private.staff_has_permission('moderation.review'))
  );

create policy admin_business_submission_reads_insert_own
  on public.admin_business_submission_reads
  for insert to authenticated
  with check (
    user_id = (select auth.uid())
    and (private.is_super_admin() or private.staff_has_permission('moderation.review'))
  );

create policy admin_business_submission_reads_update_own
  on public.admin_business_submission_reads
  for update to authenticated
  using (
    user_id = (select auth.uid())
    and (private.is_super_admin() or private.staff_has_permission('moderation.review'))
  )
  with check (
    user_id = (select auth.uid())
    and (private.is_super_admin() or private.staff_has_permission('moderation.review'))
  );

-- Backfill only evidence-backed reads: an Admin who has already recorded a
-- field decision necessarily opened that request. Historical opens without a
-- field decision cannot be inferred and remain unread.
insert into public.admin_business_submission_reads(user_id, submission_id, read_at)
select
  reviewed_by,
  submission_id,
  max(coalesce(reviewed_at, updated_at, created_at))
from public.business_field_reviews
where reviewed_by is not null
group by reviewed_by, submission_id
on conflict (user_id, submission_id) do nothing;

commit;
