# Phase 0 — Read-only Technical Audit

**Date:** 4 December 2026 (PKT)  
**Scope:** Owner-approved Phase 0 of `docs/BUSINESS_GROWTH_OWNER_STORE_MASTER_PLAN.md`  
**Mode:** Read-only discovery. No application code, database schema/data, RLS, Auth settings, R2 objects, Cloudflare configuration or production business records were changed.

## 1. Executive summary

The project already has substantial foundations. The next implementation should extend existing systems rather than create parallel systems.

| Area | Verified current state | Gap against new requirements |
|---|---|---|
| Public directory | 566 published businesses; Supabase-backed public directory and in-memory cache | Category/profile first load fetches the full directory and related datasets; no automatic first-visit public snapshot |
| Offline | PWA shell, IndexedDB public directory snapshot, Cache Storage assets/images, explicit Offline Data download | Snapshot is opt-in/manual; online slow-network cache-first fallback and automatic snapshot refresh are not implemented |
| Owner accounts | Supabase Auth, direct Owner registration/approval, password-change requests, multi-listing assignment workflow | Dedicated Admin UI to create a new Owner with temporary password for an existing published business is not present in the Owners page |
| Owner multi-business | `businesses.owner_id` one-to-many model; Owner Portal loads all rows by Owner ID; Admin Manage Listings supports multiple listings | Live data currently has 11 linked Owners, each with one business; no current linked Owner demonstrates multiple businesses |
| Login protection | Supabase Auth password login and generic rate-limit infrastructure for other operations | No project-owned 5-attempt/15-minute progressive login lockout or Super Admin reset workflow found |
| Owner presence | Anonymous site analytics sessions have `last_seen_at` | No authenticated Owner heartbeat/presence state or 2-minute online/offline calculation found |
| WhatsApp | Business WhatsApp field and Free-plan WhatsApp entitlement already exist; public `contact_whatsapp` site setting exists | No separate per-business enabled toggle; no global floating Admin WhatsApp component; current Admin Settings UI does not expose a clear editor for this setting |
| Subscriptions | Free/Basic/Premium, Admin Finance, immutable receipt ledger, adjustments and daily expiry job | Current prices/limits differ; Free is forever; no 40/30/30 scheduled yearly instalments or Free expiry/grace policy |
| Products/offers | Basic product and offer tables and Owner approval workflow | Product hard cap is 2; no variants, product gallery, orders, checkout, inventory or store customer records |
| Reviews/QR | Owner review replies and paid-plan business QR poster already exist | Reuse existing features; do not duplicate them |
| Analytics | Business counters, business events, daily stats, site analytics events/sessions and Admin/Owner analytics | No product/offer-specific view-to-conversion event model |
| R2 media | Public/private R2 buckets and capability-based upload paths exist | New product/offer/evidence uploads must extend the current capability and compression pipeline |

## 2. Public performance and offline findings

### 2.1 Category page empty-state flash — source-confirmed

- `src/pages/Categories.tsx` initializes `categories` to an empty array.
- It starts `fetchCategoriesWithCounts()` and `fetchPublicSiteSettings()` asynchronously but has no initial loading state and no catch/error state around the combined request.
- The render immediately treats `filtered.length === 0` as a genuine empty result and displays **“No matching categories”** before the asynchronous request resolves. This matches the reported transient empty-category behavior.
- `src/pages/CategoryDetail.tsx` already has `metaLoaded`, `metaError` and skeleton/loading handling for its metadata and listing request. Preserve that behavior while improving the shared data path.

### 2.2 Expensive first-load query pattern — source-confirmed

`fetchCategoriesWithCounts()` in `src/lib/api.ts` loads categories plus `fetchGitHubBusinesses()` and calculates category counts in the browser.

On a cold directory cache, `fetchGitHubBusinesses()`:
1. Fetches every published business row (566 live rows in this audit; no pagination in this function).
2. Fetches categories, areas, plans, active offers and approved reviews as separate requests.
3. Joins those datasets in the browser.

The Categories route additionally fetches public site settings. Therefore a cold Categories visit can issue approximately eight database reads before useful category cards are ready. The current in-memory business cache helps later calls in the same page session, but it is not a persistent first-render cache.

`fetchBusinessBySlug()` also calls `fetchGitHubBusinesses()` and resolves a single business from the complete in-memory directory. A first business-profile visit therefore loads the full published directory and related data instead of requesting the single public business row and its necessary related records.

### 2.3 Offline/cache behavior

- The existing offline directory is an explicit user-triggered download from the Offline Data route.
- Structured public snapshots are stored in IndexedDB; static assets/images use Cache Storage.
- Offline reads use the saved snapshot when `navigator.onLine` is false. The normal online path generally queries Supabase directly; a slow/failed online request does not consistently fall back to the last good snapshot.
- Public update checks run on reconnect/visibility and periodically (five minutes in the AppShell). A public Realtime broadcast invalidates the in-memory directory cache and notifies active pages.
- These mechanisms do not automatically download and atomically replace the persisted IndexedDB snapshot after an Admin edit. The visitor can be told an update is available, but the stored offline snapshot is not automatically refreshed by the Realtime invalidation.
- Existing privacy boundary is correct: offline downloads are intended for public anonymous-RLS-approved data only. Do not cache Owner/Admin/auth/customer/order/payment/evidence data or queue submissions offline.

**Recommended direction:** continue `docs/OFFLINE_FIRST_IMPLEMENTATION_PLAN.md`; first add cache-aware loading and correct loading states, then design a small public-data read path and safe automatic snapshot refresh. Do not add a second cache layer or cache private data.

### 2.4 Performance measurement limitation

Source/query-path analysis is complete, but a real browser timing profile (mobile device, slow network, first visit, repeat visit, offline and reconnect) was not available in this audit. Runtime DNS resolution and the web preview prevented an independent production browser probe. No numeric production LCP/FCP/TTI claim is made. Measure before/after in an approved implementation phase.

## 3. Owner accounts, authentication and presence

### 3.1 Existing account foundations

- `supabase/functions/admin-create-user/index.ts` supports the `owner` role, uses Supabase Auth Admin, validates a temporary password (12–128 characters), creates the profile with `must_change_password=true`, and can conditionally assign one currently unassigned business.
- The helper is exposed by `adminCreateUser()` in `src/lib/api.ts`; the current Admin UI use found is staff creation in `src/components/admin/SystemAndTaxonomy.tsx`. The Owners manager does not currently expose a dedicated Create Owner form for an existing published business.
- The existing public direct Owner registration and Admin activation flow is separate: the Owner registers their own credentials and the Admin activates after business review/verification.
- Owner password-change request and completion workflows already exist. Preserve the existing secure self-service/reset flow.
- `admin-manage-owner-listings` is a permission-checked Edge Function. `OwnersManager` includes Manage Listings and can assign multiple businesses to one active Owner. `fetchOwnerListings()` reads all businesses where `owner_id` equals the signed-in Owner ID.

### 3.2 Live aggregate data (no personal records exposed)

- 17 Owner profiles: 15 active and 2 inactive.
- 566 published businesses.
- 11 businesses are linked to Owner accounts; each of those 11 Owners currently has one linked business.
- 555 published businesses currently have no `owner_id`.
- The database relationship and Admin Manage Listings workflow can support multiple businesses per Owner; current production data does not yet demonstrate a multi-business Owner.

### 3.3 Missing security/presence features

- Login uses `supabase.auth.signInWithPassword()` directly in `src/lib/auth.tsx`. No project-owned failed-login counter, progressive cooldown, 5-failure lockout or Super Admin reset path was found. The generic `rate_limits` table/RPC is used by other Edge Function operations; it is not wired into this client sign-in flow.
- No Owner heartbeat/presence table, Edge Function or client heartbeat was found.
- `site_analytics_sessions.last_seen_at` is anonymous visitor analytics state, not authenticated Owner presence. Do not reuse it as an Owner online indicator.
- Admin Owner financial profile is already available and includes linked businesses and finance records. A full, clearly labelled, strictly read-only view of every Owner dashboard section was not found.

## 4. WhatsApp, business audit and central contact

### 4.1 Business WhatsApp

- `businesses.whatsapp` exists and the Admin business editor has a WhatsApp number input.
- The current schema/plan feature model has no separate `whatsapp_enabled` flag. Public visibility is derived from a valid WhatsApp number and the effective plan's `whatsapp` feature.
- Live published aggregate: 541 businesses have a WhatsApp value; 25 do not.
- Free plan's `whatsapp` feature is already enabled in the live plan catalog. Preserve this entitlement for new Free listings.
- Add the requested Admin enable/disable control as an explicit state, with number selection (dedicated number or same as primary phone); do not infer all historical business preferences from a blank number.

### 4.2 Central Admin contact

- Public `site_settings.contact_whatsapp` exists and is consumed by the Login page and StaticPage.
- The shared AppShell includes a chatbot and offline/PWA UI, but no global floating Admin WhatsApp contact component was found.
- The inspected Admin Settings component manages branding and plan-payment settings but does not show a dedicated editor for `contact_whatsapp`. A clear Admin setting editor and responsive floating contact component remain to be designed.

### 4.3 Business audit metadata

- `businesses` already has `created_by`, `created_at` and `updated_at`; `published_at` is also present.
- Live aggregate: 544/566 businesses have `created_by`; 22 have no creator recorded. `updated_at` is present on all 566.
- There is no direct `updated_by` column.
- `audit_logs` contains 5,268 rows for entity `businesses`; of 4,186 UPDATE events, 2,769 include an actor ID. Audit history is useful, but actor coverage is not complete. Do not fabricate the last editor for rows/events with no reliable actor.
- Proposed implementation should derive actor identity server-side and retain append-only history; backfill only from reliable existing audit events.

## 5. Subscription and Finance findings

### 5.1 Current live plan configuration

| Plan | Current production price | Current relevant limits |
|---|---:|---|
| Free | Free forever | 0 offers, 0 videos, 0 gallery photos; WhatsApp enabled |
| Basic | Rs. 700/month | 2 offers, 1 video, 5 gallery photos |
| Premium | Rs. 1,500/month | 10 offers, 3 videos, 15 gallery photos |

The newly approved prices and Free validity in the umbrella plan are a future policy, not the current production state. Product-photo limits in the proposed store matrix are separate from the existing business-profile gallery limits.

### 5.2 Current expiry job

- `expire_plans_and_offers()` is scheduled daily at 21:00 UTC (02:00 PKT).
- It downgrades paid businesses whose `plan_expires_at` has passed to Free and clears `plan_expires_at`; it expires offers past `valid_to`.
- The function does not implement six-month Free validity, Free expiry reminders, a seven-day Free grace period or unpublishing after that grace period.
- No 40/30/30 yearly installment schedule or per-installment due-date schedule was found.

### 5.3 Existing Finance ledger — preserve it

- `private.plan_assignments` and `private.plan_receipts` are the Finance source of truth. Assignments retain business/Owner/plan, standard price, agreed fee, waived amount and period dates.
- Receipt records are append-only; correction/reversal is handled through separate adjustment records and approval workflows.
- Admin can assign plans, record an initial or later partial receipt and track outstanding balances. Owner plan requests are currently monthly.
- The ledger does not currently express the newly requested effective-dated public monthly/yearly price catalogue or a 40/30/30 due-date schedule.
- New pricing must be introduced through effective-dated configuration and immutable assignment price snapshots. Existing Rs. 700/Rs. 1,500 history and all active assignments/receipts must remain untouched.

## 6. Store, products, orders and customer engagement

### 6.1 Existing product/offer model

- Live `business_products` has one active row in this audit. Its schema is a simple catalogue: name, description, one price, one `image_url`, active flag and sort order.
- Database trigger `enforce_business_product_limit()` hard-caps every business at 2 products. Owner UI and `fetchBusinessProducts()` also limit the catalogue to 2.
- No custom variant model, multiple product photos, SKU, stock quantity/history, low-stock threshold, cost price or product-level video model was found.
- Live `offers` has zero rows. Current offer schema contains title, description, one image URL, validity dates and status. It has no linked product, discount fields, terms, gallery or video URL fields.
- Existing offer entitlement limits are Basic 2 and Premium 10; preserve these unless a separately approved plan change says otherwise.

### 6.2 Checkout and store operations

No dedicated database tables for customer orders, checkout, customer accounts/records, inventory/stock, product variants or customer store-payment evidence were found. The existing `owner_payment_correction_requests` and plan receipt ledger relate to subscription Finance; they are not customer store orders/payments.

Therefore guest checkout, bank/JazzCash/Easypaisa customer payments, mandatory transaction ID + screenshot, Owner payment verification, COD configuration, delivery areas, stock accounting, customer records and business sales/expense accounting are new work.

### 6.3 SEO and sharing

- Business profile SEO already builds canonical metadata and Business JSON-LD; business sharing and the profile URL already exist.
- A branded QR poster is generated client-side for Basic/Premium business profiles and points to the canonical business profile URL. Reuse it; no duplicate QR service is needed.
- Dedicated indexable product and offer detail routes with their own canonical/social metadata were not found. The existing business profile and offers directory do not satisfy product-specific public URLs.

## 7. Reviews and analytics

- Reviews already have `owner_reply` and `owner_reply_at`; Owner Portal's `ReviewsReply` UI lets the Owner reply to approved public reviews. Extend this workflow only if additional review-management requirements are approved.
- Existing analytics include business counters, `business_events`, `daily_business_stats`, `site_analytics_events` and `site_analytics_sessions`, plus Admin and Owner analytics views.
- Live aggregate at audit time: 9,727 site analytics events and 1,171 sessions.
- Current site event names are `page_view`, `engagement`, `cta_click`, `content_share` and `search_summary`; entity types include business, news, authority profile, category and area. Product/offer view, inquiry, add-to-cart and order-conversion event types were not found.
- Add product analytics by extending the current privacy/rate-limit/retention model; do not create a duplicate analytics system or invent historical conversions.

## 8. Security, migration and infrastructure checks

### 8.1 Supabase/RLS

- Read-only catalog check found 48 public tables and RLS enabled on all 48.
- Supabase Security Advisor currently reports 19 authenticated-executable SECURITY DEFINER functions, one warning that Auth leaked-password protection is disabled, and two RLS-enabled/no-policy informational findings (private analytics gateway tokens and R2 media capabilities).
- These SECURITY DEFINER functions must be reviewed individually. Some are intentionally exposed RPCs with internal permission checks; do not blanket-revoke or change them without reading each function's authorization logic.
- Performance Advisor reports 10 unindexed foreign keys, 19 unused indexes and 3 multiple-permissive-policy warnings. These are review candidates, not permission to make broad index/policy changes in this audit.

### 8.2 Migration history reconciliation warning

- Repository contains 135 SQL migration files; the live Supabase migration ledger contains 157 entries.
- Name comparison found 133 live entries with a matching repository migration name, 24 live migration names without a same-name repository file, and 3 repository migration filenames without a same-name live ledger entry.
- Several matching migration names have different version timestamps between the repository and live ledger. The baseline is also represented differently.
- This matches the permanent working-rule warning. Before any schema change, reconcile the exact live function/table/policy definitions and migration history. Never replay the baseline, run an unreviewed `db push`, or infer that a migration is unapplied solely from a timestamp mismatch.

### 8.3 Cloudflare R2

- Cloudflare access is connected and read-only account inspection succeeded.
- Current Pages project is `hello-sadiqabad`, production branch `main`, with canonical `hellosadiqabad.com` domain.
- R2 buckets exist: `sadiqabad-media-public` and `sadiqabad-media-private`.
- The current R2 migration plan records the public media custom domain and capability-based upload lifecycle. It also records that the legacy bulk copy migration was stopped by the Owner and must not be reopened.
- Current image uploads use R2 capability issuance and `/api/media/upload`, with compressed WebP and server-side size/type checks. Product/offer/evidence upload paths must extend this pipeline and the existing public/private bucket split; do not create a second media API or restore Supabase Storage uploads.
- The legacy attached R2 plan's early generic Worker/presigned-upload proposal is historical context, not the current implementation contract. Current repository R2 plan/source and permanent rules take precedence.

### 8.4 Current documentation release verification

- Audited GitHub `main` HEAD: `16d37fd4874a7157d5c186e3b03170607b840fe6`.
- GitHub CI run `47199843133`: completed successfully for that exact commit.
- Cloudflare Pages production deployment `9df3dc4a-a4f1-4f68-92c2-f2161e292eda`: deploy stage succeeded for that exact commit.
- These are documentation-only release checks; they do not imply any application feature was implemented or that live browser performance was measured.

## 9. Recommended next phase

**Recommendation: Phase 1 — Public performance and offline correctness**, because it addresses the first and most visible user-reported issue and can be scoped without touching Auth, Finance or store schemas.

Suggested narrow first implementation slice (requires separate Owner approval):
1. Add an explicit loading/error state to `Categories.tsx`; never render an empty category state before the request has resolved.
2. Add focused tests for loading, successful empty result, request failure, retry and realtime refresh.
3. Profile and reduce the category page's cold-start data path; avoid downloading every business, all reviews and offers just to count category listings. Prefer a safe aggregate/count query or a small public category-count RPC after exact RLS/function review.
4. Keep last-known-good public snapshot fallback separate from online authoritative data and test private-data exclusion.
5. Do not change the offline download contract or introduce automatic background downloads until storage, bandwidth and atomic replacement behavior are designed and approved.

**No application implementation is included in this audit.** Wait for Owner approval before starting Phase 1.
