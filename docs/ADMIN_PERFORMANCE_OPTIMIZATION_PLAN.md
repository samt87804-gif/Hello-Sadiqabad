

## Production Admin data request warning — 5 December 2026

- [x] Investigated the reported `1 admin data request(s) failed or timed out` toast using production Supabase request logs. The shared Admin business-list request returned HTTP 300 for the Businesses query embedding `categories(...)` and `areas(...)`; other inspected requests, including `admin_dashboard_counts`, returned HTTP 200.
- [x] Read-only live schema inspection confirmed the exact relationships: `businesses_category_id_fkey`, `businesses_area_id_fkey`, and `businesses_plan_code_fkey`.
- [x] Fixed Admin business list and detail projections to explicitly bind category, area and plan embeds to their exact foreign-key constraints. Reused the detail projection for the Owner listings and published-business ID lookup queries so the same ambiguous embed is not left elsewhere.
- [x] Added a regression test ensuring the explicit FK hints remain in the shared query definitions.
- [x] No database migration, RLS/permission, production data, Auth, storage or business records were changed.
- [x] GitHub CI run `47514781419` passed both build and Edge Functions jobs. Exact-commit Cloudflare Pages deployment `a40388f1-6e44-4206-8a88-eff7c6dd16ca` succeeded for `451843da365cd9827da3e0a0dab5ece90a6f0757` and has canonical alias `https://hellosadiqabad.com`.
- [ ] Authenticated Admin manual verification remains pending: Moderation Queue, Business Field Approval, Businesses, Data Quality and other Admin tabs should be opened/reloaded and checked for the warning and normal list data. Do not mark owner acceptance complete until the Owner confirms.
# Admin Business & Data Quality Performance Optimization Plan

**Owner decision:** 25 November 2026. Desktop is affected more than mobile. Initial Phase 1 optimizations are implemented and deployed; full acceptance remains open pending authenticated browser measurements and interaction QA.

## Scope
- Admin Business page and its tabs, lists, moderation panels and detail views.
- Admin Data Quality page, reports, checks, tables, filters and exports.
- Shared Admin shell/state/query infrastructure only where profiling proves it is a cause.

## Audit checklist
1. Measure cold route load, warm route load, time to first usable interaction, click-to-response latency and memory on representative desktop.
2. Inspect route imports and Admin shell for eager imports of heavy sections; use route-level lazy loading and tab/panel-level lazy loading where safe.
3. Inspect network waterfall and Supabase calls: repeated requests, duplicate subscriptions, over-fetching, N+1 queries, unbounded result sets, sequential independent reads and stale request races.
4. Inspect table/list rendering, expensive JSON/payload previews, images, charts, modal trees and React re-render profiles.
5. Inspect search, sort, filters, pagination and export behavior; keep export complete while limiting the initial visible dataset.
6. Inspect query cache/invalidation and state retention when switching tabs; avoid refetching unchanged data unnecessarily without showing stale data as current.
7. Ensure loading/error/empty/retry states do not freeze unrelated controls.
8. Preserve Admin permissions, moderation actions, audit events, filters, exports and data integrity.

## Candidate optimizations (only after evidence)
- Lazy import heavy routes and tab content.
- Server-side pagination and filtering for large tables; bounded page size and stable ordering.
- Select only needed columns and defer detail-only fields until a record is opened.
- Debounce text search; cancel or ignore stale requests.
- Parallelize independent requests when dependencies allow.
- Memoize expensive derived views only when profiling identifies repeated work.
- Virtualize very long lists only if it preserves keyboard/screen-reader behavior and row actions.
- Lazy-load previews and non-critical media.
- Keep data-quality calculations server-side or incremental only if correctness and auditability can be preserved.

## Safety
- Do not delete records, reduce data retention or hide errors to make the page look faster.
- Do not weaken RLS or permissions.
- Do not silently change filters, sort order, export completeness or moderation semantics.
- Avoid broad refactors and dependency changes without a demonstrated need.

## Acceptance evidence
- Before/after desktop measurements for both routes, with dataset size and environment recorded.
- Mobile smoke test to ensure no regression.
- Tests for loading, empty, error/retry, pagination, search, filters, detail panel, approve/reject/edit and export.
- Confirm only authorized Admin users can access records/actions.
- TypeScript, relevant tests, production build, CI and deployment evidence recorded separately.


## Phase 0 audit findings

The repository/live-system findings and exact database baseline are recorded in [Final Product Expansion Phase 0 Audit](archive/FINAL_PRODUCT_EXPANSION_PHASE0_AUDIT.md). Confirmed code-level causes include all-tab data fetching on every reload, eager imports of large Admin manager modules, an unbounded business-card list and repeated full-array scans for Data Quality category counts. The joined business query returned 697 rows and executed in 5.347 ms in the audit database context; this is not a browser or authenticated UI timing. Capture real desktop and mobile before/after interaction traces before acceptance.


## Phase 1 implementation checkpoint — 25 November 2026

**Implemented on `main`:**
- Admin tab managers are now lazy-loaded; inactive large manager modules are not imported into the initial Admin route bundle.
- Admin data loading is scoped to the active tab instead of issuing the former 19-request all-tabs batch on every tab load/reload. Dashboard counts remain available for navigation badges.
- Global Admin quick search lazily loads the business, lead and owner datasets after a short input delay when those datasets have not already been loaded.
- Business list filtering is memoized and both desktop table and mobile cards render 50 records per page. Existing filtered selection/bulk actions continue to operate over the full filtered set.
- Data Quality issue derivation/filtering is memoized, category counts are computed in one pass, issue-chip counts are computed in one pass, and matching records render 50 per page. CSV export still exports the complete filtered result, not just the visible page.

**Verification evidence:**
- Commit: `6009012c143e90dbbcce1dfc2fddaa79c3fa2872`.
- GitHub CI: [run 45585636119](https://github.com/samt87804-gif/Hello-Sadiqabad/actions/runs/45585636119) — both build and Edge Functions jobs passed. Build job passed `npm ci`, high/critical npm audit gate, TypeScript typecheck, automated tests and production build.
- Cloudflare Pages production deployment: `759c75f9-d12d-45ec-a94d-196953c9ba19`, status success, commit hash matches, canonical production alias `https://hellosadiqabad.com`.
- No database migration, RLS policy, Storage policy, production record or Auth setting was changed.

**Still required before Phase 1 acceptance:**
- Authenticated desktop cold/warm route-load and click-to-response measurements before/after.
- Real browser/mobile checks for search, filters, page navigation, select-all/bulk actions, edit/detail modal, moderation actions and complete CSV export.
- Permission/empty/error/retry regression checks in an authenticated session.
- Do not claim a numerical UI speed improvement from the database-only 5.347 ms query baseline. The browser performance trace was not available in this session.


## Phase 1 follow-up — narrow business list payload (25 November 2026)

A second implementation slice is now on `main`:

- `fetchAdminBusinesses()` uses an explicit allowlist for fields needed by BusinessManager, Data Quality and linked inquiry/review/moderation summaries instead of `select('*')`.
- The list projection no longer fetches the full plan relation. Category and area relations are limited to the fields displayed in the list and quality audit.
- Full business row details are fetched by ID only when an Admin opens the edit modal. Existing edit form fields and update behavior continue to use the complete row.
- Existing list filters, 50-row client pagination, full-filter bulk selection and Data Quality complete filtered CSV export remain intact.

**Verification:** latest commit `4ed8f50042928896064f3925f8e8f203e0951de7`; [GitHub CI run 45587036171](https://github.com/samt87804-gif/Hello-Sadiqabad/actions/runs/45587036171) passed both jobs, including TypeScript, automated tests, dependency gate, production build and Deno Edge Function typecheck. Cloudflare Pages deployment `51d981f8-e50a-400d-af08-ae5e14481940` succeeded for this exact commit with canonical alias `https://hellosadiqabad.com`.

**Acceptance remains open:** this is source-level optimization plus CI/deployment evidence, not authenticated browser profiling. Desktop cold/warm load and click latency, real Admin permission/action checks and mobile smoke tests still need a signed-in browser session. No performance milliseconds are claimed.


### Database projection comparison (read-only, 25 November 2026)

A fresh `EXPLAIN (ANALYZE, BUFFERS, FORMAT JSON)` comparison was run against the live 697-row business dataset after the explicit projection change:

- Prior broad projection (business + full category + full area + full plan): planner estimated row width **2,676 bytes**.
- New projection (27 business columns + four Category columns + four Area columns; no Plan join): planner estimated row width **1,419 bytes**.
- Estimated row-width reduction: approximately **47%**.
- Both queries returned 697 rows. The observed execution times in this pair were not treated as a valid before/after speed comparison because cache state differed; no UI or database speed percentage is claimed.
- This is SQL planner evidence only. Network payload and authenticated browser timings remain outstanding.


## Current-main continuation audit — 25 November 2026

- [x] Re-read the current `main` Admin implementation and compared it with the existing Phase 1 optimization checkpoint. The current source retains lazy Admin manager imports, active-tab/permission-gated loading, explicit business-list projection, 50-item Business/Data Quality pagination, one-pass Data Quality counts and 30-second in-memory data reuse.
- [x] Reconfirmed that the current child-action reload path can force fresh reads and failed refreshes remain retryable; no database, RLS, permission or Admin data changes were made in this audit.
- [ ] Authenticated Admin desktop cold/warm timings, click-to-response traces, mobile smoke and permission/error/action regression acceptance remain open. No authenticated Admin session was available in this browser test, so Phase 1 is still **in progress / not accepted**.


## Authenticated browser acceptance runbook — 25 November 2026

- Added [`ADMIN_PERFORMANCE_ACCEPTANCE_RUNBOOK.md`](ADMIN_PERFORMANCE_ACCEPTANCE_RUNBOOK.md) with a reproducible browser timing capture, desktop/mobile smoke checklist, permission/privacy checks and evidence table.
- This prepares the remaining acceptance but does not complete it. Authenticated measurements and functional regression evidence must still be captured from an authorized browser session. No timing values or checkboxes were fabricated.


## Owner-confirmed Businesses smoke — 26 November 2026

- The owner reviewed the production Businesses Directory and confirmed the list and pagination are working. The screenshot showed 677 businesses, 50 items per page and 14 pages; the owner confirmed the next-page navigation behaved correctly.
- This is a manual functional smoke confirmation only. It does not provide cold/warm route timing, click-to-usable latency, Data Quality acceptance, mobile viewport evidence or permission/error/retry regression evidence.
- Latest main CI run [45681595223](https://github.com/samt87804-gif/Hello-Sadiqabad/actions/runs/45681595223) passed and Cloudflare production deployment `b6c15c02-79fc-44de-b8df-eaca3998ced6` succeeded. Phase 1 remains **in progress / not accepted** until the remaining authenticated evidence is captured.
