# Phase 4 — Subscription Billing & Owner Plan Comparison

**Status:** Monthly-price initial slice manually accepted. Yearly billing backend and Owner comparison/selection UI implemented, CI-passed and deployed. Controlled yearly and Free lifecycle rollback tests passed; Owner acceptance remains pending. Admin-configured monthly installment schedules remain unimplemented.

## Approved pricing and lifecycle

- Free: Rs. 0, six calendar months from publication; existing 10/7/3/1 reminders, seven-day grace and safe unpublish remain in force.
- Basic: Rs. 500 monthly or Rs. 4,500 yearly.
- Premium: Rs. 1,200 monthly or Rs. 9,999 yearly.
- Yearly: 40% at activation, 30% due one calendar month later, final 30% due two calendar months later.
- Reminder schedule per unpaid installment: seven days before due date, on due date, and on the final day of the ten-day grace period.
- After grace, paid entitlements downgrade to Free; listing publication and all business/financial data remain preserved.
- Monthly installment schedules are allowed only when Super Admin explicitly configures them for the individual assignment.
- Existing historic assignments/receipts are not repriced.

## Owner Portal experience

- Plan & Payment compares Free, Basic and Premium using live plan limits/features; no future store features are advertised.
- Monthly/Yearly switch updates prices, yearly effective monthly equivalent and savings.
- Basic yearly savings: Rs. 1,500 versus 12 monthly payments.
- Premium yearly savings: Rs. 4,401 versus 12 monthly payments.
- Yearly request asks the Owner to pay/confirm only the 40% initial installment. It remains pending until an authorized Admin verifies the transaction.
- After approval, Owner sees total annual price, paid/remaining balance, three installment amounts, due dates and statuses.
- Admin review shows billing cycle, total fee, amount reported paid and the 30/30 due structure before verification.

## Backend and security

- Private plan assignments snapshot monthly/yearly billing cycle at assignment time.
- Private installment rows are RLS-enabled, deny-all to direct clients and accessed through the existing Owner payment-history RPC and trusted database functions.
- Receipts remain append-only; installment status is recalculated from net receipts and append-only receipt adjustments.
- Owner schedule data is included in the existing owner payment-history response after active Owner identity validation; no new public Owner RPC was retained.
- Existing six-argument Owner RPC clients remain compatible through default monthly billing on the updated seven-argument function.
- Yearly cron: hello-sadiqabad-yearly-installments, daily 02:05 PKT. Reminder events are deduplicated through private plan lifecycle events.
- Security Advisor after migration: existing 19 authenticated-callable SECURITY DEFINER warnings remain unchanged; no additional warning was introduced by the final RPC design. Existing unrelated Auth leaked-password warning remains.

## Implementation and release evidence

- Supabase migrations: 20261204104731 phase4_yearly_billing_and_installment_lifecycle; 20261204104811 phase4_harden_yearly_billing_and_owner_schedule; 20261204105503 phase4_yearly_rpc_null_input_validation.
- Application commits: ae43faab5130ba545307788287c73190b1ef24b7 (Owner comparison/yearly selection) and 121b2196893c38d11946d688e044dfc4103deb0e (refresh schedule after Admin activation).
- Final main commit 4cfb300707470bf1e8659045cd8e7d1923fd30bc; CI run 47320622513 passed TypeScript, automated tests, production build and Edge Function checks.
- Cloudflare Pages deployment 2f76f793-ea5d-48f5-b6f7-f707ac4902ec succeeded for the exact commit with canonical alias https://hellosadiqabad.com.
- No yearly Owner payment or live assignment has been submitted during implementation.
- [ ] Owner manual acceptance of the comparison UI and billing-cycle/amount display.
- [x] Controlled rollback-only tests passed for yearly request/Admin approval, 40/30/30 receipt allocation, Owner-scoped schedule, reminder delivery/deduplication, no early downgrade and post-grace default with listing preserved.
- [x] Controlled rollback-only tests passed for Free 10/7/3/1 reminders, Owner/Admin notifications, reminder deduplication, seven-day grace and safe suspension with business/Owner data retained.
- [x] All temporary test Auth users, businesses, submissions, receipts, installment rows, notifications and lifecycle events rolled back; verified zero leftovers.
- [ ] Admin-configured monthly installment schedules per assignment.
- [ ] Final Phase 4 regression and acceptance.

## Manual acceptance

See the Phase 4 section in docs/OWNER_PLAN_PAYMENT_ACCEPTANCE_CHECKLIST.md. Never submit a real payment solely to test this workflow.
