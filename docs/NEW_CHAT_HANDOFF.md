# Latest checkpoint — private payment proof preview method fix awaiting deploy and browser re-test (6 December 2026)

- User screenshot showed Admin order detail and evidence metadata loaded, but private screenshot preview failed.
- Root cause confirmed in current source: `functions/api/media/private.js` only allows capability-scoped private reads on POST; GET intentionally returns 401. The shared Owner/Admin helper was incorrectly using GET.
- Fixed `src/lib/storeOrders.ts` to POST with the same `X-Media-Capability` header. Both Owner and Admin use the shared helper; server authorization, one-time capability, private R2 bucket and Admin read-only boundary remain unchanged.
- Added automated tests for POST method/capability header/WebP blob response and rejection of non-success response.
- Code commits: `507832485ae4497e4054847de4ce03c207b870b9` (fix), `1baf92efe8a4fa6da8fc97de9958de286fb89d34` (tests). CI run `47558729430` pending at checkpoint.
- Next: verify exact commit CI and Pages deployment; then Owner tests both private previews, payment Verify/Reject and fulfilment; Admin confirms read-only and previews both screenshots. After acceptance, delete only the exact synthetic fixtures and private R2 objects and verify zero leftovers.
- Checkout frontend/server flags remain false; four-business plan test remains on hold.
