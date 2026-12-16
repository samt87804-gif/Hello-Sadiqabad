# Owner Login Abuse Protection & Presence — Phase 2B Plan

**Status:** Phase 2B-2 Owner presence is implemented/deployed and Owner-confirmed manually passed on 4 December 2026 (release commit `b9a442287cbbee1058f1fe6a999eac429f5fab74`). Phase 2B-1 login-attempt lockout was skipped by explicit Owner direction on 4 December 2026; no billing upgrade or bypassable gateway was introduced.  
**Date:** 4 December 2026 (PKT)  
**Repository:** `samt87804-gif/Hello-Sadiqabad` — `main` only  
**Umbrella requirements:** `docs/BUSINESS_GROWTH_OWNER_STORE_MASTER_PLAN.md`

## 1. Scope and sequence

Phase 2B is split into two narrow releases:

1. **2B-1 — Login abuse protection:** route password login through a server-enforced control, count consecutive failures, apply a 15-minute lock after five failures, increase cooldown progressively on repeated lockouts, provide a Super Admin-only reset, and audit lock/reset actions.
2. **2B-2 — Owner presence:** authenticated heartbeat, Online while the heartbeat is fresh, Offline after 2 minutes, PKT last-seen display, and private permission-checked Admin visibility.

Keep the two releases isolated. The live Supabase organization is on the Free plan, which does not include the Password Verification Attempt Auth Hook needed for genuine server-enforced per-account failed-password handling. Phase 2B-2 presence is complete and manually accepted. The Owner explicitly skipped 2B-1 login-attempt lockout on 4 December 2026; do not substitute a bypassable Edge Function-only login proxy or make a billing change.

## 2. Read-only audit findings (4 December 2026)

- `src/lib/auth.tsx` currently calls `supabase.auth.signInWithPassword()` directly.
- Existing `public.rate_limits` has only `key text`, `window_start timestamptz`, and `count integer`; RLS policy `rate_limits_deny_all` denies anon/authenticated access.
- Existing `public.check_rate_limit(p_key,p_limit,p_window_seconds)` is SECURITY DEFINER and is already used by other Edge Function paths. It is a generic fixed-window counter, not a consecutive per-account login lockout. Do not repurpose it in a way that changes existing rate-limit behavior.
- The live migration ledger diverges from the repository migration baseline. Latest verified live migration in this audit: `20261203090140_free_plan_whatsapp_entitlement`. Reconcile exact live schema and migration history before any DDL.
- The existing Owners Admin screen is in `src/components/admin/GrowthAndOps.tsx`; inspect its current permission gates and data loading before adding a reset control.
- Supabase Auth password verification must remain the source of truth. Never store passwords or raw credentials in the lockout table, audit log, analytics or browser storage.

### Platform capability gate — verified 4 December 2026

- Supabase organization plan is Free (tier_free).
- Official Supabase Auth Hooks documentation lists Password Verification Attempt as available only on Teams and Enterprise plans. This is the native hook that receives user_id and whether a password attempt was valid, and can reject the attempt before Auth completes.
- Supabase's standard /auth/v1/token rate limit is IP-based and shared by password, refresh-token, ID-token and PKCE grants. Lowering it to a five-attempt threshold could also throttle legitimate refresh-token renewal.
- A custom login Edge Function alone cannot guarantee lockout because the public Supabase Auth password endpoint remains directly reachable using the public/publishable key; a caller can bypass the app's gateway.
- Decision: do not ship a false-security, gateway-only lockout. 2B-1 needs either (a) Owner-approved Supabase Teams/Enterprise upgrade so the native Password Verification Attempt hook can be configured, or (b) explicit acceptance of a clearly labelled weaker, best-effort mitigation. No billing/plan change has been made.


## 3. Login protection design requirements

### Server enforcement

- Browser must no longer call the password-token endpoint directly; it calls a dedicated Edge Function which checks lock state before proxying the password grant to Supabase Auth.
- The function must use only the public/publishable Auth key for the Auth password grant. Service-role access is server-side only and used solely for private lock-state writes/reads and audit operations.
- Keep the function's CORS allowlist, request-size/input validation, generic public errors and `Cache-Control: no-store`.
- Return Auth tokens only after a successful Supabase Auth password grant; the client installs the returned session using the existing Supabase client session API and then performs the existing profile/permission hydration and inactive-account checks.
- Do not expose whether an email exists. Failed password, unknown email, locked account and other credential failures must use the same generic public message. A lock response may provide a generic retry-after duration without confirming account existence.
- Add a separate IP/network abuse ceiling so an attacker cannot cheaply rotate email identifiers. Treat proxy IP headers as untrusted unless their origin is guaranteed by the hosting edge; never rely on arbitrary client-supplied IP headers.
- Use a normalized-email one-way digest as the account key. Do not persist raw email in lock-state rows. Apply appropriate retention/cleanup for expired counters.
- Use atomic database operations for increment/check/reset to prevent concurrent requests bypassing the five-attempt threshold. The table must be private or otherwise inaccessible to anon/authenticated clients; no client-side direct grants.
- Five consecutive failed attempts trigger an initial 15-minute lock. Successful authentication clears the consecutive-failure count. Repeated lockouts must increase cooldown progressively, with a finite cap and no permanent lock. The exact escalation schedule must be encoded centrally and covered by tests.
- Do not lock an account merely because a client-side validation error occurred or because the Auth service was unavailable. Distinguish a genuine invalid-credential response from infrastructure/transport failures.
- Do not allow login abuse protection to block refresh-token renewal, sign-out, password recovery or other non-password Auth operations.

### Admin reset and audit

- Only an active Super Admin may reset a lock. Staff permissions such as `owners.create` must not grant this authority.
- Enforce authorization in the Edge Function, not just by hiding the UI control.
- Provide a clearly labelled Admin → Owners reset action with confirmation and optional reason. Do not expose raw lock-state internals.
- Audit lock and reset actions server-side. Include actor ID, event type, timestamp and safe target reference; never include passwords, tokens or raw IP/email credentials.
- Reset must atomically clear current lock and consecutive-failure state. Audit failure must fail closed rather than silently reporting a reset as successful.
- Avoid permanent account lockout and provide a clear recovery path for a legitimate Owner.

## 4. Implementation checklist

- [x] Inspect current Owners manager UI, Admin permissions, auth state/session APIs, function config, Edge Function deployment settings, existing audit schema and all rate-limit call sites.
- [x] Inspect live schema, migration ledger, grants, RLS and existing SECURITY DEFINER functions; verify the Supabase organization plan and native Auth hook availability.
- [ ] Add a private lock-state table and atomic, narrowly granted server-side operations; add indexes/retention as justified.
- [ ] Add the password-login gateway Edge Function with generic errors and abuse controls.
- [ ] Replace direct password sign-in in `src/lib/auth.tsx` while preserving current session persistence, role hydration, inactive Owner handling and first-login password redirect.
- [ ] Add a Super Admin-only reset Edge Function and Admin UI control.
- [ ] Add tests for 1–4 failures, fifth failure, lock expiry, successful-login reset, concurrent attempts, repeated cooldown escalation, capped cooldown, unknown email, Auth outage, IP/network abuse, reset authorization, reset audit failure and generic public messages.
- [ ] Confirm password recovery, refresh, sign-out, inactive Owner behavior, first-login password change and existing staff/Admin login remain functional.
- [ ] Run TypeScript, full automated tests, production build, Edge Function checks and exact-commit CI.
- [ ] Deploy Edge Functions and Pages only after code/schema are mutually compatible; verify exact commit and production endpoints.
- [ ] Provide manual acceptance steps and keep Owner acceptance pending until the Owner confirms.

## 5. Owner presence — 2B-2 implementation checkpoint

- [x] Authenticated heartbeat derives Owner identity from the verified JWT; no client-supplied Owner ID is accepted.
- [x] Presence stored in public.owner_presence, with RLS enabled, explicit deny-all policy for anon/authenticated and table grants restricted to service_role.
- [x] Live migration applied: 20261204084101_owner_presence_foundation; the table stores only user_id and server-generated UTC last_seen_at.
- [x] Owner client sends a heartbeat every 45 seconds while the authenticated Owner session is active and the tab is visible/online; hidden/offline tabs stop sending. Missing/stale heartbeat becomes Offline.
- [x] Online requires a heartbeat newer than 2 minutes; exactly 2 minutes old is Offline.
- [x] Admin → Owners uses a server-verified endpoint. Only active Super Admins or active staff with the existing owners.create permission can read presence.
- [x] UI displays Online/Offline and last-seen time in Pakistan time. Failed presence requests display “Presence unavailable”, not a false Offline state.
- [x] Presence is not added to public APIs, analytics, offline snapshots or public Owner profiles.
- [x] Supabase Edge Functions owner-presence-heartbeat v1 and get-owner-presence v1 are ACTIVE with verify_jwt=true.
- [x] GitHub CI run 47300032858 passed for exact main commit 11cde7954b5a7e557eeb2196899b7c05d8875855: TypeScript, automated tests, production build, dependency audit gate and Supabase Edge Function type-check.
- [x] Cloudflare Pages production deployment 0468242d-5cdb-4126-8498-c6afc2cb2b24 succeeded for exact commit 11cde7954b5a7e557eeb2196899b7c05d8875855; canonical alias https://hellosadiqabad.com verified.
- [x] Both Edge Functions were re-queried after deployment and remain ACTIVE v1 with verify_jwt=true.
- [x] Database grants verified: anon/authenticated have no SELECT/INSERT/UPDATE privilege; service_role has required access. RLS is enabled and deny-all policy is present.
- [ ] Owner/Admin manual acceptance: online after Owner sign-in, heartbeat refresh, offline after 2 minutes without heartbeat, PKT last-seen, staff permission boundary and direct table/API access denial. Production browser behavior is not marked verified until these tests pass.


## 6. Current manual acceptance status

Phase 2A: Owner confirmed the following on 4 December 2026:
1. Admin → Owners → Create Owner Account opens.
2. Dropdown contains only published, unassigned businesses.
3. Required fields and identity-verification checkbox are present and validated.
4. Actual Owner Auth account creation and published-business assignment succeeded.
5. Temporary password reveal/copy handling and first-login password replacement succeeded.

The primary provisioning and first-login journey is manually accepted. Keep duplicate-email rejection and the later, normal Admin-approved password-change workflow as separate negative/returning-user checks until explicitly confirmed.

## 7. Next safe action

Continue with Phase 3 manual acceptance. Phase 2B-1 login-attempt lockout remains intentionally skipped by explicit Owner direction; do not upgrade the Supabase plan or implement a weaker gateway workaround unless the Owner explicitly reopens this scope. Phase 1 remains last after Phases 2–9.

## 8. Owner/Admin manual acceptance — Phase 2B-2

1. Owner: sign in to the production site with an active Owner account and leave the browser tab visible and online for at least 60 seconds.
2. Admin: open Admin → Owners in a separate browser/session. Confirm that the same Owner shows Online and that Last seen is displayed in Pakistan time.
3. Owner: sign out from all Owner sessions or close all Owner tabs. Keep the Admin Owners page open; wait at least 2 minutes plus one 30-second refresh interval. Confirm the Owner changes to Offline.
4. Owner: sign in again and confirm the Admin view changes back to Online within the next heartbeat/refresh cycle.
5. If an existing active staff account has owners.create permission, confirm it can see presence on the Owners page. An active staff account without that permission must not see the page or retrieve presence from the Edge Function.
6. Confirm an Owner account cannot retrieve the Admin presence list and cannot read/write another Owner's presence directly. Database grants and server-side permission checks have already been verified independently; do not alter roles or production records just to manufacture a test case.

Record each result. Do not mark manual acceptance passed until the Owner reports the outcome.

**Owner confirmation — 4 December 2026:** Owner reported all applicable Phase 2B-2 manual tests passed. Phase 2B-2 manual acceptance is complete.
