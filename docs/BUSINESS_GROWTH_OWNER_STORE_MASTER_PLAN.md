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

