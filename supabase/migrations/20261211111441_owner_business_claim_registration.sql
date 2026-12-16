alter table public.owner_registration_requests
  add column if not exists profile_photo_path text;

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conrelid = 'public.owner_registration_requests'::regclass
      and conname = 'owner_registration_profile_photo_path_check'
  ) then
    alter table public.owner_registration_requests
      add constraint owner_registration_profile_photo_path_check
      check (
        profile_photo_path is null
        or (
          business_id is not null
          and direct_auth_user_id is not null
          and profile_photo_path ~* '^owner-registration-photos/[0-9a-f-]{36}/[0-9a-f-]{36}\.webp$'
        )
      );
  end if;
end
$$;

create unique index if not exists owner_registration_active_business_claim_uidx
  on public.owner_registration_requests (business_id)
  where business_id is not null
    and submission_id is null
    and status in ('pending', 'processing', 'approved');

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
  );

comment on column public.owner_registration_requests.profile_photo_path is
  'Private R2 profile-photo object for a public business ownership claim; promoted into the Admin-managed owner profile only after approval.';
