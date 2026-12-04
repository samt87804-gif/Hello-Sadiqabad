# Owner Login Abuse Protection & Presence — Phase 2B Plan

**Status:** Approved workstream; implementation not yet started  
**Date:** 4 December 2026 (PKT)  
**Repository:** `samt87804-gif/Hello-Sadiqabad` — `main` only  
**Umbrella requirements:** `docs/BUSINESS_GROWTH_OWNER_STORE_MASTER_PLAN.md`

## 1. Scope and sequence

Phase 2B is split into two narrow releases:

1. **2B-1 — Login abuse protection:** route password login through a server-enforced control, count consecutive failures, apply a 15-minute lock after five failures, increase cooldown progressively on repeated lockouts, provide a Super Admin-only reset, and audit lock/reset actions.
2. **2B-2 — Owner presence:** authenticated heartbeat, Online while the heartbeat is fresh, Offline after 2 minutes, PKT last-seen display, and private permission-checked Admin visibility.

Do not combine the two releases into one large deployment. Complete and manually accept 2B-1 before starting 2B-2.

## 2. Read-only audit findings (4 December 2026)

- `src/lib/auth.tsx` currently calls `supabase.auth.signInWithPassword()` directly.
- Existing `public.rate_limits` has only `key text`, `window_start timestamptz`, and `count integer`; RLS policy `rate_limits_deny_all` denies anon/authenticated access.
- Existing `public.check_rate_limit(p_key,p_limit,p_window_seconds)` is SECURITY DEFINER and is already used by other Edge Function paths. It is a generic fixed-window counter, not a consecutive per-account login lockout. Do not repurpose it in a way that changes existing rate-limit behavior.
- The live migration ledger diverges from the repository migration baseline. Latest verified live migration in this audit: `20261203090140_free_plan_whatsapp_entitlement`. Reconcile exact live schema and migration history before any DDL.
- The existing Owners Admin screen is in `src/components/admin/GrowthAndOps.tsx`; inspect its current permission gates and data loading before adding a reset control.
- Supabase Auth password verification must remain the source of truth. Never store passwords or raw credentials in the lockout table, audit log, analytics or browser storage.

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

- [ ] Inspect current Owners manager UI, Admin permissions, auth state/session APIs, function config, Edge Function deployment settings, existing audit schema and all rate-limit call sites.
- [ ] Inspect live schema, migration ledger, grants, RLS and existing SECURITY DEFINER functions before proposing a migration.
- [ ] Add a private lock-state table and atomic, narrowly granted server-side operations; add indexes/retention as justified.
- [ ] Add the password-login gateway Edge Function with generic errors and abuse controls.
- [ ] Replace direct password sign-in in `src/lib/auth.tsx` while preserving current session persistence, role hydration, inactive Owner handling and first-login password redirect.
- [ ] Add a Super Admin-only reset Edge Function and Admin UI control.
- [ ] Add tests for 1–4 failures, fifth failure, lock expiry, successful-login reset, concurrent attempts, repeated cooldown escalation, capped cooldown, unknown email, Auth outage, IP/network abuse, reset authorization, reset audit failure and generic public messages.
- [ ] Confirm password recovery, refresh, sign-out, inactive Owner behavior, first-login password change and existing staff/Admin login remain functional.
- [ ] Run TypeScript, full automated tests, production build, Edge Function checks and exact-commit CI.
- [ ] Deploy Edge Functions and Pages only after code/schema are mutually compatible; verify exact commit and production endpoints.
- [ ] Provide manual acceptance steps and keep Owner acceptance pending until the Owner confirms.

## 5. Owner presence — separate 2B-2 release

- [ ] Add authenticated heartbeat; derive Owner identity from the verified JWT, never from a client-supplied Owner ID.
- [ ] Store presence as private operational data; do not reuse anonymous `site_analytics_sessions`.
- [ ] Online requires a heartbeat no older than 2 minutes; stale/missing heartbeat is Offline.
- [ ] Show PKT last-seen only to authorized Admin/Super Admin users.
- [ ] Ensure Owner can update only their own heartbeat and cannot read other Owners' presence.
- [ ] Never expose presence publicly or include it in public offline snapshots.
- [ ] Test spoofed Owner IDs, cross-Owner reads, expired sessions, stale heartbeat, reconnect, multiple tabs/devices and Admin permission boundaries.

## 6. Current manual acceptance status

Phase 2A: Owner confirmed only these UI checks on 4 December 2026:
1. Admin → Owners → Create Owner Account opens.
2. Dropdown contains only published, unassigned businesses.
3. Required fields are present/validated.
4. Identity verification checkbox is present.

This does **not** yet confirm successful Auth account creation, assignment, one-time temporary password handling, first-login password replacement or duplicate-email rejection. Keep those end-to-end checks pending.

## 7. Next safe action

Implement 2B-1 in isolation after reviewing the exact live schema/function grants and current UI. Do not start presence until login protection has passed automated checks, exact-commit CI/deployment verification and Owner manual acceptance.
