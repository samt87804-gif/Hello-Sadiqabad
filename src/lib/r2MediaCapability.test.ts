import test from "node:test";
import assert from "node:assert/strict";
import { issueR2MediaCapability } from "../../supabase/functions/_shared/r2MediaCapability";

function fakeDatabase(result: { data?: unknown; error?: unknown } = { data: { id: "capability-id" }, error: null }) {
  let inserted: Record<string, unknown> | null = null;
  const database = {
    from(table: string) {
      assert.equal(table, "r2_media_capabilities");
      return {
        insert(row: Record<string, unknown>) {
          inserted = row;
          return {
            select(columns: string) {
              assert.equal(columns, "id");
              return { single: async () => ({ data: result.data ?? null, error: result.error ?? null }) };
            },
          };
        },
      };
    },
  };
  return { database, getInserted: () => inserted };
}

const base = {
  operation: "upload" as const,
  bucketScope: "private" as const,
  objectKey: "pending/abc/00000000-0000-4000-8000-000000000001/logo.webp",
  contentType: "image/webp",
  expectedSizeBytes: 1234,
  createdBy: "00000000-0000-4000-8000-000000000001",
  metadata: { workflow: "business_submission", media_field: "logo" },
  now: new Date("2026-11-30T12:00:00.000Z"),
};

test("issues a 256-bit URL-safe token and stores only its SHA-256 hash", async () => {
  const fake = fakeDatabase();
  const result = await issueR2MediaCapability(fake.database, base);
  assert.match(result.token, /^[A-Za-z0-9_-]{43}$/);
  assert.equal(result.expiresAt, "2026-11-30T12:05:00.000Z");
  const row = fake.getInserted();
  assert.ok(row);
  assert.equal(row.token_hash, await (async () => {
    const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(result.token));
    return Array.from(new Uint8Array(digest), (v) => v.toString(16).padStart(2, "0")).join("");
  })());
  assert.notEqual(row.token_hash, result.token);
  assert.equal(row.created_by, base.createdBy);
  assert.deepEqual(row.metadata, base.metadata);
});

test("supports anonymous public submissions without assigning an owner", async () => {
  const fake = fakeDatabase();
  await issueR2MediaCapability(fake.database, { ...base, createdBy: null });
  assert.equal(fake.getInserted()?.created_by, null);
});

test("rejects unsafe object keys before database insertion", async () => {
  const fake = fakeDatabase();
  await assert.rejects(
    issueR2MediaCapability(fake.database, { ...base, objectKey: "../private/logo.webp" }),
    /Invalid R2 media object key/,
  );
  assert.equal(fake.getInserted(), null);
});

test("enforces operation and bucket-scope pairing", async () => {
  const fake = fakeDatabase();
  await assert.rejects(
    issueR2MediaCapability(fake.database, { ...base, operation: "read_private", bucketScope: "public", contentType: null, expectedSizeBytes: null }),
    /requires private bucket scope/,
  );
  await assert.rejects(
    issueR2MediaCapability(fake.database, { ...base, operation: "delete_public", bucketScope: "private", contentType: null, expectedSizeBytes: null }),
    /requires public bucket scope/,
  );
  assert.equal(fake.getInserted(), null);
});

test("rejects unsupported image types, missing sizes and files over 10 MiB", async () => {
  const fake = fakeDatabase();
  await assert.rejects(issueR2MediaCapability(fake.database, { ...base, contentType: "image/gif" }), /content type/);
  await assert.rejects(issueR2MediaCapability(fake.database, { ...base, expectedSizeBytes: 0 }), /upload size/);
  await assert.rejects(issueR2MediaCapability(fake.database, { ...base, expectedSizeBytes: 10 * 1024 * 1024 + 1 }), /upload size/);
  assert.equal(fake.getInserted(), null);
});

test("rejects upload-only fields on non-upload operations", async () => {
  const fake = fakeDatabase();
  await assert.rejects(
    issueR2MediaCapability(fake.database, { ...base, operation: "read_private" }),
    /upload-only/,
  );
  assert.equal(fake.getInserted(), null);
});

test("fails closed when the capability row cannot be stored", async () => {
  const fake = fakeDatabase({ data: null, error: new Error("database unavailable") });
  await assert.rejects(issueR2MediaCapability(fake.database, base), /could not be stored/);
});
