# Owner Store Notifications & Reminders Plan

## Approved scope — 8 December 2026

Use the existing Owner Notifications inbox. Add business-aware Store Order alerts and per-business Owner preferences. All notifications remain private to the authenticated Owner account. No customer SMS, WhatsApp, email or push messaging is included. Guest checkout remains locked.

### Approved default timing

- New guest/customer order: immediately.
- Submitted payment proof still awaiting review: after 1 hour.
- Online payment proof not submitted: after 2 hours.
- Order still pending acceptance: after 30 minutes.
- Order still processing: after 24 hours.

### Implemented database foundation

- [x] Add nullable business/order references, business-name snapshots and a unique deduplication key to the existing notifications table. Existing account-level notifications remain valid.
- [x] Add the `store_order` notification type while preserving existing types and per-user read/unread RLS.
- [x] Add a private per-business preferences table; no direct table grants. Owner read/save RPCs revalidate active Owner role and business ownership.
- [x] Add an order fulfilment-status timestamp tracker for accurate processing-delay timing.
- [x] Add an immediate server-side notification trigger for new guest orders; owner-manual orders do not notify the Owner who created them.
- [x] Add an idempotent scheduled reminder processor for the four approved reminder categories, with current-status eligibility checks.
- [x] Schedule processor every minute through the existing pg_cron extension. No secrets or external messaging provider are involved.
- [x] Live schema, cron job, notification type constraint and RPC grants verified. Anonymous execution is denied; scheduled processor is executable only by postgres.
- [x] Live Store Orders and payment-evidence tables were empty at implementation time; no real order, customer or payment data was changed.

### Application integration

- [x] Extend notification type and display business name in the existing inbox.
- [x] Add bilingual per-business preference controls with all five alert categories enabled by default.
- [x] Add response validation and automated preference-normalization tests.
- [x] Exact-main GitHub CI run `47907409494` passed TypeScript, automated tests, production build, dependency advisory gate, SDK Jobs syntax and Supabase Edge Function checks for commit `9b3b3193c1f1a4e779f3324f30f6eb4eaa3b8303`.
- [x] Exact-commit Cloudflare Pages deployment `93d9fc6a-f37b-4d20-a9f0-ecbed4e06089` completed successfully for commit `9b3b3193c1f1a4e779f3324f30f6eb4eaa3b8303`; canonical alias `https://hellosadiqabad.com` is attached.
- [ ] Authenticated Owner browser/device behavior and production endpoint behavior remain subject to Owner manual acceptance; public-site web fetch was not available in this session.
- [x] Owner confirmed all nine steps in the supplied manual checklist passed on 8 December 2026: legacy inbox visibility, per-business defaults and persistence, cross-business setting isolation, English/Urdu UI, existing read/unread actions and mobile layout.
- [ ] Two supplementary checks in this plan were not included in the Owner's reported checklist and remain outstanding: verify each store-order notification link opens the correct internal Orders page, and reconfirm no outbound customer messaging is sent while Guest Checkout remains locked.

### Safety rules

- Payment proof review reminder only applies while payment status remains `pending_verification` and evidence is still `submitted`.
- Missing-proof reminder only applies to online payment methods while status remains `awaiting_proof`; COD and cash orders are excluded.
- Unaccepted reminder only applies while fulfilment remains `pending`.
- Processing-delay alert only applies while fulfilment remains `processing`; a status transition resets its timer.
- Unique per-order/per-alert keys prevent duplicate notifications on retries.
- Existing Owner read/unread permission remains limited to `is_read`; notification content and ownership metadata cannot be changed by authenticated clients.
- Notifications are account-private; business context is included for Owners who manage multiple businesses.
- No guest checkout launch, customer communications, plan entitlement changes, payment gateway changes or business/order mutations are part of this feature.

### Owner manual acceptance checklist

1. Login as Owner and open Owner Portal → Notifications. Confirm existing alerts remain visible and store notification type is available.
2. Confirm each notification displays the correct business name, including when the Owner has multiple businesses.
3. Open Store order notification settings; choose each business and verify the five defaults are enabled.
4. Disable one alert, save, switch to another business, and confirm its settings are independent. Return to the first business and verify the disabled setting persisted.
5. Re-enable the setting and save. Confirm success feedback and refresh persistence.
6. Confirm existing notifications can still be marked Read/Unread and Mark All Read still works.
7. Confirm notification links open the Owner Store Orders page and never an external URL.
8. Repeat on narrow mobile and desktop; controls must remain usable without page-wide horizontal overflow.
9. Confirm no customer SMS/WhatsApp/email is sent and Guest Checkout remains closed.
10. Report all results; do not mark manual acceptance passed until Owner confirmation.
