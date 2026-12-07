# GitHub Static Business Dataset Retirement — Implementation Plan

**Owner approval:** 2 December 2026. Approved scope: remove only the public 382-record GitHub business dataset; preserve demo fixtures; Supabase must remain completely untouched.
**Repository:** `samt87804-gif/Hello-Sadiqabad` — direct `main` only.
**Status:** Implementation committed in stages; automated CI, Pages deployment and production smoke checks pending.

## Safety boundary

- No Supabase SQL, migration, database API write, Storage operation, Auth/RLS/permission change, Cloudflare infrastructure setting or DNS change is in scope.
- Preserve `src/lib/seedData.ts` demo fixtures.
- Remove the public static dataset files under `public/data/businesses/`.
- Preserve only minimal legacy QR compatibility metadata: historical slug + stable Supabase business ID. Never use that metadata as a business listing or display data.
- Legacy slugs resolve only to the exact ID when that record is currently published in Supabase.
- Existing IndexedDB offline packages are not directly erased. A source-version fingerprint change must make older packages offer a fresh download; the existing atomic replacement keeps the previous package until a complete new one is saved.

## Inventory confirmed from GitHub main

- `public/data/businesses/index.json`: 382 declared records.
- Three JSON chunks: 333 records.
- One gzip/base64 chunk: 49 records.
- Three JSON chunks contain 123 stable databaseId + historical slug pairs; preserve these as compatibility-only mappings (plus the two previously verified explicit aliases). 93 had previously been confirmed as changed-slug matches; the registry safely validates every alias against currently published Supabase rows at runtime.
- `src/lib/seedData.ts` is separate demo fixture data and remains unchanged.
- `functions/sitemap.xml.js` already builds business sitemap entries exclusively from currently published Supabase rows; no static business sitemap source was found.

## Implementation checklist

- [x] Re-read master project instructions, canonical repository rules, handoff, roadmap, offline plan, QR compatibility plan and relevant source files.
- [x] Replace static snapshot-derived alias generation with a minimal 125-entry historical slug/ID registry (123 snapshot mappings + 2 existing verified aliases).
- [x] Make the public business loader Supabase-only. On missing connection/query failure, throw rather than show retired GitHub listings.
- [x] Keep offline directory reads from the user's already-downloaded IndexedDB snapshot; ensure the offline-download endpoint builds the complete business set from Supabase only.
- [x] Add an offline content-version source-contract salt so existing packages are prompted to refresh to the Supabase-only directory without deleting local data.
- [x] Update crawler legacy QR resolution to use the minimal ID registry and current published-row lookup; remove HTTP reads of retired static files.
- [x] Update crawler regression mocks to no longer require static JSON endpoints.
- [x] Delete the five public static dataset files (index + four chunks) from current GitHub main tree. Git history retains the previous versions; no history rewrite.
- [x] Preserve demo fixtures and verify no Supabase tool/write was used.
- [ ] Run TypeScript, full automated tests and production build.
- [ ] Verify GitHub Actions CI for the exact final application commit.
- [ ] Verify Cloudflare Pages deployment for the exact final application commit and canonical alias.
- [ ] Production smoke test: normal business listing/search/profile, legacy QR slug redirect, sitemap excludes crawl-only entries, no static dataset requests, offline update notice.
- [ ] Owner manual acceptance.

## Rollback

- GitHub recovery is possible by reverting the narrowly scoped application commits and restoring the removed files from Git history. No database rollback is required because no database change is made.
- If any production smoke check fails, do not report success; revert the relevant code/data commits on main and verify Pages redeployment.
- Existing visitor offline snapshots are preserved until a new verified snapshot atomically replaces them.

## Final evidence

Pending CI, deployment and production checks. Owner manual acceptance remains pending until confirmed.


## Verification checkpoint — 2 December 2026

- [x] Fixed the duplicate `fetchGitHubBusinesses` declaration identified by the first Pages build logs; no duplicate remains in current source.
- [x] Cloudflare Pages build and deploy succeeded for exact app commit `e9a936276dd362c78e1be9a35341c24be38a131a`; deployment `74548381-5f4d-4cfc-8dd9-69cac816ec9f` is attached to canonical `https://hellosadiqabad.com`.
- [x] Production homepage returned HTTP 200 through Browser Rendering and retained the expected homepage title.
- [x] Current GitHub main confirms the retired dataset index is absent; `src/lib/api.ts` and crawler handler no longer contain `/data/businesses/` references; the 5 dataset files are absent and `src/lib/seedData.ts` remains present.
- [x] No Supabase tools or writes were used during implementation. No migration or database operation was run.
- [ ] GitHub combined CI statuses are not returned by the connected status endpoint; TypeScript and full automated tests remain unverified.
- [x] Production sitemap returned HTTP 200 and its observed business URLs are generated from the Supabase-backed sitemap handler; the handler source contains only the live published-business query.
- [ ] Browser Rendering rate-limited the static asset and legacy QR checks; public 404 and legacy crawler redirect remain unverified. Client-side directory/search behavior also remains unverified.
- [ ] Owner manual acceptance remains pending.
