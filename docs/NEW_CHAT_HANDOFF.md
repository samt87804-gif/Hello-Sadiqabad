## Public Business Profile — Phase 2 quick facts — current checkpoint — 8 December 2026

- Owner confirmed all manual tests for the previous mobile navigation visual polish passed on 8 December 2026; Phase 1 navigation increments are manually accepted.
- Current Phase 2 implementation adds a bilingual first-glance summary for PKT open status, available category/area, validated primary phone and verified address fields. Missing facts are omitted rather than guessed.
- The existing Directions action now appears in the quick-facts area; duplicate desktop and mobile Directions controls were removed. The existing safe URL builder and directions event tracking are reused.
- Existing Call/WhatsApp validation and effective-plan gating, contact information, map, rating, public data contract, SEO and offline behavior are preserved.
- Regression coverage added in `scripts/business-profile-mobile-ux.test.mjs`.
- Application implementation commit: `1b3798e80ec168bd23790701e5f26a3f4492ddb8`; final regression-test commit: `62f89ede480d5f26d635593caaf3bc01e5df443b`.
- GitHub CI run `48103239042` (run #2886) passed TypeScript, automated tests, production build, dependency advisory gate and Supabase Edge Function type-check for exact final verification commit `62f89ede480d5f26d635593caaf3bc01e5df443b`.
- Cloudflare Pages deployment `40eb354d-a0ef-4d80-a0f7-253d151a1a2b` succeeded for that exact commit and assigned canonical alias `https://hellosadiqabad.com`.
- Documentation evidence commits: feature plan `31604befb8d1ee175e9bc7ada36b685a44d66724`; roadmap `781b9546d31c8425248dbdd5ca9c3c06977b5846`.
- Owner manual acceptance for Phase 2 remains pending.
- Active plan: `docs/PUBLIC_BUSINESS_PROFILE_UX_PLAN.md`.
- Next step: verify the final documentation commit's CI/Pages deployment, then provide the Owner with English/Urdu, complete/incomplete listing, long-name and narrow-screen manual checks.

---

## Public Business Profile UI/UX — initial release checkpoint — 8 December 2026

- Owner approved the roadmap and directed work to start with Phase 1 Public Business Profile.
- Read-only audit completed against latest main. Existing profile already supports bilingual identity, verification, hours, products, active offers, services, gallery/videos, reviews, contact actions, map/location, sharing/favourites, public Owner profile, offline snapshot and SEO metadata/schema.
- Initial UI increment adds top-level in-page navigation to available profile sections and anchor targets; it also gates the desktop Call Now action on existing Pakistani phone validation. No database/RLS/Auth/plan/business-record/media changes.
- Store payment methods are not displayed: the public BusinessRow contract does not include a business payment-method field, and Store checkout configuration's public visibility has not been approved/verified for this profile use.
- Active plan: `docs/PUBLIC_BUSINESS_PROFILE_UX_PLAN.md`. Remaining profile hierarchy, device testing, performance and Owner manual acceptance are tracked there.
- Baseline before this work: main commit `56cd4d29e631d33ea1e40345d551198bc446b908`; GitHub CI run `48025513214` passed; exact-commit Cloudflare Pages production deployment `4338afd9-3390-4b11-8087-1f3e2980ac84` succeeded and canonical alias was assigned.
- Final verification: GitHub CI run `48072164898` passed all jobs for main commit `6ec2030a929824fc14e5db49e8ab4177c34a85ff`; exact-commit Cloudflare Pages deployment `1b2b2a79-4a91-4678-947a-05e48a9fc5c4` succeeded with canonical alias `https://hellosadiqabad.com`. Automated checks are passed; production UI and Owner manual acceptance are still pending.
- Runtime could not resolve github.com for a local clone, so no separate local command run is claimed. Exact-commit GitHub CI passed all required jobs and Pages production deployment succeeded. Production browser/device and Owner manual acceptance remain pending.

---

## Owner Premium Free Trial — implementation checkpoint — 8 December 2026

- Owner confirmed lifetime policy: one approved trial per Owner account, for exactly one selected business; rejected applications do not consume the trial.
- Live Supabase migrations `20261207204026_owner_premium_free_trial`, `20261207204103_guard_premium_trial_submission_workflow`, `20261207204653_premium_trial_pending_owner_unique_guard` and `20261207204831_premium_trial_finance_metrics_and_action_guard` applied.
- Database foundation includes private RLS-protected trial ledger, server-validated Owner request RPC, moderation-authorized Admin review RPC, one-time Owner uniqueness, immutable trial identity/period, submission insert/update guards, notifications/audit events and a 15-minute expiry-status job.
- Approval activates Premium only for the selected published Free business for one calendar month. Existing effective-plan expiry behavior falls back to Free without deleting saved data.
- Paid Premium request/payment verification remains separate; verified paid period starts after the trial expiry. Free trial approval creates no Finance receipt and trial-only access is excluded from paid Finance subscription counts. Guest Checkout remains locked.
- Owner Plan & Payment and Admin Moderation Queue UI are deployed. Automated CI and Pages deployment pass on commit `c1b0e2418e4fdad7cb1bac033dce465dfb8f2765`; Owner manual acceptance remains pending.
- No real Owner/business/trial request or Finance/payment record was created for testing.
- Feature plan: `docs/OWNER_PREMIUM_FREE_TRIAL_PLAN.md`.

---

## Current handoff — Owner Premium UI and offer poster fixes (8 December 2026)

- Owner confirmed all previously supplied Premium Free Trial manual tests passed. The lifetime-one-trial-per-Owner rule and paid-upgrade path remain in force.
- Latest source commit: `d8ed88192641388478cf02b42ad30d085da223a0` on `main` (Admin private poster previews are loaded in batches of four and the review queue has an explicit Refresh action).
- GitHub CI run `47930111977` passed both jobs: TypeScript, automated tests, production build, dependency advisory gate, SDK Jobs syntax check and Supabase Edge Function type-check.
- Exact-commit Cloudflare Pages production deployment `ba41e0e0-1d82-4eda-9e06-0de84ce421d6` succeeded and the canonical alias `https://hellosadiqabad.com` is assigned.
- Supabase migration `20261207213924_owner_offer_preapproval_poster_upload` applied. `create-business-media-upload` deployed as version 11; JWT verification remains enabled.
- Implemented: Products loads plan limits; Premium Analytics has KPIs/chart/search terms/daily breakdown/CSV; Owner can select a poster during Offer creation; Admin → Moderation Queue → Offer Posters reviews and publishes it after the parent Offer is approved.
- Next required step: Owner/Admin manual acceptance for Products, Analytics, offer poster upload, parent offer approval/rejection, poster approve/reject and private cleanup.
- Analytics note: the live `owner_dashboard_stats` RPC currently returns an empty `top_search_terms` array because existing search logs do not attribute a query to an individual business. The UI intentionally shows a truthful empty state; no search terms are fabricated. Per-business search-term attribution remains a separate future increment.
- Relevant docs: `docs/OWNER_DASHBOARD_ANALYTICS_REPORTS_PLAN.md`, `docs/PHASE_5_ADVANCED_OFFERS_AND_PRODUCT_LINKING_PLAN.md`, `docs/OWNER_PORTAL_AUDIT_AND_IMPROVEMENT_PLAN.md`, `docs/OWNER_PLAN_PAYMENT_ACCEPTANCE_CHECKLIST.md`.
