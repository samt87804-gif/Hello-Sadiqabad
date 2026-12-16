import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
const root = new URL('../', import.meta.url);
const read = (path) => readFile(new URL(path, root), 'utf8');

test('Authority Profile photo upload uses dedicated Super Admin R2 capabilities and strict WebP compression', async () => {
  const [manager, api, issuer, config, packageJson] = await Promise.all([
    read('src/components/admin/AuthorityProfilesManager.tsx'),
    read('src/lib/api.ts'),
    read('supabase/functions/create-admin-authority-profile-photo-upload/index.ts'),
    read('supabase/config.toml'),
    read('package.json'),
  ]);
  assert.match(manager, /uploadAuthorityProfilePhoto/);
  assert.doesNotMatch(manager, /<AdminImageUpload/);
  assert.match(manager, /auto-compressed WebP/);
  assert.match(api, /AUTHORITY_PROFILE_MAX_ORIGINAL_BYTES = 15 \* 1024 \* 1024/);
  assert.match(api, /AUTHORITY_PROFILE_MAX_COMPRESSED_BYTES = 8 \* 1024 \* 1024/);
  assert.match(api, /maxDimension: 900/);
  assert.match(api, /quality: 0\.86/);
  assert.match(api, /compressed\.compressedBytes >= compressed\.originalBytes/);
  assert.match(api, /create-admin-authority-profile-photo-upload/);
  assert.match(api, /authority-profiles/);
  assert.match(api, /\/api\/media\/upload/);
  assert.match(api, /\/api\/media\/ops/);
  const uploadHelper = api.slice(api.indexOf('export async function uploadAuthorityProfilePhoto'), api.indexOf('export async function fetchAnnouncements'));
  assert.doesNotMatch(uploadHelper, /storage\.from\(['"]Hello Sadiqabad['"]\)\.upload/);
  assert.match(issuer, /row\.role === "super_admin"/);
  assert.match(issuer, /row\.is_active === true/);
  assert.match(issuer, /Only an active Super Admin/);
  assert.match(issuer, /authority-profiles/);
  assert.match(issuer, /bucketScope: "public"/);
  assert.match(issuer, /delete_public/);
  assert.match(issuer, /check_rate_limit/);
  assert.match(config, /\[functions\.create-admin-authority-profile-photo-upload\]\s*verify_jwt = true/);
  assert.match(packageJson, /scripts\/authority-profile-photo-r2\.test\.mjs/);
});
