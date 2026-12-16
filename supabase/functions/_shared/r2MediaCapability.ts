export type R2MediaOperation =
  | "upload"
  | "read_private"
  | "inspect_private"
  | "copy_private_public"
  | "delete_private"
  | "delete_public";

export type R2MediaBucketScope = "public" | "private";

export type R2MediaCapabilityInput = {
  operation: R2MediaOperation;
  bucketScope: R2MediaBucketScope;
  objectKey: string;
  contentType?: string | null;
  expectedSizeBytes?: number | null;
  createdBy?: string | null;
  metadata?: Record<string, unknown>;
  now?: Date;
};

type CapabilityInsertResult = { data: unknown; error: unknown | null };
type CapabilityDatabase = {
  from: (table: "r2_media_capabilities") => {
    insert: (values: Record<string, unknown>) => {
      select: (columns: string) => {
        single: () => Promise<CapabilityInsertResult>;
      };
    };
  };
};

const TOKEN_BYTES = 32;
const CAPABILITY_TTL_MS = 5 * 60 * 1_000;
const MAX_UPLOAD_BYTES = 10 * 1024 * 1024;
const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const OBJECT_KEY_PATTERN = /^[A-Za-z0-9._/-]+$/;
const IMAGE_TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);

function isSafeObjectKey(value: string): boolean {
  return value.length > 0 &&
    value.length <= 512 &&
    !value.startsWith("/") &&
    !value.includes("//") &&
    !value.includes("\\") &&
    !value.includes("..") &&
    !value.includes("?") &&
    !value.includes("#") &&
    OBJECT_KEY_PATTERN.test(value);
}

function toBase64Url(bytes: Uint8Array): string {
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}

async function sha256Hex(value: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, "0")).join("");
}

function validateCapability(input: R2MediaCapabilityInput): void {
  if (!isSafeObjectKey(input.objectKey)) throw new Error("Invalid R2 media object key");

  if (input.createdBy !== undefined && input.createdBy !== null && !UUID_PATTERN.test(input.createdBy)) {
    throw new Error("Invalid R2 media capability owner");
  }

  const privateOnly = new Set<R2MediaOperation>([
    "read_private",
    "inspect_private",
    "copy_private_public",
    "delete_private",
  ]);
  if (privateOnly.has(input.operation) && input.bucketScope !== "private") {
    throw new Error("R2 media operation requires private bucket scope");
  }
  if (input.operation === "delete_public" && input.bucketScope !== "public") {
    throw new Error("R2 media deletion requires public bucket scope");
  }

  if (input.operation === "upload") {
    if (!input.contentType || !IMAGE_TYPES.has(input.contentType)) {
      throw new Error("Unsupported R2 media content type");
    }
    if (!Number.isInteger(input.expectedSizeBytes) ||
        Number(input.expectedSizeBytes) <= 0 ||
        Number(input.expectedSizeBytes) > MAX_UPLOAD_BYTES) {
      throw new Error("Invalid R2 media upload size");
    }
  } else if (input.contentType != null || input.expectedSizeBytes != null) {
    throw new Error("Content type and expected size are upload-only capability fields");
  }

  const metadata = input.metadata ?? {};
  if (!metadata || typeof metadata !== "object" || Array.isArray(metadata)) {
    throw new Error("R2 media capability metadata must be an object");
  }
  if (new TextEncoder().encode(JSON.stringify(metadata)).byteLength > 2_048) {
    throw new Error("R2 media capability metadata is too large");
  }
}

/**
 * Issues a five-minute, single-use capability. Only the SHA-256 token hash is
 * persisted; the raw random token is returned once to the authorized caller.
 * Call this only after the workflow-specific authorization and rate-limit checks.
 */
export async function issueR2MediaCapability(
  database: unknown,
  input: R2MediaCapabilityInput,
): Promise<{ token: string; expiresAt: string }> {
  validateCapability(input);

  const tokenBytes = crypto.getRandomValues(new Uint8Array(TOKEN_BYTES));
  const token = toBase64Url(tokenBytes);
  if (!/^[A-Za-z0-9_-]{43}$/.test(token)) throw new Error("Secure capability generation failed");

  const now = input.now ?? new Date();
  const expiresAt = new Date(now.getTime() + CAPABILITY_TTL_MS).toISOString();
  const row: Record<string, unknown> = {
    token_hash: await sha256Hex(token),
    operation: input.operation,
    bucket_scope: input.bucketScope,
    object_key: input.objectKey,
    content_type: input.contentType ?? null,
    expected_size_bytes: input.expectedSizeBytes ?? null,
    metadata: input.metadata ?? {},
    created_by: input.createdBy ?? null,
    expires_at: expiresAt,
  };

  const db = database as CapabilityDatabase;
  const { error } = await db.from("r2_media_capabilities")
    .insert(row)
    .select("id")
    .single();

  if (error) throw new Error("R2 media capability could not be stored");
  return { token, expiresAt };
}
