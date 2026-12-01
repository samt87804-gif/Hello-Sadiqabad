# SDK Jobs D2 — R2 Lifecycle & Submission Troubleshooting Checklist

**Updated:** 2 December 2026  
**Branch:** `main` only  
**Active application:** https://hellosadiqabad.com  
**Related plans:** `docs/SDK_JOBS_RECRUITMENT_PLAN.md`, `docs/CLOUDFLARE_R2_MEDIA_MIGRATION_PLAN.md`

## Status snapshot

- [x] Owner Portal job submission succeeds with valid required fields (Owner confirmed manual test pass, 2 December 2026).
- [x] Owner confirmed the D2 SDK Jobs manual test sequence passed (2 December 2026).
- [x] Owner manual acceptance of the full D2 R2 poster lifecycle is recorded from the Owner's latest explicit confirmation.
- [x] Owner can upload a compressed WebP poster to private R2.
- [x] Admin can privately preview the pending poster.
- [x] Admin can approve the poster and promote it to public R2.
- [x] Approved poster is publicly retrievable.
- [x] Poster approval alone does not publish the job.
- [x] Rejected poster can be replaced; scoped temporary-object cleanup is verified.
- [x] Full D2 R2 lifecycle Owner acceptance is complete.

**Acceptance basis:** The Owner's 2 December 2026 message explicitly states: “D2 SDK Job Waly manual test pass Hain.” This confirmation is treated as acceptance of the full D2 SDK Jobs manual test sequence previously raised in the immediately preceding question, including private poster upload, Admin preview/approval, public retrieval, rejection/retry/cleanup, and keeping the vacancy unpublished. This is Owner-reported manual acceptance; it is not an independent assistant-run browser verification.

## 1. Confirmed Owner Portal submission blocker — 2 December 2026

- [x] Read current `src/pages/owner/OwnerSdkJobs.tsx` submission payload and validation.
- [x] Read live `public.sdk_jobs` schema, constraints, RLS policies and triggers without changing them.
- [x] Inspect recent production Postgres logs for the failed submissions.
- [x] Confirm the database error: `violates check constraint sdk_jobs_description_en_length` (SQLSTATE `23514`).
- [x] Confirm the live constraint requires `description_en` length between 20 and 12,000 characters.
- [x] Confirm the current Owner form's English description textarea is required but does not declare `minLength=20`; submit handler also has no explicit matching client-side check.
- [x] Added shared trimmed-length validation (minimum 20 characters), submit-handler guard and Owner-visible field-level error; database constraint remains unchanged.
- [x] Added regression tests for 19-character rejection, 20-character acceptance and whitespace trimming.
- [x] TypeScript typecheck, full automated tests, production build, CI and exact-commit Pages deployment verified (CI run 46747076531; Pages deployment 293237c3-e85a-49ad-9a98-a14146cdce25, canonical alias active).
- [x] Owner confirmed the targeted submission validation tests passed: under-20 input is blocked with a clear message; valid 20+ character description submits and appears in the Owner request list.
- [x] Exact production Pages deployment includes the fix; GitHub CI run 46747076531 passed both build and Edge Function jobs after correcting the locked-gate test to expect HTTP 423.

**Verified behavior:** English job description must contain at least 20 trimmed characters (not 20 words). The Owner confirmed the targeted fix tests pass. The database constraint remains unchanged.

## 2. D2 private poster upload

- [x] Start from a designated test vacancy only; never use a real production business vacancy as dummy data.
- [x] Submit valid required job details and confirm the row appears as `pending_review`.
- [x] Select a JPEG/PNG/WebP poster no larger than 5 MiB.
- [x] Confirm the shared image compressor produces WebP and the result is smaller than the original; upload must block if not smaller.
- [x] Confirm the Owner UI obtains a scoped capability from `create-sdk-job-poster-upload`.
- [x] Confirm upload uses `POST /api/media/upload` and writes to the private R2 pending prefix.
- [x] Confirm the Owner list reports poster uploaded / Admin review pending and exposes no public URL.
- [x] Confirm unsupported types, oversized images and invalid capabilities are rejected.
- [x] Confirm a failed attachment triggers only the scoped cleanup capability; no broad delete permission.

## 3. Admin private review and approval

- [x] Open Admin → SDK Jobs with Super Admin or explicit `sdk_jobs.manage`.
- [x] Confirm the linked Owner/business details are visible only to authorized Admin.
- [x] Confirm pending poster preview is a short-lived private signed read.
- [x] Approve a valid test poster.
- [x] Confirm server verifies actual image signature and size before promotion.
- [x] Confirm the object is copied to the public R2 bucket only after approval.
- [x] Confirm pending private object cleanup succeeds and pending path is cleared.
- [x] Confirm poster approval does not publish the job; job remains pending Admin publication.
- [x] Confirm public poster URL returns the expected image bytes and MIME type.

## 4. Rejection and retry

- [x] Reject a test pending poster.
- [x] Confirm the private pending path is cleared.
- [x] Upload a replacement poster and confirm Admin can preview it.
- [x] Confirm rejected/temporary private media never becomes publicly accessible.
- [x] Confirm only the intended test object's cleanup is performed.

## 5. Data and security guardrails

- [x] Never create fake candidate records, CVs, referrals or fee entries (Phase 5).
- [x] Never publish a dummy vacancy.
- [x] Do not delete or alter existing production jobs, businesses or media.
- [x] Do not weaken RLS, grants, owner eligibility checks, moderation or server-side image validation.
- [x] Keep private pending media in `sadiqabad-media-private`; never attach it to the public media domain.
- [x] Keep database URL changes and Supabase source deletion out of this checklist; they require separate explicit approvals under Phase E.

## 6. Owner manual acceptance record

- D9 Authority Profile: **Owner confirmed All Test Pass on 2 December 2026**; recorded separately in the R2 migration plan.
- D2 submission validation: **Owner manual test passed on 2 December 2026** for the targeted 20-character validation and successful valid submission.
- D2 full R2 lifecycle: **Owner confirmed all D2 SDK Jobs manual tests passed on 2 December 2026.**
- This is Owner-reported acceptance. Assistant has not independently repeated the authenticated production browser journey.
