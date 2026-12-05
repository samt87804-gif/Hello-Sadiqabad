import test from "node:test";
import assert from "node:assert/strict";
import { createPhase6UploadTestObjectKey, isPhase6UploadTestObjectKey } from "../../supabase/functions/_shared/phase6UploadTest";

const owner = "00000000-0000-4000-8000-000000000001";
const other = "00000000-0000-4000-8000-000000000002";
const objectId = "00000000-0000-4000-8000-000000000003";

test("builds a private Phase 6 test key scoped to the active Super Admin identity", () => {
  const key = createPhase6UploadTestObjectKey(owner, objectId);
  assert.equal(key, `phase6-upload-test/${owner}/${objectId}.webp`);
  assert.equal(isPhase6UploadTestObjectKey(key, owner), true);
  assert.equal(isPhase6UploadTestObjectKey(key, other), false);
});

test("rejects malformed identities and object keys outside the test prefix", () => {
  assert.throws(() => createPhase6UploadTestObjectKey("../owner", objectId));
  assert.equal(isPhase6UploadTestObjectKey(`phase6-upload-test/${owner}/../secret.webp`, owner), false);
  assert.equal(isPhase6UploadTestObjectKey(`business-media/${owner}/${objectId}.webp`, owner), false);
  assert.equal(isPhase6UploadTestObjectKey(`phase6-upload-test/${other}/${objectId}.webp`, owner), false);
});
