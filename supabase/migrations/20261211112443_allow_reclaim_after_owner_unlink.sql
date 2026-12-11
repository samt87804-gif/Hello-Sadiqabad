drop index if exists public.owner_registration_active_business_claim_uidx;

create unique index owner_registration_active_business_claim_uidx
  on public.owner_registration_requests (business_id)
  where business_id is not null
    and submission_id is null
    and status in ('pending', 'processing');

comment on index public.owner_registration_active_business_claim_uidx is
  'Prevents concurrent pending ownership claims for one business; an approved claim does not block a future claim if an Admin later unlinks that Owner.';
