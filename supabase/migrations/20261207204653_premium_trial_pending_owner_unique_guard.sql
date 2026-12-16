-- Prevent concurrent pending trial requests for the same Owner account.
begin;
create unique index if not exists submissions_one_pending_premium_trial_per_owner
on public.submissions(submitted_by)
where type='premium_trial_request'
  and status in ('new','in_review')
  and submitted_by is not null;
commit;