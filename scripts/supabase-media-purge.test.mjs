import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import testCase from "node:test";

const read = (path) => readFile(new URL("../" + path, import.meta.url), "utf8");

testCase("completed legacy Supabase purge endpoint is permanently disabled", async () => {
  const [edge, config, ui] = await Promise.all([
    read("supabase/functions/purge-legacy-supabase-media/index.ts"),
    read("supabase/config.toml"),
    read("src/components/admin/SupabaseMediaPurge.tsx"),
  ]);

  assert.match(config, /\[functions\.purge-legacy-supabase-media\]\s*verify_jwt = true/);
  assert.match(edge, /permanently disabled/i);
  assert.match(edge, /}, 410\)/);
  assert.doesNotMatch(edge, /SUPABASE_SERVICE_ROLE_KEY|\.storage\.from\(|purge_legacy_supabase_media_references/);
  assert.match(ui, /independently\s+verified empty/i);
  assert.doesNotMatch(ui, /functions\.invoke|PURGE SUPABASE IMAGES|Permanently delete Supabase images/);
});

testCase("legacy business and SDK poster upload issuers use R2 capabilities, not Supabase signed uploads", async () => {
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
