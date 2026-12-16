-- Persist a browser-generated claim reference so a lost HTTP response can be retried safely.
-- This key is writeable only by the trusted server-side claim Edge Function.
alter table public.owner_registration_requests
  add column if not exists claim_submission_key uuid;

create unique index if not exists owner_registration_claim_submission_key_uidx
  on public.owner_registration_requests (claim_submission_key)
  where claim_submission_key is not null;

drop policy if exists owner_registration_public_submit on public.owner_registration_requests;
create policy owner_registration_public_submit
  on public.owner_registration_requests
  for insert
  to anon, authenticated
  with check (
    status = 'pending'
    and reviewed_by is null
    and reviewed_at is null
    and admin_note is null
    and direct_auth_user_id is null
    and profile_photo_path is null
    and business_id is null
    and claim_submission_key is null
  );

comment on column public.owner_registration_requests.claim_submission_key is
  'Optional browser-generated idempotency reference for public business ownership claims; populated only by the trusted server-side claim function.';
