# Owner Plan & Payment — Manual Acceptance Checklist

**Status:** Implemented and deployed; owner acceptance pending.

## Confirmed plan configuration

- Free plan: existing feature set and limits retained; Website URL is not available. WhatsApp button is included when a valid WhatsApp number is saved; gallery, videos, offers, social links and other paid entitlements remain unchanged.
- Basic: **Rs. 700 per month**; existing feature limits retained; Website URL enabled.
- Premium: **Rs. 1,500 per month**; existing feature limits retained; Website URL enabled.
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
