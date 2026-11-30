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
