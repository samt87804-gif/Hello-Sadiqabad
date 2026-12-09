import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const source = readFileSync(
  new URL("../../supabase/functions/create-business-media-upload/index.ts", import.meta.url),
  "utf8",
);

test("public submission cleanup capability uses the in-scope session hash", () => {
  const cleanupBlock = source.match(
    /const cleanup = await issueR2MediaCapability\(db, \{([\s\S]*?)\n\s*\}\);/,
  );
  assert.ok(cleanupBlock, "cleanup capability issuance must remain present");
  assert.match(cleanupBlock[1], /session_hash:\s*submissionSessionHash/);
  assert.doesNotMatch(cleanupBlock[1], /sessionKey/);
});

test("business image rate limits remain enabled after failed internal attempts", () => {
  assert.match(source, /business-media:v2:ip:/);
  assert.match(source, /business-media:v2:session:/);
  assert.match(source, /limited\([^\n]*, 8, 3_600\)/);
  assert.match(source, /limited\([^\n]*, 4, 3_600\)/);
});

const cleanupSource = readFileSync(
  new URL("../../supabase/functions/cleanup-business-media-upload/index.ts", import.meta.url),
  "utf8",
);
const ownerEditorSource = readFileSync(
  new URL("../components/owner/ListingEditor.tsx", import.meta.url),
  "utf8",
);

test("Owner logo, cover and gallery uploads use scoped private R2 capabilities", () => {
  assert.match(source, /workflow: "owner_business_image_change"/);
  assert.match(source, /createdBy: ownerUserId/);
  assert.match(source, /r2-business\/owners\//);
  assert.match(ownerEditorSource, /fetch\('\/api\/media\/upload'/);
  assert.match(ownerEditorSource, /cleanup_capability/);
  assert.doesNotMatch(ownerEditorSource, /uploadToSignedUrl/);
});

test("Owner product photos use a separate private R2 workflow and enforce WebP plan capacity", () => {
  assert.match(source, /field === "product" && \(\(mode !== "owner_change" && mode !== "owner_product_submission"\)/);
  assert.match(source, /productPhoto = field === "product" && mode === "owner_change"/);
  assert.match(source, /productSubmissionPhoto = field === "product" && mode === "owner_product_submission"/);
  assert.match(source, /product-submissions/);
  assert.match(source, /workflow: "owner_business_product_submission"/);
  assert.match(source, /: productSubmissionPhoto \? "owner_business_product_submission_cleanup"/);
  assert.match(source, /workflow: "owner_business_product_photo"/);
  assert.match(source, /product_id: String\(body\.product_id\)/);
  assert.match(source, /limits\?\.product_photos/);
  assert.match(source, /"\/products\/" \+ String\(body\.product_id\)/);
  assert.match(source, /business_media_assets[\s\S]*?\.eq\("media_field", "product"\)/);
});

test("Owner offer posters use compressed WebP, private R2 and an approved offer ID", () => {
  assert.match(source, /field === "offer" && \(mode !== "owner_change" \|\| !isValidUuid\(body\.offer_id\) \|\| mime !== "image\/webp"\)/);
  assert.match(source, /workflow: "owner_business_offer_poster"/);
  assert.match(source, /offer_id: String\(body\.offer_id\)/);
  assert.match(source, /media_field: "offer"/);
  assert.match(source, /offerSegment = offerPoster \? "\/offers\/" \+ String\(body\.offer_id\)/);
  assert.match(source, /eq\("media_field", "offer"\)/);
});

test("Owner temporary R2 cleanup remains owner- and business-scoped", () => {
  assert.match(cleanupSource, /r2-business\/owners\//);
  assert.match(cleanupSource, /r2_cleanup_capabilities/);
  assert.match(cleanupSource, /business-media:cleanup:owner:/);
  assert.match(cleanupSource, /business-media:cleanup:ip:/);
  assert.match(cleanupSource, /This image is already attached to an owner image-change request/);
});

test("R2 cleanup tokens are checked against the exact private object and workflow", () => {
  assert.match(cleanupSource, /eq\("object_key", path\)/);
  assert.match(cleanupSource, /eq\("metadata->>workflow", "owner_business_image_change_cleanup"\)/);
  assert.match(cleanupSource, /eq\("metadata->>workflow", "public_business_submission_cleanup"\)/);
  assert.match(cleanupSource, /eq\("token_hash", cleanupTokenHash\)/);
  assert.match(cleanupSource, /eq\("token_hash", capabilityHash\)/);
  assert.match(cleanupSource, /R2 cleanup permission does not match this upload/);
});
