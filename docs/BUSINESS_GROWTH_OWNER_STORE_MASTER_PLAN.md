
## Phase 0 integration audit — direct product ordering — 9 December 2026

- Existing guest checkout is implemented through `create-guest-store-order`, rate limiting, request hashing/idempotency and server-authoritative product/variant/price/payment/delivery validation.
- Guest order records and item snapshots are stored in private schema tables. An after-insert trigger syncs the customer into the business-scoped Customer Book and another creates the Owner notification. Owner Store Orders uses the same records.
- New Buy Now must reuse this path and must not add a second order/customer table. WhatsApp is a post-save prefilled handoff only; the customer presses Send. Guest access tokens remain private and are never included in WhatsApp text.
- Detailed audit and phased requirements: `docs/OWNER_PORTAL_PRODUCT_ORDERING_SIMPLIFICATION_PLAN.md`. No implementation or data/schema change was made in this audit.

## Owner decision — Centralized Shopping Marketplace CANCELLED — 8 December 2026

- The separate Centralized Shopping Marketplace plan is cancelled. No further planning, implementation, rollout or roadmap work may be performed for that plan unless the Owner provides fresh explicit approval.
- This cancellation is limited to the centralized marketplace concept. Existing individual business product detail pages, already implemented cart/store checkout code and approved Owner Store Orders remain separate existing workflows and must be preserved.
- Do not interpret this cancellation as approval to build cross-business catalogues, cross-business carts, a centralized delivery network or a replacement checkout.

---

## Owner-requested Premium Free Trial — implementation checkpoint — 8 December 2026

- Final policy confirmed: one approved trial per Owner account lifetime, for one selected published Free business. Rejected requests do not consume eligibility.
- Live database migrations `20261207204026_owner_premium_free_trial`, `20261207204103_guard_premium_trial_submission_workflow`, `20261207204653_premium_trial_pending_owner_unique_guard` and `20261207204831_premium_trial_finance_metrics_and_action_guard` are applied. The private trial ledger is RLS-enabled and inaccessible directly; Owner/Admin RPCs enforce ownership, moderation permission, one-time eligibility and server timestamps.
- Admin approval activates Premium for one calendar month. Existing effective-plan logic returns the business to Free after expiry; all saved business, product, order, customer and financial data remains retained.
- Paid Premium upgrade/payment verification remains the existing separate workflow. During a trial, verified paid time begins after the trial expiry. No free-trial Finance receipt is generated, and trial-only access is excluded from paid-subscription Finance counts; Guest Checkout remains locked.
- Owner/Admin UI is deployed. Automated tests, TypeScript, production build and exact Pages deployment pass on commit `c1b0e2418e4fdad7cb1bac033dce465dfb8f2765`; Owner manual acceptance remains pending.
- See `docs/OWNER_PREMIUM_FREE_TRIAL_PLAN.md`.

---



## Owner-requested direct product ordering and workflow simplification — 9 December 2026

- See `docs/OWNER_PORTAL_PRODUCT_ORDERING_SIMPLIFICATION_PLAN.md` for the approved planning scope and phased requirements.
- This is direct ordering from an individual business's own canonical product page, reusing existing Guest Store Orders and Owner Store Orders. It is **not** the cancelled Centralized Shopping Marketplace.
- Preserve the existing private order/customer/payment data model, business-scoped authorization, plan entitlements, manual payment verification (transaction reference and screenshot), idempotency and fulfilment safeguards.
- The proposed Buy Now flow saves the order server-side first, then opens the verified business WhatsApp number with a prefilled message. WhatsApp never auto-sends and is not the order database.
- Product primary image approval is planned to be bundled into the same complete product request; existing compressed WebP/private R2 security and server-side media promotion remain mandatory.
- Planning only: no implementation, migration, entitlement, financial or production data changes.

