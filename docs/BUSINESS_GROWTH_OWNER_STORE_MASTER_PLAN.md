## Owner-confirmed backlog additions and manual acceptance — 16 December 2026

- [x] Owner confirmed that the manual tests for removing Owner Public Profile self-service passed. Record this UI change as owner-accepted; Admin controls and public visitor profile remain.
- [ ] Remove the Owner-facing Orders section, navigation entry, read-only order archive/page and any remaining Owner-only order links. Preserve all other useful Owner modules (Products, Offers, Customer Book, Expenses, Analytics, Reviews, Inquiries, Notifications, subscription Finance, plans and account features). Do not change public WhatsApp-only product enquiry behavior.
- [ ] Owner clarified that the currently saved order records were test orders, not genuine customer orders. Before any database deletion, inspect and report the exact scoped records and dependencies; keep them untouched until the Owner explicitly confirms deletion. No bulk deletion, Customer Book cleanup, payment-evidence deletion or audit-history deletion is authorized by this backlog note.
- [ ] Update Offer moderation so the pending `owner_offer` request card itself displays the associated private poster preview and relevant offer details. Admin must be able to approve or reject the offer and its poster together in one decision; remove the separate second poster-approval step only after a secure atomic finalization/cleanup path is verified. Keep the poster private until approval and preserve existing WebP compression, R2 capability, byte/MIME/signature validation, entitlement and same-business checks.
- [ ] Show each moderation request's exact submission date and time (not date-only), consistently formatted in Pakistan Standard Time (UTC+05:00). Use the authoritative server-created timestamp; do not trust a client timestamp.
- [ ] Existing combined Income & Expense register, customer-wise Udhar Book and missing product WhatsApp CTA diagnosis remain in the backlog as previously recorded.
- Manual acceptance for the Owner Public Profile navigation change is confirmed passed by the Owner on 16 December 2026.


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
- Product primary image bundling is implemented on main: Owner selects an optional image with the new product request; the app re-encodes to WebP, blocks output that is not smaller than the original, uploads privately through a single-use R2 capability, and keeps it unpublished until the Admin's single product decision.
- Multiple pending new-product requests use stable request keys and server-side active + pending capacity reservations under the business-row lock. Existing product edit guards and additional product-photo workflow remain in place.
- Live migrations applied: `20261209145731_owner_product_pending_capacity` and `20261209151149_owner_product_submission_primary_image`. See `docs/OWNER_PORTAL_PRODUCT_ORDERING_SIMPLIFICATION_PLAN.md` for the detailed checkpoint.
- Verified production deployment: Cloudflare Pages deployment `10935743-ce76-412a-912f-18500ab02c7b` succeeded for exact commit `ddfeacbc1110b1f3622f530e298c4297b2220c4d` and assigned `https://hellosadiqabad.com`.
- Supabase media Edge Functions were deployed from current main source and read back: `create-business-media-upload` v13 and `review-business-media` v15, both ACTIVE with JWT verification enabled. Initial CI run `48337219726` exposed two stale source-contract assertions, both corrected in test-only commits. Final CI run #2985 (`48388470564`) passed TypeScript, all automated tests, dependency advisory gate, SDK Jobs syntax, Edge Function type-check and production build for exact commit `ddfeacbc1110b1f3622f530e298c4297b2220c4d`. Production browser behavior and Owner/Admin manual acceptance remain pending.


## Owner Portal scope clarification — 16 December 2026

- The Owner-approved WhatsApp-only order retirement does not authorize removal of other useful Owner capabilities. Preserve Products, Offers, Customer Book, Expenses, analytics, reviews, inquiries, notifications, plan/payment, business/profile and account tools. Existing order history is read-only and retained.
- Owner Public Profile self-service is removed from Owner Portal navigation; public visitor profiles and Admin-managed visibility controls remain. No owner profile data, business associations, photos, visibility flags, customer records or Finance history are deleted.
- New requested work (Income & Expense register and Udhar Book) must be designed as separate, private, business-scoped ledgers. Do not repurpose Customer Book or subscription Finance/payment history. Feature-specific approval and migration safeguards apply.
