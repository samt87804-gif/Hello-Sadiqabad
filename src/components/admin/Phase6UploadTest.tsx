import React, { useEffect, useRef, useState } from "react";
import { Card } from "../ui/Surface";
import { useToast } from "../ui/Toast";
import { compressImageFile } from "../../lib/imageCompression";
import { getSupabaseClient } from "../../lib/supabase";

type PreparedTest = {
  object_key: string;
  upload_capability: string;
  inspect_capability: string;
  cleanup_capability: string;
};

async function postMediaOperation(capability: string) {
  const response = await fetch("/api/media/ops", {
    method: "POST",
    headers: { "X-Media-Capability": capability },
    keepalive: true,
  });
  const payload = await response.json().catch(() => null);
  return { response, payload };
}

export function Phase6UploadTest() {
  const [file, setFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("JPG, PNG, WebP ya AVIF image select karein. Test ke baad private object automatically delete hoga.");
  const [details, setDetails] = useState<{ original: number; compressed: number; objectKey: string } | null>(null);
  const [cleanupPending, setCleanupPending] = useState(false);
  const cleanupRef = useRef<{ objectKey: string; capability: string } | null>(null);
  const { showToast } = useToast();

  useEffect(() => {
    const onPageHide = () => {
      const pending = cleanupRef.current;
      if (pending?.capability) {
        void fetch("/api/media/ops", {
          method: "POST",
          headers: { "X-Media-Capability": pending.capability },
          keepalive: true,
        }).catch(() => undefined);
      }
    };
    window.addEventListener("pagehide", onPageHide);
    return () => window.removeEventListener("pagehide", onPageHide);
  }, []);

  const issueCleanup = async (objectKey: string) => {
    const client = getSupabaseClient();
    if (!client) throw new Error("Supabase session available nahi.");
    const { data, error } = await client.functions.invoke("create-admin-site-media-upload", {
      body: { action: "phase6_test_cleanup", object_key: objectKey },
    });
    const capability = data?.data?.cleanup_capability;
    if (error || data?.ok !== true || typeof capability !== "string") {
      throw new Error(data?.error || error?.message || "Cleanup permission nahi mil saki.");
    }
    return capability as string;
  };

  const cleanupObject = async (objectKey: string, initialCapability?: string) => {
    let capability = initialCapability;
    for (let attempt = 0; attempt < 2; attempt += 1) {
      if (!capability) capability = await issueCleanup(objectKey);
      try {
        const result = await postMediaOperation(capability);
        if (result.response.ok && result.payload?.ok === true) {
          cleanupRef.current = null;
          setCleanupPending(false);
          return true;
        }
      } catch {
        // A fresh, server-issued single-use delete capability is requested on the next attempt.
      }
      capability = undefined;
    }
    cleanupRef.current = { objectKey, capability: "" };
    setCleanupPending(true);
    return false;
  };

  const runTest = async () => {
    if (!file || busy) return;
    setBusy(true);
    setDetails(null);
    setMessage("Image compress aur secure upload test ho raha hai…");
    let prepared: PreparedTest | null = null;
    try {
      const compressed = await compressImageFile(file, {
        maxDimension: 1200,
        quality: 0.82,
        maxInputBytes: 15 * 1024 * 1024,
        maxOutputBytes: 8 * 1024 * 1024,
      });
      if (compressed.file.type !== "image/webp" || compressed.compressedBytes >= compressed.originalBytes) {
        throw new Error("Compressed image original se chhoti nahi; upload block kar diya gaya.");
      }
      const client = getSupabaseClient();
      if (!client) throw new Error("Supabase session available nahi.");
      const { data, error } = await client.functions.invoke("create-admin-site-media-upload", {
        body: {
          action: "phase6_test_prepare",
          mime_type: compressed.file.type,
          file_size_bytes: compressed.file.size,
        },
      });
      if (error || data?.ok !== true || typeof data?.data?.object_key !== "string" ||
          typeof data?.data?.upload_capability !== "string" ||
          typeof data?.data?.inspect_capability !== "string" ||
          typeof data?.data?.cleanup_capability !== "string") {
        throw new Error(data?.error || error?.message || "Secure test upload permission nahi mil saki.");
      }
      prepared = data.data as PreparedTest;
      cleanupRef.current = { objectKey: prepared.object_key, capability: prepared.cleanup_capability };
      const uploadResponse = await fetch("/api/media/upload", {
        method: "POST",
        headers: {
          "Content-Type": compressed.file.type,
          "X-Media-Capability": prepared.upload_capability,
        },
        body: compressed.file,
      });
      const uploadPayload = await uploadResponse.json().catch(() => null);
      if (!uploadResponse.ok || uploadPayload?.ok !== true ||
          uploadPayload?.data?.object_key !== prepared.object_key ||
          uploadPayload?.data?.size_bytes !== compressed.file.size) {
        throw new Error(uploadPayload?.error || "Production R2 upload endpoint ne test image accept nahi ki.");
      }

      const inspection = await postMediaOperation(prepared.inspect_capability);
      const inspected = inspection.payload?.data;
      if (!inspection.response.ok || inspection.payload?.ok !== true ||
          inspected?.object_key !== prepared.object_key ||
          inspected?.size_bytes !== compressed.file.size ||
          inspected?.content_type !== "image/webp") {
        throw new Error(inspection.payload?.error || "Private R2 object verification match nahi hui.");
      }

      setDetails({ original: compressed.originalBytes, compressed: compressed.compressedBytes, objectKey: prepared.object_key });
      const cleaned = await cleanupObject(prepared.object_key, prepared.cleanup_capability);
      if (!cleaned) throw new Error("Upload verify ho gayi, lekin automatic cleanup confirm nahi hui. Retry cleanup dabayein.");
      setMessage("PASS: WebP compression, production capability upload, private R2 verification aur object deletion successful.");
      showToast("Phase 6 private upload test successful; temporary object delete ho gaya.", "success");
    } catch (error) {
      if (prepared) {
        const cleaned = await cleanupObject(prepared.object_key, cleanupRef.current?.capability || prepared.cleanup_capability);
        setMessage(cleaned
          ? (error instanceof Error ? error.message : "Test fail hua; temporary object clean kar diya.")
          : "Test fail hua aur cleanup confirm nahi hui. Neeche Retry cleanup dabayein.");
      } else {
        setMessage(error instanceof Error ? error.message : "Upload test fail ho gaya.");
      }
      showToast("Phase 6 upload test complete nahi hua.", "error");
    } finally {
      setBusy(false);
    }
  };

  const retryCleanup = async () => {
    const pending = cleanupRef.current;
    if (!pending?.objectKey || busy) return;
    setBusy(true);
    try {
      const cleaned = await cleanupObject(pending.objectKey);
      setMessage(cleaned ? "Temporary private test object successfully delete ho gaya." : "Cleanup abhi confirm nahi hui. Dobara try karein.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Cleanup complete nahi hui.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-xl font-bold text-on-surface">Phase 6 — Temporary Private Upload Test</h1>
        <p className="mt-1 text-sm text-on-surface-variant">Sirf active Super Admin ke liye. Koi business, order ya customer record create nahi hota. Checkout locked rahega.</p>
      </div>
      <Card className="p-4 sm:p-6 space-y-4">
        <label className="block space-y-2 text-sm font-semibold">
          <span>Test image select karein</span>
          <input
            type="file"
            accept="image/jpeg,image/png,image/webp,image/avif"
            disabled={busy}
            onChange={(event) => setFile(event.target.files?.[0] ?? null)}
            className="block w-full text-sm"
          />
        </label>
        <p className="text-xs text-on-surface-variant">Image browser mein WebP re-encode hogi. Agar output original se chhoti na hui to upload start nahi hoga.</p>
        <button type="button" onClick={() => void runTest()} disabled={!file || busy || cleanupPending}
          className="min-h-11 rounded-xl bg-primary px-4 py-2 text-sm font-bold text-on-primary disabled:opacity-50">
          {busy ? "Please wait…" : "Run secure upload test"}
        </button>
        {cleanupPending && (
          <button type="button" onClick={() => void retryCleanup()} disabled={busy}
            className="min-h-11 rounded-xl border border-error px-4 py-2 text-sm font-bold text-error disabled:opacity-50">
            Retry cleanup
          </button>
        )}
        <p role="status" aria-live="polite" className="rounded-xl bg-surface-container-low p-3 text-sm">{message}</p>
        {details && (
          <div className="rounded-xl border border-outline-variant p-3 text-xs space-y-1">
            <p>Original: {(details.original / 1024).toFixed(1)} KB</p>
            <p>Compressed WebP: {(details.compressed / 1024).toFixed(1)} KB</p>
            <p className="break-all">Private test key: {details.objectKey}</p>
          </div>
        )}
      </Card>
    </div>
  );
}
