# Owner Premium Free Trial — Implementation Plan

**Date:** 8 December 2026  
**Status:** Production deployed on `c1b0e2418e4fdad7cb1bac033dce465dfb8f2765`; TypeScript, automated tests, production build and Cloudflare Pages deployment pass. Owner manual acceptance pending.

## Approved policy

- One approved Premium free trial per Owner account for its lifetime.
- One selected published Free business receives the trial.
- Rejected requests do not consume lifetime eligibility; one pending request per Owner at a time.
- Trial is optional. Owner submits the request and authorized Admin approves/rejects.
- Approval starts immediately using the database clock and expires at exactly `starts_at + interval '1 month'`.
- Premium includes all existing Premium entitlements, including Products. Store Orders use the existing Premium product/order checks; no separate trial entitlement is introduced.
- Existing paid Premium request and independent payment verification remain unchanged. If paid Premium is verified during a trial, the existing period-start calculation schedules the paid period after the trial expiry.
- No Finance receipt is generated for a free trial. Guest Checkout remains locked.
- Expiry changes effective access to Free; it does not delete or archive business, product, order, customer, expense, media or financial data.

## Database implementation

- `private.business_premium_trials` is the lifetime eligibility ledger: Owner primary key, unique business and submission, server start/expiry, approver and controlled status.
- RLS is enabled; anon, authenticated and service_role have no direct table privileges.
- `public.submit_premium_trial_request` derives Owner from `auth.uid()`, checks active Owner role, ownership, published business, Free effective plan, no previously approved trial and no pending request; applies rate limiting and audit logging.
- `public.review_premium_trial_request` requires `moderation.review`, rechecks business ownership/eligibility, records one calendar month, updates the existing business plan fields and sends an Owner notification/audit event.
- Submission guards ensure only the dedicated RPCs can create or change trial submissions; generic moderation cannot mark a trial approved.
- Existing `private.effective_plan` uses `businesses.plan_expires_at`, so expiry automatically returns the business to Free without a new entitlement path. A pg_cron job updates the trial audit status every 15 minutes.
- The paid plan workflow and Finance trigger remain separate; trial approval does not create a paid assignment or receipt. The Admin Finance dashboard excludes trial-only Premium from active paid-subscription and expiring-paid-subscription counts.

## Live migration evidence

- `20261207204026_owner_premium_free_trial` applied.
- `20261207204103_guard_premium_trial_submission_workflow` applied.
- `20261207204653_premium_trial_pending_owner_unique_guard` and `20261207204831_premium_trial_finance_metrics_and_action_guard` applied; a partial unique index prevents concurrent pending requests for one Owner account.
- RLS enabled; direct table SELECT privileges false for anon/authenticated/service_role.
- RPC grants: anon denied; authenticated EXECUTE allowed (authorization enforced inside each function).
- Expiry cron job `expire-business-premium-trials` scheduled every 15 minutes.
- No trial requests, Owner accounts, business records, paid assignments or Finance receipts were created for testing.

## Application changes

- Owner Plan & Payment displays optional trial request, pending/approved/rejected state, PKT start/expiry and lifetime usage.
- Admin Moderation Queue has a dedicated Premium Free Trials filter and dedicated approve/reject RPC actions.
- Paid Premium upgrade control remains available during trial; the existing verified payment workflow is used.

## Automated verification still required

- [x] TypeScript type-check and production build.
- [x] Added source-contract regression coverage in `src/lib/ownerPremiumTrial.test.ts` for lifetime uniqueness, server authorization, calendar-month expiry, private-table/submission guards, concurrency protection, paid-Finance exclusion and Owner/Admin RPC wiring; CI test suite passes.
- [ ] SQL rollback/adversarial checks for Owner ownership, non-Owner denial, published/Free eligibility, duplicate/pending/lifetime guard, Admin permission, generic status-write guard, exact month boundary, expiry fallback, no Finance receipt and cross-business isolation.
- [x] GitHub CI for exact commit `c1b0e2418e4fdad7cb1bac033dce465dfb8f2765` passes.
- [x] Exact Cloudflare Pages deployment for the same commit succeeds; canonical alias `https://hellosadiqabad.com` verified.
- [x] Production RPC permissions, cron schedule and private-table grants verified after release.

## Owner manual acceptance

Follow the Premium Free Trial section in `docs/OWNER_PLAN_PAYMENT_ACCEPTANCE_CHECKLIST.md`. Do not mark Owner acceptance passed until the Owner reports the tests passed.

## Owner manual acceptance checkpoint — 8 December 2026

- [x] Owner confirmed all Free Trial manual tests passed: request pending state, Admin approval/rejection, one-calendar-month Premium activation, selected-business isolation, Premium feature access, lifetime one-trial rule and paid-upgrade workflow.
- This confirmation applies to the Free Trial feature only; the later Products, Analytics and Offer Poster fixes still require their own manual acceptance.
