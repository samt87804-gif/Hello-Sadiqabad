# Owner Plan & Payment — Manual Acceptance Checklist

## Premium Free Trial — Owner/Admin manual acceptance (8 December 2026)

- [ ] Sign in as an eligible Owner and open My Businesses → select a published Free business → Plan & Payment.
- [ ] Confirm the optional **Request Free Trial** control explains Admin approval, one calendar month, one selected business and one approved trial per Owner account lifetime.
- [ ] Submit one trial request. Confirm it appears as Waiting for Admin and the business remains Free until approval.
- [ ] Sign in as Admin → Moderation Queue → Premium Free Trials. Confirm the request and selected business are shown.
- [ ] Approve the request. Confirm the Owner receives an in-app notification and the selected business becomes Premium with server-recorded start and expiry exactly one calendar month apart.
- [ ] Confirm all Premium features unlock for that business, including Products, Store Orders (through existing Premium product/order access), Customer Book and Expenses. Confirm another business under the same Owner remains on its own plan.
- [ ] Confirm the Owner cannot request another trial for a second business after approval, including after the first trial expires.
- [ ] During trial, submit a normal paid Premium request only after a genuine payment. Admin must independently verify it; confirm the paid period starts after the trial expiry and Finance records only the genuine paid receipt.
- [ ] Using a rollback-only/synthetic test, verify trial expiry returns effective entitlements to Free while products, orders, customers, expenses and business publication/data remain retained.
- [ ] Confirm rejection sends an Owner notification, grants no Premium access and creates no Finance receipt. A rejected request does not consume lifetime eligibility.
- [ ] Confirm the trial does not create a Finance receipt and is excluded from Admin Finance active/expiring paid-subscription counts.
- [ ] Confirm Guest Checkout remains locked and no customer SMS/WhatsApp/email is sent.

Owner acceptance: [ ] Accepted  [ ] Issues found
Tester/date:
Notes:


**Status:** Initial Owner plan comparison/monthly-yearly selection acceptance passed 4 December 2026. Admin-configured monthly installment workflow is implemented; Admin/Owner manual acceptance pending.

## Confirmed plan configuration

- Free plan: existing feature set and limits retained; Website URL is not available. WhatsApp button is included when a valid WhatsApp number is saved; gallery, videos, offers, social links and other paid entitlements remain unchanged.
- Basic: **Rs. 500/month or Rs. 4,500/year**; existing feature limits retained; Website URL enabled.
- Premium: **Rs. 1,200/month or Rs. 9,999/year**; existing feature limits retained; Website URL enabled.
- Existing saved Free-plan website URLs are preserved in the database, but hidden publicly and read-only in the Free Owner editor.
- Plan activation begins only after Admin independently verifies payment. Approval grants one month. Renewal extends from the later of the current expiry or approval time by one month.

## Owner tests

1. Sign in to an Owner account on the Free plan. Open **Owner Portal → Business Profile / Edit Listing**. Confirm Website URL is disabled and a note says it is included in Basic and Premium.
2. Save a different permitted Free-plan field. Confirm the existing listing saves normally and no existing website URL is deleted.
3. Open **Owner Portal → Plans**. Confirm Free now shows WhatsApp Button: Included; gallery, videos, offers, social links, website URL, QR code, inquiry and other paid features remain unchanged. Basic/Premium limits and prices must remain unchanged.
4. On a Free-plan business, open Edit Listing → Contact. Confirm WhatsApp number and Same as primary phone controls are enabled. Save a valid Pakistani mobile WhatsApp number, open the public profile and confirm the WhatsApp button appears in the profile and mobile action bar. Also test a Free business with no valid WhatsApp number; no button should appear.
5. On a Basic or Premium test business, open Edit Listing. Add a valid HTTPS Website URL and save. Open the public business profile and confirm the Website button appears.
6. Open **Choose / Renew Plan**. Select JazzCash, Easypaisa and UBL one at a time. Confirm each account title and number; for UBL also confirm the IBAN. Check that each method's icon appears after Admin uploads it.
7. Do not submit a payment request with a made-up reference and do not approve a payment that was not actually received. For a real request, transfer the exact amount, enter the transaction/reference number, tick the paid confirmation and send the request.
8. Confirm the Owner sees the request as waiting for Admin review and cannot submit a duplicate while it is pending.

## Admin tests

1. Sign in to Admin and open **Moderation Queue**. Confirm the plan payment request appears with the business, selected plan, amount, payment method, account details captured at submission time, owner-paid confirmation and transaction reference.
2. Compare the reference and amount against the actual receiving JazzCash / Easypaisa / UBL account. Only after a genuine match, choose **Verify Payment & Activate 1 Month**.
3. Confirm the business plan changes to the selected plan, the expiry date is one month from the later of today or the previous expiry, an audit record is created and the Owner receives a notification.
4. Open **Businesses** and confirm Admin can see the plan expiry date. Ask the Owner to open **Plans** and confirm the same validity date and remaining days.
5. For a genuine rejected payment or a safe test request that was not paid, choose **Reject Payment** with a clear reason. Confirm the Owner sees Rejected and the reason, and the business plan does not change.

## Image compression tests

1. Use a normal JPG/PNG image in an Admin image upload, an Owner business image upload and a Government Jobs/Schemes or SDK Jobs poster upload.
2. Confirm the upload completes and the stored/uploaded image is WebP.
3. Confirm the reported compressed byte size is smaller than the original. If the browser cannot compress the image or cannot make it smaller, the upload should be blocked rather than uploading the original.

## Important safeguards

- Never approve an unverified or fabricated payment.
- Never use a real customer's account or business to run destructive tests.
- Do not delete existing business records, plan history, payment references or images during acceptance testing.
- If any step fails, report the step number and what appeared on screen; do not repeatedly submit the same payment request.


## Phase 4 — Owner plan comparison and yearly billing (4 December 2026)

Automated rollback-only tests for yearly billing and Free lifecycle boundaries passed; all temporary fixture records were rolled back and zero leftovers were verified.

- [ ] Sign in to the Owner Portal and open My Businesses → select a published business → Plan & Payment.
- [ ] Confirm Free, Basic and Premium cards are visible and the feature comparison lists actual photo/video/offer/social-link limits, WhatsApp, website URL, cover, gallery, verified badge, QR, inquiry, analytics and search priority.
- [ ] Switch Monthly and Yearly. Basic should show Rs. 500/month or Rs. 4,500/year; Premium Rs. 1,200/month or Rs. 9,999/year. Confirm yearly savings are Rs. 1,500 and Rs. 4,401 respectively.
- [ ] Open the Basic yearly selection dialog without submitting. Confirm total Rs. 4,500, pay-now 40% = Rs. 1,800, then Rs. 1,350 after one month and Rs. 1,350 after two months.
- [ ] Open the Premium yearly selection dialog without submitting. Confirm total Rs. 9,999, pay-now 40% = Rs. 3,999.60, then Rs. 2,999.70 and Rs. 2,999.70.
- [ ] Confirm the dialog states that Admin must verify the payment before the yearly plan activates and each missed installment has a 10-day grace period.
- [ ] Do not submit a real payment request or use a real Owner/business for expiry testing. Admin queue display should be verified only with a designated test Owner/request if one is approved.
- [ ] After a controlled yearly test assignment exists, confirm the Owner sees installment due dates/status in Plan & Payment and My Payments; confirm reminders appear in Owner notifications at 7 days before, due date and grace final day.
- [ ] Confirm no paid plan is downgraded before the 10-day grace ends; after default it returns to Free entitlements while the business remains published and data/history remain intact.

Owner acceptance: [ ] Accepted  [ ] Issues found
Tester/date:
Notes:


## Phase 4 — Owner plan comparison and yearly selection acceptance (4 December 2026)

- [x] Owner opened My Businesses → selected a business → Plan & Payment.
- [x] Owner confirmed Free, Basic and Premium cards and the complete benefits comparison.
- [x] Owner confirmed Monthly Basic Rs. 500 and Premium Rs. 1,200.
- [x] Owner confirmed Yearly Basic Rs. 4,500 and Premium Rs. 9,999.
- [x] Owner checked Basic yearly: Rs. 1,800 initial, Rs. 1,350 second and Rs. 1,350 final; cancelled without submitting.
- [x] Owner checked Premium yearly: Rs. 3,999.60 initial, Rs. 2,999.70 second and Rs. 2,999.70 final; cancelled without submitting.
- [ ] Yearly live assignment/reminder display acceptance remains separate; do not submit a real payment just to test.

## Phase 4 — Admin-configured monthly installment schedule acceptance

**Implementation:** Super Admin configures 2–12 future monthly installments for the outstanding balance after a genuine initial receipt. The first receipt remains immutable and appears as the paid initial row. Plan expiry/entitlements are not extended or shortened by this collection schedule.

- [ ] In Admin → Finance & Payments → Plan assignment history, find a designated test monthly assignment with a recorded initial payment and a remaining balance. Confirm **Configure schedule** is available only for eligible monthly assignments.
- [ ] Open Configure schedule, choose 2–12 future installments and a first due date (minimum tomorrow, Pakistan time). Confirm today/past dates are unavailable and the preview splits the outstanding balance evenly with any rounding remainder assigned to the final installment.
- [ ] Save the schedule. Confirm the initial payment appears as Paid and future installments show the expected monthly due dates, amounts and Pending status.
- [ ] Refresh Finance. Confirm the schedule remains saved and a second schedule cannot be created or overwrite the first one.
- [ ] Record only a genuine, verified payment through the existing Record installment action. Do not create or submit a fabricated test receipt. Confirm the immutable receipt is added and the schedule status/outstanding amount reconciles.
- [ ] Sign in as the linked Owner → My Payments. Confirm only that Owner's schedule appears with amount, due date and status. Confirm the schedule is read-only.
- [ ] Verify 7-day-before, due-date and final-grace-day reminders and default status using rollback-only fixtures. Confirm defaulting does not alter plan expiry, publication or entitlements, and a later receipt can settle a monthly defaulted installment.
- [ ] Confirm yearly 40/30/30 schedules and Free expiry behavior remain unchanged.

**Important test-data restriction (4 December 2026):** Owner selected `Test Business Awais` (`test-business-awais-x1z`) as the designated test business. It is currently archived, has an active linked Owner account, and has no Finance assignment or receipt. Global Finance ledger is also empty (0 assignments, 0 receipts, 0 installments). Do not unarchive/publish it, alter its subscription period, or create/approve a fabricated receipt. The UI schedule flow requires a genuine, independently verified initial payment and remaining balance. After that payment exists, create the clearly-labelled test assignment for Awais and complete the Admin/Owner tests. Until then, keep these manual UI items pending and use rollback-only SQL fixtures for backend verification.

## Owner Premium Products, Analytics and Offer Poster acceptance — 8 December 2026

Automated verification: GitHub CI passed (TypeScript, automated tests, production build and Edge Function type-check). Production Pages deployment succeeded and the upload Edge Function is active at version 11.

1. On a published business with effective Premium (paid or valid trial), open Owner Portal → Products. Confirm Add Product is enabled while below the Premium product limit. Submit a product and confirm it still follows Admin product moderation.
2. Open Owner Portal → Analytics. Switch 7/30/90-day ranges; verify profile views, calls, WhatsApp clicks, directions and shares; inspect the chart, top search terms and daily breakdown; export CSV and compare its totals with the displayed report.
3. Owner Portal → Offers → Add Offer: select a poster and submit. Confirm it uploads as compressed WebP to private storage and is not publicly accessible.
4. Admin approves the parent Offer. Then Admin → Moderation Queue → Offer Posters: inspect the private preview and approve/publish the poster. Confirm the public Offer displays it.
5. Repeat with another synthetic Offer and reject the poster; confirm it remains private. Reject a parent Offer with a pending poster and verify private cleanup is queued.
6. Confirm Free/expired plans cannot add Products, Offers or posters; Basic remains inactive/legacy; Guest Checkout remains locked.

Manual acceptance for this follow-up is not yet confirmed.
