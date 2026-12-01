#!/usr/bin/env node
import { readFile } from "node:fs/promises";

const PUBLIC_BUCKET = "Hello Sadiqabad";
const PRIVATE_BUCKET = "hs-pending-business-media";
const DEFAULT_ENDPOINT = "https://hellosadiqabad.com/api/media/migrate";

function argument(name) {
  const prefix = name + "=";
  const item = process.argv.slice(2).find((value) => value.startsWith(prefix));
  return item ? item.slice(prefix.length) : null;
}

function hasFlag(name) {
  return process.argv.slice(2).includes(name);
}

function validPath(value) {
  return typeof value === "string" && value.length > 0 && value.length <= 1_024 &&
    value.trim() === value && !value.startsWith("/") && !value.endsWith("/") &&
    !value.includes("\\\\") && !value.includes("?") && !value.includes("#") &&
    !/[\\u0000-\\u001f\\u007f]/.test(value) &&
    value.split("/").every((part) => part.length > 0 && part !== "." && part !== "..");
}

function normalizeManifest(parsed) {
  const rows = Array.isArray(parsed) ? parsed : parsed?.objects;
  if (!Array.isArray(rows)) throw new Error("Manifest must be an array or contain an objects array.");
  const seen = new Set();
  return rows.map((row, index) => {
    const bucket = row?.bucket_id ?? row?.source_bucket;
    const objectPath = row?.name ?? row?.object_path;
    if (![PUBLIC_BUCKET, PRIVATE_BUCKET].includes(bucket) || !validPath(objectPath)) {
      throw new Error("Manifest row " + (index + 1) + " has an unsupported bucket or unsafe object path.");
    }
    const identity = bucket + "\\0" + objectPath;
    if (seen.has(identity)) throw new Error("Manifest contains a duplicate source object at row " + (index + 1) + ".");
    seen.add(identity);
    const metadata = row?.metadata ?? {};
    const size = Number(metadata.size ?? row?.size_bytes ?? 0);
    const contentType = String(metadata.mimetype ?? metadata.contentType ?? row?.content_type ?? "").toLowerCase();
    if (!Number.isSafeInteger(size) || size <= 0) {
      throw new Error("Manifest row " + (index + 1) + " is missing a valid object size.");
    }
    if (!["image/jpeg", "image/png", "image/webp"].includes(contentType)) {
      throw new Error("Manifest row " + (index + 1) + " has an unsupported image content type.");
    }
    return { source_bucket: bucket, object_path: objectPath, size_bytes: size, content_type: contentType };
  });
}

async function main() {
  const manifestPath = argument("--manifest");
  if (!manifestPath) {
    throw new Error("Usage: node scripts/legacy-supabase-r2-migrate.mjs --manifest=/local/private/manifest.json [--limit=10] [--execute]");
  }
  const parsed = JSON.parse(await readFile(manifestPath, "utf8"));
  const objects = normalizeManifest(parsed);
  const limit = argument("--limit") === null ? objects.length : Number(argument("--limit"));
  if (!Number.isSafeInteger(limit) || limit < 1) throw new Error("--limit must be a positive integer.");
  const selected = objects.slice(0, limit);
  const totals = selected.reduce((acc, item) => {
    acc.bytes += item.size_bytes;
    acc[item.source_bucket] = (acc[item.source_bucket] ?? 0) + 1;
    return acc;
  }, { bytes: 0 });

  const execute = hasFlag("--execute");
  console.log(JSON.stringify({
    mode: execute ? "copy" : "dry-run",
    selected_objects: selected.length,
    total_manifest_objects: objects.length,
    total_bytes: totals.bytes,
    public_source_objects: totals[PUBLIC_BUCKET] ?? 0,
    private_source_objects: totals[PRIVATE_BUCKET] ?? 0,
    destination_policy: "public source -> public R2; private source -> private R2",
    database_url_updates: false,
    source_deletions: false,
  }, null, 2));

  if (!execute) {
    console.log("Dry-run only: no network request was made and no object was copied.");
    return;
  }

  const token = process.env.SUPABASE_ACCESS_TOKEN;
  if (!token) throw new Error("Set SUPABASE_ACCESS_TOKEN in your local environment; never paste it into chat or commit it.");
  const endpoint = process.env.HELLO_SADIQABAD_MIGRATION_ENDPOINT || DEFAULT_ENDPOINT;
  const results = [];
  for (let index = 0; index < selected.length; index += 1) {
    const item = selected[index];
    let result = null;
    let lastError = "Migration request failed.";
    for (let attempt = 1; attempt <= 3; attempt += 1) {
      try {
        const response = await fetch(endpoint, {
          method: "POST",
          headers: {
            Authorization: "Bearer " + token,
            "Content-Type": "application/json",
            Accept: "application/json",
          },
          body: JSON.stringify({
            source_bucket: item.source_bucket,
            object_path: item.object_path,
          }),
        });
        const payload = await response.json().catch(() => null);
        if (response.ok && payload?.ok === true && payload?.data?.destination_key) {
          result = { status: payload.data.status, ...payload.data };
          break;
        }
        lastError = payload?.error || "Migration endpoint returned HTTP " + response.status;
        if (![429, 502, 503].includes(response.status)) break;
      } catch (error) {
        lastError = error instanceof Error ? error.message : "Network request failed.";
      }
      if (attempt < 3) await new Promise((resolve) => setTimeout(resolve, attempt * 2_000));
    }
    results.push({
      source_bucket: item.source_bucket,
      object_path: item.object_path,
      result,
      error: result ? null : lastError,
    });
    console.log("Processed " + (index + 1) + "/" + selected.length + ": " + (result ? result.status : "FAILED"));
    if (!result && lastError.includes("collision")) break;
  }

  const copied = results.filter((item) => item.result?.status === "copied").length;
  const alreadyPresent = results.filter((item) => item.result?.status === "already_present").length;
  const failed = results.filter((item) => !item.result).length;
  console.log(JSON.stringify({
    completed: results.length,
    copied,
    already_present: alreadyPresent,
    failed,
    database_url_updates: 0,
    source_deletions: 0,
    results,
  }, null, 2));
  if (failed) process.exitCode = 1;
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : "Migration runner failed.");
  process.exitCode = 1;
});
