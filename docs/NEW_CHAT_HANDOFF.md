# Latest checkpoint — Admin read-only proof preview accepted; Owner order workflow next

## Verified on 6 December 2026

- Owner confirmed all Super Admin → Admin → Finance → Store Orders (Read-only) tests passed, including private screenshot previews for the two synthetic Awais orders.
- This does not mark Owner payment review or fulfilment actions as accepted; those still require the Owner's authenticated browser session.
- App preview fix commit: `fc9658f4bcf6dbfdb7538f0c597d3debde6625a0`; CI and exact Pages deployment passed (deployment `cbee8bfc-aee7-44b7-af18-8d8c7ffb948f`).
- Latest documentation checkpoint: `f65884ac12730bd955072a9528d7551f1f6e61c2`; CI run `47560754985` passed both jobs; exact Pages deployment `11cbc4bf-4ccc-4906-b751-8adcd18ef172` succeeded and carries canonical alias `https://hellosadiqabad.com`.
- Guest checkout frontend/server launch locks remain false. No paid plans or subscriptions were activated.

## Next required manual Owner test

1. Login as the Owner of Test Business Awais.
2. Open Owner Portal → Store Orders.
3. Open `QA-PH6-AWAIS-VERIFY-20261205` and `QA-PH6-AWAIS-REJECT-20261205`; confirm both private WebP screenshots display.
4. Verify the VERIFY order.
5. Reject the REJECT order and enter a clear reason.
6. For the verified order, advance through Accepted → Processing → Ready → Out for Delivery → Completed, using only transitions offered by the UI.
7. If the UI offers the valid Pending → Cancelled action for the rejected order, test it; otherwise leave it unchanged.

After Owner acceptance, re-open Admin → Finance → Store Orders (Read-only) and confirm statuses reflect Owner actions and no mutation controls appear.

## After manual acceptance

- Clean only the two exact synthetic QA orders, their evidence/item rows, the exact inactive test product and the two associated private R2 objects.
- Verify zero matching fixture records and R2 objects remain.
- Preserve Test Business Awais, its Owner account and Basic plan.

## Still pending

- [ ] Owner authenticated private preview, Verify/Reject and fulfilment manual acceptance.
- [ ] Admin read-only status refresh after Owner actions.
- [ ] Exact synthetic fixture cleanup and zero-leftover verification.
- [ ] Actual R2 deletion failure/retry through the deployed cleanup worker; database retry/backoff and successful R2 deletion paths are already separately verified.
- [ ] Final Phase 6 acceptance review.
- Guest checkout remains locked. Four-business subscription/store testing stays on hold until Phase 6 gates pass and launch is explicitly approved.

