begin;

create index if not exists business_media_assets_offer_business_fk_idx
  on public.business_media_assets(offer_id,business_id);

create policy business_media_cleanup_jobs_deny_client_access
  on public.business_media_cleanup_jobs
  for all to anon,authenticated
  using (false)
  with check (false);

commit;