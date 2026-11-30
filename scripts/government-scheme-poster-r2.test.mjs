import test from'node:test';import assert from'node:assert/strict';import{readFile}from'node:fs/promises';
const root=new URL('../',import.meta.url);
const read=path=>readFile(new URL(path,root),'utf8');
test('Government Schemes poster uploader uses compressed R2 capability flow and preserves legacy image URL support',async()=>{
 const [component,issuer,helper,config]=await Promise.all([read('src/components/admin/GovernmentSchemesManager.tsx'),read('supabase/functions/create-admin-government-scheme-poster-upload/index.ts'),read('src/lib/governmentSchemePosterMedia.ts'),read('supabase/config.toml')]);
 assert.match(component,/compressImageFile\(file/);
 assert.match(component,/compressedBytes>=compressed\.originalBytes/);
 assert.match(component,/create-admin-government-scheme-poster-upload/);
 assert.match(component,/\/api\/media\/upload/);
 assert.match(component,/\/api\/media\/ops/);
 assert.doesNotMatch(component,/storage\.from\(['"]Hello Sadiqabad['"]\)\.upload/);
 assert.match(issuer,/government_schemes\.manage/);
 assert.match(issuer,/bucketScope:"public"/);
 assert.match(issuer,/delete_public/);
 assert.match(issuer,/check_rate_limit/);
 assert.match(helper,/media\.hellosadiqabad\.com/);
 assert.match(config,/\[functions\.create-admin-government-scheme-poster-upload\]\s*verify_jwt = true/);
});
