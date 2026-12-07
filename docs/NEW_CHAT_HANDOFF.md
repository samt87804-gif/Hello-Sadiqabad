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

