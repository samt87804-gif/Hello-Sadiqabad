# Free WhatsApp & Business Profile Mobile UX Improvements

**Owner approval:** 3 December 2026. Scope: enable WhatsApp on Free plan businesses and improve the mobile public Business Profile gallery viewer and business-sharing interface.

## Business rules to preserve
- WhatsApp is a contact action. Free, Basic and Premium may display it only when the business has a valid Pakistani WhatsApp mobile number.
- Other Free-plan limits remain unchanged: no gallery, videos, offers, social links, website URL, inquiry button, QR code or full analytics; existing Free cover-image entitlement remains.
- Basic/Premium feature and limit values, prices, payment workflow, expiry and finance ledger remain unchanged.
- Public visibility and Owner edit permission use database plan feature flags. Existing server-side trigger and review checks remain authoritative.
- No business record, Auth account, RLS policy or media object is rewritten.

## Phase 1 — Free WhatsApp entitlement
- [x] Read canonical rules, handoff, roadmap, active plans and current code.
- [x] Inspect live plan JSON, migration ledger, public business RPC, Owner Listing Editor and server-side plan trigger/review checks.
- [x] Apply migration 20261203090140_free_plan_whatsapp_entitlement; Free features.whatsapp=true, Basic/Premium unchanged and all limits unchanged.
- [x] Public Business Profile consumes effective database plan features instead of hard-coded paid-plan checks.
- [x] Owner Listing Editor already consumes activePlan.features.whatsapp and keeps existing validation/server rules.
- [x] GitHub Actions CI run 47074355774 passed both build and edge-functions jobs: dependency security gate, TypeScript, automated tests, production build and Supabase Edge Function type-check.
- [x] Cloudflare Pages deployment 15338db2-c136-4514-bee2-1329e4845814 succeeded for exact commit c2bd83d03af25d50c2e88b46570f8a92dd3687ca; canonical https://hellosadiqabad.com alias attached.
- [ ] Owner manual acceptance of Free Owner edit/save and public WhatsApp button.

## Phase 2 — Mobile gallery viewer
- [x] Dynamic viewport and mobile safe-area layout.
- [x] Separate title/close row from zoom/download/share controls for narrow screens.
- [x] Horizontal touch-swipe navigation, tap-to-zoom, visible counter and horizontally scrollable thumbnails.
- [x] Background page scroll lock while viewer is open.
- [x] Preserve keyboard navigation, bilingual close button, download, call/WhatsApp actions and gallery permissions.
- [x] Call-only profiles do not show an empty WhatsApp placeholder in the viewer.
- [ ] Verify actual mobile/desktop, Urdu/RTL, portrait/landscape and narrow viewports.

## Phase 3 — Mobile business sharing
- [x] Adaptive bottom sheet on mobile; centered desktop modal retained.
- [x] Clear business identity/profile URL, prominent Copy Link and large WhatsApp/SMS/Facebook/VCF actions.
- [x] Preserve native device share and existing analytics events.
- [x] Close viewer before opening Share Sheet to avoid overlay stacking issue.
- [ ] Verify mobile destinations, clipboard success/failure and native share cancellation.

## Verification and release
- [ ] GitHub CI for exact commit.
- [ ] Cloudflare Pages deployment for exact commit.
- [ ] Production Free plan/public profile behavior verified.
- [ ] Owner manual acceptance confirmed.

## Rollback
- Reverting Free features.whatsapp to false restores previous plan gating; saved WhatsApp values remain stored, not deleted. Any new Free WhatsApp values saved after release become hidden/locked after rollback.
- Reverting the scoped UI commit restores previous viewer/share layouts; no business/profile data or media objects are altered.

## Release evidence — 3 December 2026
- Final main commit: c2bd83d03af25d50c2e88b46570f8a92dd3687ca.
- GitHub Actions: run 47074355774, build and edge-functions jobs passed.
- Cloudflare Pages: deployment 15338db2-c136-4514-bee2-1329e4845814; build/deploy stages succeeded; canonical alias https://hellosadiqabad.com.
- Supabase: migration 20261203090140 applied; Free features.whatsapp=true; Basic/Premium remain true and all plan limits unchanged.
- Owner manual acceptance and actual device checks remain pending.
