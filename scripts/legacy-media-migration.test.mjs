import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const root = new URL("../", import.meta.url);
const read = (path) => readFile(new URL(path, root), "utf8");

test("legacy migration runner is dry-run by default and requires a local Super Admin access token for copy mode", async () => {
  const runner = await read("scripts/legacy-supabase-r2-migrate.mjs");
  assert.match(runner, /if \(!execute\)/);
  assert.match(runner, /SUPABASE_ACCESS_TOKEN/);
  assert.match(runner, /--execute/);
  assert.match(runner, /HELLO_SADIQABAD_MIGRATION_ENDPOINT/);
  assert.match(runner, /database_url_updates: false/);
  assert.match(runner, /source_deletions: false/);
  assert.doesNotMatch(runner, /SUPABASE_SERVICE_ROLE_KEY/);
  assert.doesNotMatch(runner, /AWS_SECRET_ACCESS_KEY|R2_SECRET_ACCESS_KEY/);
  assert.doesNotMatch(runner, /\.storage\.from\(|\.from\([^)]*\)\.update\(|\.from\([^)]*\)\.delete\(/);
});

test("migration source authorization is Super Admin-only and issues only short-lived reads", async () => {
  const [issuer, config, pages] = await Promise.all([
    read("supabase/functions/create-legacy-media-migration-read/index.ts"),
    read("supabase/config.toml"),
    read("functions/api/media/migrate.js"),
  ]);
  assert.match(issuer, /db\.auth\.getUser\(token\)/);
  assert.match(issuer, /profile\?\.role !== "super_admin"/);
  assert.match(issuer, /profile\.is_active !== true/);
  assert.match(issuer, /check_rate_limit/);
  assert.match(issuer, /LEGACY_MEDIA_MIGRATION_READ_ENABLED = false/);
  assert.match(issuer, /createSignedUrl\(objectPath, 120\)/);
  assert.match(issuer, /Hello Sadiqabad/);
  assert.match(issuer, /hs-pending-business-media/);
  assert.match(config, /\[functions\.create-legacy-media-migration-read\]\s*verify_jwt = true/);
  assert.match(pages, /redirect: "error"/);
  assert.match(pages, /LEGACY_MEDIA_MIGRATION_COPY_ENABLED/);
  assert.match(pages, /source_path_sha256/);
  assert.match(pages, /source_sha256/);
  assert.match(pages, /private, no-store, max-age=0/);
  assert.match(pages, /public, max-age=31536000, immutable/);
  assert.doesNotMatch(pages, /\.delete\(|\.update\(/);
});

test("legacy migration scope is fixed by source bucket and never accepts a client destination", async () => {
  const pages = await read("functions/api/media/migrate.js");
  assert.match(pages, /sourceBucket === PUBLIC_SOURCE_BUCKET/);
  assert.match(pages, /sourceBucket === PRIVATE_SOURCE_BUCKET/);
  assert.match(pages, /destination\.bucketBinding/);
  assert.doesNotMatch(pages, /body\?\.destination|body\?\.target_bucket|body\?\.destination_key/);
});
