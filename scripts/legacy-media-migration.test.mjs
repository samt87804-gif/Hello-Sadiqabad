import test from "node:test";
import assert from "node:assert/strict";
import { readFile, mkdtemp, writeFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { spawnSync } from "node:child_process";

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
  assert.match(issuer, /LEGACY_MEDIA_MIGRATION_READ_ENABLED = (?:true|false)/);
  assert.match(issuer, /body\\?\\.action === "manifest"/);
  assert.match(issuer, /listAllObjects/);
  assert.match(issuer, /path_hash/);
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


test("migration CLI dry-run validates a sample manifest without making network calls", async () => {
  const directory = await mkdtemp(join(tmpdir(), "hello-sadiqabad-r2-dry-run-"));
  const manifestPath = join(directory, "manifest.json");
  try {
    await writeFile(manifestPath, JSON.stringify({
      objects: [{
        bucket_id: "Hello Sadiqabad",
        name: "sample/logo.webp",
        metadata: { size: 1234, mimetype: "image/webp" },
      }],
    }));
    const runnerPath = new URL("../scripts/legacy-supabase-r2-migrate.mjs", import.meta.url);
    const result = spawnSync(process.execPath, [runnerPath.pathname, "--manifest=" + manifestPath, "--limit=1"], {
      encoding: "utf8",
      env: { ...process.env, SUPABASE_ACCESS_TOKEN: "" },
    });
    assert.equal(result.status, 0, result.stderr);
    assert.match(result.stdout, /"mode": "dry-run"/);
    assert.match(result.stdout, /no network request was made/);
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
});

test("migration CLI refuses copy mode without a local access token before making network calls", async () => {
  const directory = await mkdtemp(join(tmpdir(), "hello-sadiqabad-r2-no-token-"));
  const manifestPath = join(directory, "manifest.json");
  try {
    await writeFile(manifestPath, JSON.stringify({
      objects: [{
        bucket_id: "Hello Sadiqabad",
        name: "sample/logo.webp",
        metadata: { size: 1234, mimetype: "image/webp" },
      }],
    }));
    const runnerPath = new URL("../scripts/legacy-supabase-r2-migrate.mjs", import.meta.url);
    const result = spawnSync(process.execPath, [runnerPath.pathname, "--manifest=" + manifestPath, "--limit=1", "--execute"], {
      encoding: "utf8",
      env: { ...process.env, SUPABASE_ACCESS_TOKEN: "" },
    });
    assert.equal(result.status, 1);
    assert.match(result.stderr, /SUPABASE_ACCESS_TOKEN/);
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
});
