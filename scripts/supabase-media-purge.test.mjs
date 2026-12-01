import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import testCase from "node:test";

const read = (path) => readFile(new URL("../" + path, import.meta.url), "utf8");

testCase("legacy Supabase purge is Super Admin-only, inventory-bound and image-only", async () => {
  const [edge, config, migration, triggerMigration, ui] = await Promise.all([
    read("supabase/functions/purge-legacy-supabase-media/index.ts"),
    read("supabase/config.toml"),
    read("supabase/migrations/20261201235625_clean_submission_payload_media_refs.sql"),
    read("supabase/migrations/20261201234749_service_role_plan_trigger_context.sql"),
    read("src/components/admin/SupabaseMediaPurge.tsx"),
  ]);

  assert.match(config, /\[functions\.purge-legacy-supabase-media\]\s*verify_jwt = true/);
  assert.match(edge, /PUBLIC_BUCKET = "Hello Sadiqabad"/);
  assert.match(edge, /PRIVATE_BUCKET = "hs-pending-business-media"/);
  assert.match(edge, /profile\?\.role !== "super_admin"/);
  assert.match(edge, /profile\.is_active !== true/);
  assert.match(edge, /contentType\.startsWith\("image\/"\)/);
  assert.match(edge, /expected_fingerprint/);
  assert.match(edge, /CONFIRMATION_PHRASE/);
  assert.match(edge, /purge_legacy_supabase_media_references/);
  assert.doesNotMatch(edge, /sadiqabad-media-public|sadiqabad-media-private/);
  assert.match(migration, /alter column image_url drop not null/);
  assert.match(migration, /strip_legacy_supabase_media_urls/);
  assert.match(migration, /revoke all on function public\.purge_legacy_supabase_media_references/);
  assert.match(migration, /security definer/);
  assert.match(migration, /coalesce\(auth\.role\(\),''\) <> 'service_role'/);
  assert.doesNotMatch(migration, /set public_photo_url = null/);
  assert.match(migration, /update public\\.submissions/);
  assert.doesNotMatch(migration, /update public\\.audit_logs/);
  assert.match(triggerMigration, /coalesce\(auth\.role\(\),''\)='service_role'/);
  assert.match(ui, /confirmation_phrase/);
  assert.match(ui, /expected_fingerprint/);
});

testCase("legacy business and SDK poster upload issuers no longer issue Supabase signed uploads", async () => {
  const [businessUpload, sdkUpload] = await Promise.all([
    read("supabase/functions/create-business-media-upload/index.ts"),
    read("supabase/functions/create-sdk-job-poster-upload/index.ts"),
  ]);

  assert.doesNotMatch(businessUpload, /createSignedUploadUrl/);
  assert.doesNotMatch(sdkUpload, /createSignedUploadUrl/);
  assert.match(businessUpload, /issueR2MediaCapability/);
  assert.match(sdkUpload, /issueR2MediaCapability/);
  assert.match(businessUpload, /data: \{ r2 \}/);
  assert.match(sdkUpload, /data: \{ r2 \}/);
});
