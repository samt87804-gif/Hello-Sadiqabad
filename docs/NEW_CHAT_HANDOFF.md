# Latest checkpoint — Test Business Awais Owner/Admin browser acceptance fixtures ready (6 December 2026)

- Owner explicitly authorized using the existing Test Business Awais and its linked active Owner account for controlled acceptance. Existing business status (published), Basic plan, ownership, listing fields and Owner account were not changed.
- Verified no existing products or store orders existed for this business before setup.
- Added one synthetic product fixture only; it is inactive and soft-deleted to prevent public exposure.
- Created two synthetic orders with synthetic customer details and item snapshots:
  - `QA-PH6-AWAIS-VERIFY-20261205`
  - `QA-PH6-AWAIS-REJECT-20261205`
- Uploaded two valid 58-byte WebP screenshots to private R2 and created submitted evidence metadata for each.
- Owner manual test pending: Owner Portal → Store Orders; preview both screenshots; Verify first order, Reject second with reason; advance verified order through accepted → processing → ready → out_for_delivery → completed; cancel rejected test order if valid.
- Super Admin manual test pending: Admin → Finance → Store Orders (Read-only); inspect both orders/proofs; confirm no mutation controls.
- After user confirmation, remove only the exact synthetic evidence/orders/items/product and R2 objects; verify no leftovers. Do not touch the business, plan, Owner account or pre-existing data.
- This setup tests Owner/Admin authenticated browser workflows only. It does not unlock checkout or prove guest order creation/upload through the locked customer flow.
- Checkout frontend/server launch flags remain false. Four-business Basic/Premium monthly/yearly test is on hold until Phase 6 acceptance and separate launch approval.

