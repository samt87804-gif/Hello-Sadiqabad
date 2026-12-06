# Admin Finance & Direct Plan Assignment — Active Implementation Plan

**Status:** Original Admin Finance & Direct Plan Assignment Phases A–F are implemented, tested and deployed; Owner manual acceptance remains pending. Follow-on Owner Financial Profile, Payment History and audited receipt correction work is tracked separately in [docs/OWNER_FINANCIAL_PROFILE_AND_PAYMENT_HISTORY_PLAN.md](OWNER_FINANCIAL_PROFILE_AND_PAYMENT_HISTORY_PLAN.md), with its manual checklist at [docs/OWNER_FINANCIAL_PROFILE_ACCEPTANCE_CHECKLIST.md](OWNER_FINANCIAL_PROFILE_ACCEPTANCE_CHECKLIST.md). This document remains the acceptance source for the original direct plan-assignment workflow.

## Phase 4 yearly and Admin-configured monthly installment extension — 4 December 2026

- Owner Portal plan page compares Free/Basic/Premium entitlements from live plan limits/features and supports Monthly/Yearly selection.
- Yearly Owner request collects the approved 40% initial payment only; Admin independently verifies the transaction before activating the 12-month plan. Remaining 30% installments are due one and two calendar months after activation.
- The existing private immutable Finance ledger is reused. Assignment snapshots record billing cycle; private installment rows track due dates/status and sync from immutable receipts plus append-only receipt adjustments.
- Daily reminders: 7 days before, on due date and on the final grace day (due date + 10). The yearly lifecycle job runs at 02:05 PKT; after grace, paid entitlements downgrade to Free while the business remains published and data is retained.
- New yearly flow final main commit `4cfb300707470bf1e8659045cd8e7d1923fd30bc`, CI `47320622513`, Pages deployment `2f76f793-ea5d-48f5-b6f7-f707ac4902ec` succeeded with canonical alias. Controlled rollback-only tests for yearly and Free lifecycle boundaries passed; Owner UI acceptance remains pending.
- Super Admin can configure 2–12 future monthly installments for an individual monthly assignment after an initial receipt. Remaining net balance is split evenly, the final installment absorbs paisa rounding, and the initial receipt remains immutable.
- Admin Finance exposes the one-time schedule configuration; Owner My Payments exposes the read-only due-date/amount/status schedule through the existing Owner-scoped history RPC.
- Monthly reminders run at 02:10 PKT (7 days before, due date and grace final day); a missed installment is marked defaulted after the 10-day grace but the outstanding debt remains payable. Monthly schedules do not alter the assignment's original subscription expiry or entitlements.
- Migrations `20261204111323_phase4_admin_configured_monthly_installment_schedules`, `20261204111856_phase4_consolidate_monthly_schedule_into_finance_rpc` and `20261204112358_phase4_require_future_monthly_installment_due_date` are applied. It re-established the yearly reminder cron at 02:05 PKT after live inspection found it absent, and scheduled the monthly reminder cron.
- Monthly Admin installment implementation is deployed on main. The three live migrations are applied; rollback-only SQL tests passed for calculation/rounding, invalid inputs, duplicate protection, reminder deduplication, grace/default and later-receipt recovery. CI `47324920583` passed and Pages deployment `3a7f3bc3-3501-4ea5-ae0e-bc02c912766e` succeeded for exact commit `23832982ad92417d1d87df77e86645aa012da3e2` with canonical alias. Same-day and past first due dates are rejected server-side and the Admin date input starts tomorrow. Manual UI acceptance remains pending because live Finance has no eligible assignment/receipt.

## Four-business paid-plan scenario — synthetic rollback-only verification — 6 December 2026

- Owner approved a safe alternative to testing the four selected live businesses: four clearly labelled synthetic, ownerless archived business fixtures were used instead. No real business, customer, Owner account or Auth record was used.
- All four fixtures were passed through the existing Super Admin-only `public.admin_assign_business_plan` RPC inside one rollback-only database transaction:
  1. Basic renewal — Rs. 500 agreed fee, Rs. 0 received, Rs. 500 outstanding.
  2. Premium renewal — Rs. 1,200 agreed fee, Rs. 0 received, Rs. 1,200 outstanding.
  3. Basic-to-Premium change — Rs. 1,200 standard price, Rs. 1,000 agreed fee, Rs. 200 waived, Rs. 0 received, Rs. 1,000 outstanding; discount reason required.
  4. New Free-to-Premium assignment — Rs. 1,200 agreed fee, Rs. 0 received, Rs. 1,200 outstanding.
- All four assignment-kind, plan-price, period-boundary, waiver and outstanding-balance assertions passed. Three negative guards also passed: discounted fee without a reason, received amount above the agreed fee, and bank transfer without a transaction reference were rejected.
- No payment was represented as received and no receipt/payment evidence was fabricated. The test transaction was deliberately aborted after all assertions. A separate read-only post-rollback audit confirmed 0 Finance assignments, 0 receipts, 0 installments, 0 receipt adjustments, 0 synthetic businesses and 0 synthetic audit rows.
- This is database-only coverage. Fixtures had no linked Owner, so Owner notifications/Owner Portal UI were not tested. It does not complete Phase G manual acceptance, monthly/yearly installment UI acceptance, or a real four-business activation. The four selected live businesses and their Owners/plans remain untouched; production paid-plan activation and guest-checkout launch remain separately gated.

## 1. Owner-approved goals

Build a secure Admin-only financial management area while preserving the existing Free, Basic and Premium plan rules and the Owner-initiated payment-request workflow.

Add a direct Admin plan-assignment workflow so an authorized Admin can assign Free, Basic or Premium to any business without waiting for an Owner payment request. The Admin must enter the agreed plan fee, amount actually received and any outstanding balance. A plan may be activated with partial payment or zero fee at the Admin's discretion.

Current Owner-approved plan configuration (effective 4 December 2026):
- Free: existing limits and features; six calendar months from publication; Website URL unavailable.
- Basic: Rs. 500/month or Rs. 4,500/year; existing limits and features; Website URL enabled.
- Premium: Rs. 1,200/month or Rs. 9,999/year; existing limits and features; Website URL enabled.

Do not change plan limits, feature entitlements, public prices or the existing one-month Owner-request activation/renewal rule as part of this work.

## 2. Read-only Phase A findings (26 November 2026)

Repository: `samt87804-gif/Hello-Sadiqabad`; production site: `https://hellosadiqabad.com`.

Read:
- `docs/PROJECT_WORKING_RULES.md`
- `docs/OWNER_PLAN_PAYMENT_ACCEPTANCE_CHECKLIST.md`
- `docs/NEW_CHAT_HANDOFF.md`
- `PROJECT_ROADMAP.md`
- Existing plan/payment migrations `20261126105654` and `20261126110358`
- Relevant Admin Business Manager, Moderation Queue, Admin Portal, API and database type files.

Production Supabase project `Hello Sadiqabad` was inspected read-only. Existing `plans`, `businesses`, `submissions`, `notifications` and `audit_logs` tables exist. No dedicated plan-payment ledger/subscription accounting tables were found. The live database has 605 businesses at the audit snapshot: 601 Free, 1 Basic and 3 Premium. One Owner plan-upgrade request is recorded as done at the audit snapshot. These counts are a point-in-time audit, not permanent constants.

The existing Admin Business Editor already exposes a raw Plan Tier dropdown. That route can change the business plan without capturing the agreed fee, received amount or balance. It must be replaced by the audited financial assignment workflow so plan changes cannot bypass accounting. The ability to change a plan remains available.

The existing Owner-request workflow is a database RPC, `review_plan_upgrade_request`, guarded by `moderation.review`. It independently checks the submitted plan amount/reference/owner confirmation, activates one month from the later of now or the existing expiry, updates the request, notifies the Owner and writes an audit log. Keep that workflow intact and extend its approval transaction to create matching financial records.

Existing `guard_business_columns` protects plan fields from ordinary Owner/staff edits; existing plan enforcement and effective-plan behavior must remain intact. Financial data must not be exposed through public business views or Owner-facing payloads.

## 3. Admin experience

### A. Direct assignment from Businesses

Add an explicit **Assign / Change Plan** action for each business in Admin → Businesses. It must open a dedicated form, not reuse the general listing editor.

Show:
- Business identity and current effective plan/expiry.
- Target plan: Free, Basic or Premium.
- Standard monthly list price (Free Rs. 0, Basic Rs. 700, Premium Rs. 1,500).
- Agreed/chargeable fee for this assignment (Admin may reduce it, including to Rs. 0).
- Amount received now.
- Automatically calculated outstanding balance.
- Payment method when money was received: JazzCash, Easypaisa, UBL/bank transfer, cash or other.
- Transaction/reference number where applicable.
- Optional internal Admin note; require a reason when a fee is reduced/waived or a zero-fee paid plan is assigned.
- Confirmation of the activation period.

For a paid plan, preserve the existing one-month period convention: start at the later of now or the current paid-plan expiry, then add one month. Free has no expiry. A downgrade to Free clears the paid expiry. Do not silently prorate or change the standard plan prices.

Partial-payment and zero-fee assignments activate immediately when the Admin confirms. Display fee, received, waived/discounted and outstanding as separate values. Outstanding must never be reported as received income.

### B. Finance & Payments page

Create a separate Admin navigation section, initially restricted to Super Admin because it contains private financial information.

Dashboard:
- Actual payments received today, this month and lifetime.
- Outstanding receivables/balances.
- Fees waived/discounted (not income).
- Basic and Premium collections.
- Payment-method breakdown.
- New assignments vs renewals.
- Paid subscriptions active and expiring soon.

Ledger:
- One row per actual receipt, with business, Owner, plan/period, amount, method, reference, received date, recorded date and recording Admin.
- Link each receipt to its plan assignment/subscription and source (Owner request or direct Admin assignment).
- Search by business, Owner, transaction reference; filter by date, plan, method and source.
- Business-wise complete plan/payment history.
- Export filtered reports as CSV (Excel-compatible).

Outstanding balances:
- Show agreed fee, total received, waived/discounted amount and remaining balance.
- Allow Admin to record a later instalment against the same assignment; append a new receipt instead of editing an old receipt.
- Prevent overpayment unless a separately approved credit/refund model is later designed.

### C. Accounting definitions

For each paid plan period:
- Standard/list price = configured standard monthly price snapshot.
- Agreed fee = amount the business is actually liable to pay after Admin discount/waiver.
- Waived/discounted = standard/list price minus agreed fee.
- Received = sum of verified receipt entries only.
- Outstanding = agreed fee minus received.
- Income/collections = actual receipt entries only; never count pending, rejected, waived or outstanding amounts as income.

A zero-fee Premium/Basic assignment is valid: agreed fee = 0, received = 0, outstanding = 0, waived = standard price. It activates the plan but contributes zero to collections.

Free plan assignment is recorded as a plan-change event with zero financial values and no expiry.

### D. Existing Owner payment requests

Keep Owner request submission and Admin verification exactly as currently designed. When an Owner request is approved, in the same database transaction:
- Verify payment as today.
- Activate/extend the plan as today.
- Create the corresponding subscription/period accounting record.
- Create exactly one receipt entry for the independently verified payment.
- Retain the existing submission status, notification and audit behavior.

Rejected requests create no receipt and no income. Pending requests are not income.

## 4. Data and security design direction

Implementation should use additive, append-oriented records, with an assignment/period record plus immutable receipt entries. Implemented names: `private.plan_assignments`, `private.plan_receipts`, `public.admin_assign_business_plan`, `public.admin_record_plan_installment`, `public.admin_finance_dashboard`, `public.admin_finance_ledger`, and `public.admin_finance_balances`.

Required properties:
- Snapshot plan code, standard price, agreed fee, waiver/discount, period dates and assignment source at assignment time.
- Link Owner-request assignments to the source submission with a unique constraint to prevent double counting.
- Receipt entries are append-only; corrections must be separate audited entries, not edits/deletes.
- Use database constraints for nonnegative values, received amount limits, valid plan codes/methods and period integrity.
- A single database RPC transaction performs manual assignment, initial receipt (if any), business plan activation, notification and audit.
- Existing Owner approval RPC writes its subscription and receipt atomically with the existing activation.
- Separate RPC for later instalment receipt, with strict Super Admin authorization.
- Financial tables have RLS enabled and are not public. Only Super Admin can read them. No direct client insert/update/delete; use narrowly scoped RPCs with explicit authorization and fixed search_path.
- Never expose financial balances, references or payment records in public directory data, offline snapshots or Owner views.
- Keep the existing moderation permission for the existing Owner-request review workflow; do not widen it to financial dashboard access.
- Preserve current business plan guards, effective-plan logic, Owner feature limits, URL entitlement and existing data.

Historical migration:
- Do not invent revenue or infer receipt from a plan label alone.
- Any historical backfill must be limited to Owner requests whose existing records explicitly say status done and payment_verified=true, and must be idempotent using a unique source-submission link.
- Do not automatically invent historical manual assignments or payments where no verifiable record exists.

No payment gateway integration, automated collection, refunds, debt write-off, or automatic suspension for outstanding balance is included in this scope.

## 5. Implementation phases

- [x] Phase A: read-only repository and live-schema audit.
- [x] Phase B: additive schema, RLS, immutable ledger and Super Admin RPCs; rechecked live migration ledger, triggers and privileges before DDL.
- [x] Phase C: direct plan assignment and replacement of the raw Plan Tier dropdown with the financial workflow.
- [x] Phase D: Owner-request approvals create linked assignment/receipt records via an after-update trigger without changing the existing Owner-facing rules.
- [x] Phase E: Super Admin Finance dashboard, searchable receipt ledger, full plan assignment history (including waived/Free events), outstanding balances, instalment recording and CSV exports.
- [x] Phase F: SQL rollback/adversarial checks, TypeScript/build/CI and Cloudflare production deployment verified. Browser/device workflow smoke tests remain part of Owner acceptance.
- [ ] Phase G: Owner manual acceptance. Do not mark accepted until the Owner confirms.

## 6. Manual acceptance criteria

1. Admin can assign any business to Free, Basic or Premium without an Owner request.
2. Basic/Premium assignment shows standard price and lets Admin enter an agreed fee, amount received and automatically calculated outstanding.
3. Partial payment activates the selected plan and leaves the correct balance.
4. Zero-fee assignment activates the selected paid plan and records the full waiver, zero received and zero balance.
5. Free assignment clears paid expiry and records a zero-value plan change.
6. Admin can add a later instalment; previous receipts remain unchanged and outstanding decreases correctly.
7. Dashboard totals include only actual receipt entries; pending/rejected requests, waivers and outstanding balances are excluded from income.
8. Existing Owner-request submission, duplicate-pending guard, Admin payment verification, one-month activation/renewal, rejection, notification and audit tests continue to pass.
9. A staff account without explicit Super Admin authority cannot read financial records or call assignment/receipt RPCs.
10. Public/Owner/anon users cannot read financial records or references.
11. Duplicate RPC retries and duplicate source submissions cannot create duplicate receipts.
12. Existing plan limits, features, Website URL entitlement, listings, Owner records and historical submissions remain unchanged.
13. Exported date/plan/method filters match the visible ledger totals.
14. Plan assignment history includes every assignment (including Free, fully waived and zero-receipt rows) and keeps standard fee, agreed fee, waived, received and outstanding separate; assignment CSV export matches the visible filtered rows.

## 7. Release safeguards

Follow `docs/PROJECT_WORKING_RULES.md` as the highest authority. Work directly on `main`, never use branches/PRs, keep commits narrow, do not deploy partial incompatible changes, preserve production data, and do not apply an untested migration. The live Supabase migration history differs from the repository baseline; inspect the live ledger before every schema change and use only the existing Hello Sadiqabad project. Run relevant tests, build, CI, deployment and production checks. Provide practical Admin/Owner manual tests. Owner acceptance remains pending until explicitly confirmed.

## 8. Implemented production state — 26 November 2026

- Applied migrations:
  - `20261126120000_admin_plan_finance_ledger_and_assignment`
  - `20261126124500_guard_business_plan_financial_assignment`
  - `20261126130000_fix_owner_plan_financial_period_start`
  - `20261126133000_allow_fk_cleanup_on_immutable_plan_receipts`
  - `20261126140000_admin_finance_assignment_history`
- `private.plan_assignments` snapshots business/owner, plan, standard price, agreed fee, waived amount, period, source and assignment kind. `private.plan_receipts` stores actual positive receipts and is append-only (UPDATE/DELETE rejected).
- Both financial tables have RLS enabled, direct client privileges revoked and deny-all policies. Financial reads/writes are only through public RPCs with `private.is_super_admin()` checks. The RPCs use `SECURITY DEFINER` with fixed empty search paths; anonymous execute is revoked.
- A business trigger blocks direct authenticated changes to `plan_code` / `plan_expires_at`; the existing verified Owner review RPC and the new Super Admin assignment RPC remain trusted SECURITY DEFINER paths. A rollback test confirmed a non-admin Owner cannot call the Finance dashboard and direct table privileges are false for anon/authenticated.
- The existing Owner request review RPC remains unchanged. Its status transition now triggers assignment/receipt creation in the same transaction only when `type='plan_upgrade'`, `status='done'` and `payload.payment_verified=true`. A unique source-submission link makes it idempotent.
- Historical backfill inserted only explicitly verified Owner records: 1 assignment, 1 receipt, Rs. 700 actual collection. It did not infer receipts from current business plan labels.
- SQL verification completed inside rollback transactions: direct authenticated plan-field update rejected; Super Admin RPC allowed; partial payment and two instalments reduced Rs. 400 outstanding to zero; full Premium waiver recorded Rs. 1,500 waived with Rs. 0 received and Rs. 0 outstanding; simulated verified Owner approval created exactly one linked assignment and receipt and used the correct future renewal period start. Test mutations were rolled back.
- Dashboard/ledger RPC verification returned Rs. 700 actual receipts (today/month/lifetime), Rs. 0 outstanding, Rs. 0 waived, one receipt row and zero outstanding rows. The one historical receipt is visible with source submission, payment method and reference.
- GitHub CI: build, TypeScript, automated tests, production build and Edge Functions checks passed for latest UI commit `2573a4782ac3a10961be45a72df001eaca5752ed` (run `45878673559`); finance CSV exports guard against spreadsheet formula injection.
- Cloudflare Pages production deployment `ef26474d-0bc5-4745-810c-b19f604bfeec` succeeded for `043f8c36d75d5622258dfc893f21fd8ad0270462`; canonical alias remains `https://hellosadiqabad.com`.
- Owner manual acceptance remains pending; no browser/device confirmation has been claimed.
