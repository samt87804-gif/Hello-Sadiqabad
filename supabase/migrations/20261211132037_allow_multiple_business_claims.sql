-- Allow more than one applicant to submit an ownership claim for the same business.
-- The finalizer remains the atomic ownership gate (businesses.owner_id must still be NULL).
drop index if exists public.owner_registration_active_business_claim_uidx;
