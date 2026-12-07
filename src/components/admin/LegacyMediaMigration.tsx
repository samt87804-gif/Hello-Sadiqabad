import React, { useRef, useState } from "react";
import { getSupabaseClient } from "../../lib/supabase";
import { useAuth } from "../../lib/auth";
import { Card } from "../ui/Surface";

const PROGRESS_KEY = "hs-legacy-media-copy-completed-v1";
const COPY_DELAY_MS = 650;

type MigrationObject = {
  source_bucket: string;
  object_path: string;
  size_bytes: number;
  content_type: string;
  path_hash: string;
  eligible: boolean;
};

type ManifestSummary = {
  total_objects: number;
  total_bytes: number;
  public_objects: number;
  public_bytes: number;
  private_objects: number;
  private_bytes: number;
  ineligible_objects: number;
};

type ManifestResponse = {
  ok: boolean;
  data?: { objects: MigrationObject[]; summary: ManifestSummary };
  error?: string;
};

type CopyResponse = {
  ok: boolean;
  data?: { status: "copied" | "already_present"; destination_key: string; size_bytes: number; sha256: string };
  error?: string;
  error_code?: string;
  stage?: string;
  request_id?: string;
  retryable?: boolean;
  upstream_status?: number;
};

type RunStats = { copied: number; alreadyPresent: number; failed: number; skipped: number; processed: number };

function readCompleted(): Set<string> {
  try {
    const value = sessionStorage.getItem(PROGRESS_KEY);
    const parsed = value ? JSON.parse(value) : [];
    return new Set(Array.isArray(parsed) ? parsed.filter((item): item is string => typeof item === "string") : []);
  } catch {
    return new Set();
  }
}

function saveCompleted(values: Set<string>) {
  try {
    sessionStorage.setItem(PROGRESS_KEY, JSON.stringify(Array.from(values)));
  } catch {
    // The migration remains safe to restart because the server copy is idempotent.
  }
}

function sleep(ms: number) {
  return new Promise((resolve) => window.setTimeout(resolve, ms));
}

function formatBytes(value: number) {
  if (!Number.isFinite(value) || value < 0) return "—";
  if (value < 1024) return value + " B";
  if (value < 1024 * 1024) return (value / 1024).toFixed(1) + " KB";
  return (value / (1024 * 1024)).toFixed(2) + " MB";
}

export function LegacyMediaMigration() {
  const { role, isActiveUser, isDemoMode } = useAuth();
  const client = getSupabaseClient();
  const stopRequested = useRef(false);
  const [manifest, setManifest] = useState<MigrationObject[]>([]);
  const [summary, setSummary] = useState<ManifestSummary | null>(null);
  const [loadingManifest, setLoadingManifest] = useState(false);
  const [running, setRunning] = useState(false);
  const [message, setMessage] = useState("Pehle fresh source inventory load karein.");
  const [progress, setProgress] = useState(0);
  const [stats, setStats] = useState<RunStats>({ copied: 0, alreadyPresent: 0, failed: 0, skipped: 0, processed: 0 });
  const [errors, setErrors] = useState<Array<{ path: string; message: string }>>([]);

  const authorized = role === "super_admin" && isActiveUser && !isDemoMode && !!client;

  const loadManifest = async () => {
    if (!authorized || !client) {
      setMessage("Sirf active Super Admin production session se migration chal sakti hai.");
      return;
    }
    setLoadingManifest(true);
    setMessage("Supabase Storage se dono buckets ki paginated inventory load ho rahi hai...");
    setErrors([]);
    try {
      const { data, error } = await client.functions.invoke("create-legacy-media-migration-read", {
        body: { action: "manifest" },
      });
      if (error) throw new Error(error.message || "Source manifest load nahi hua.");
      const payload = data as ManifestResponse | null;
      if (!payload?.ok || !payload.data?.summary || !Array.isArray(payload.data.objects)) {
        throw new Error(payload?.error || "Source manifest response invalid hai.");
      }
      setManifest(payload.data.objects);
      setSummary(payload.data.summary);
      setProgress(0);
      setStats({ copied: 0, alreadyPresent: 0, failed: 0, skipped: 0, processed: 0 });
      const invalid = payload.data.summary.ineligible_objects;
      setMessage(invalid === 0
        ? "Inventory ready hai. Copy se pehle counts aur visibility mapping verify karein."
        : invalid + " objects approved type/size limits par poore nahi utarte. Copy blocked rahegi.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Source manifest load fail ho gaya.");
    } finally {
      setLoadingManifest(false);
    }
  };

  const copyAll = async (maxObjects?: number) => {
    if (!authorized || !client || !manifest.length || !summary || summary.ineligible_objects > 0 || running) return;
    stopRequested.current = false;
    setRunning(true);
    setErrors([]);
    const completedHashes = readCompleted();
    const pendingAll = manifest.filter((item) => item.eligible && !completedHashes.has(item.path_hash));
    const pending = typeof maxObjects === "number" ? pendingAll.slice(0, maxObjects) : pendingAll;
    const alreadyCompleted = manifest.length - pendingAll.length;
    const nextStats: RunStats = {
      copied: 0,
      alreadyPresent: 0,
      failed: 0,
      skipped: alreadyCompleted,
      processed: alreadyCompleted,
    };
    setStats({ ...nextStats });
    setProgress(nextStats.processed);
    setMessage("Copy shuru ho gayi hai. Tab khula rakhein; private files private R2 mein hi jayengi.");

    try {
      for (const item of pending) {
        if (stopRequested.current) break;
        let result: CopyResponse | null = null;
        let lastError = "Copy request fail ho gayi.";
        let fatal = false;

        for (let attempt = 1; attempt <= 5; attempt += 1) {
          try {
            const { data: sessionData, error: sessionError } = await client.auth.getSession();
            if (sessionError || !sessionData.session?.access_token) {
              throw new Error("Super Admin session expire ho gayi. Dobara login karke migration resume karein.");
            }
            const response = await fetch("/api/media/migrate", {
              method: "POST",
              headers: {
                Authorization: "Bearer " + sessionData.session.access_token,
                "Content-Type": "application/json",
                Accept: "application/json",
              },
              body: JSON.stringify({
                source_bucket: item.source_bucket,
                object_path: item.object_path,
              }),
            });
            const payload = await response.json().catch(() => null) as CopyResponse | null;
            if (response.ok && payload?.ok === true && payload.data?.destination_key) {
              result = payload;
              break;
            }
            const rayId = response.headers.get("cf-ray");
            const requestId = payload?.request_id || response.headers.get("X-Migration-Request-Id");
            lastError = payload?.error
              ? payload.error + (payload.stage ? " [Stage: " + payload.stage + "]" : "") + (payload.error_code ? " [" + payload.error_code + "]" : "") + (requestId ? " [Ref: " + requestId + "]" : "") + (payload.upstream_status ? " [Upstream HTTP " + payload.upstream_status + "]" : "")
              : "Migration endpoint ne HTTP " + response.status + " return kiya." + (rayId ? " [Cloudflare Ray: " + rayId + "]" : "") + (requestId ? " [Ref: " + requestId + "]" : "");
            if ([401, 403, 423].includes(response.status)) {
              fatal = true;
              break;
            }
            if (response.status === 429) {
              setMessage("Security rate limit hit hua; 60 seconds wait karke safe retry ho rahi hai.");
              await sleep(60_500);
              continue;
            }
            const canRetry = payload?.retryable === true || [502, 503, 504].includes(response.status);
            if (canRetry && attempt < 5) {
              setMessage("Temporary server/network issue. File ko safe retry " + (attempt + 1) + "/5 ki ja rahi hai; verified copies dobara upload nahi hongi.");
              await sleep(Math.min(20_000, 2_000 * (2 ** (attempt - 1))));
              continue;
            }
            break;
          } catch (error) {
            lastError = error instanceof Error ? error.message : "Network request fail ho gayi.";
            if (lastError.includes("session expire")) {
              fatal = true;
              break;
            }
            if (attempt < 5) await sleep(Math.min(20_000, 2_000 * (2 ** (attempt - 1))));
          }
        }

        nextStats.processed += 1;
        if (result?.data?.status === "copied") {
          nextStats.copied += 1;
          completedHashes.add(item.path_hash);
          saveCompleted(completedHashes);
        } else if (result?.data?.status === "already_present") {
          nextStats.alreadyPresent += 1;
          completedHashes.add(item.path_hash);
          saveCompleted(completedHashes);
        } else {
          nextStats.failed += 1;
          setErrors((current) => [...current.slice(-19), { path: item.source_bucket + " / " + item.object_path, message: lastError }]);
        }
        setStats({ ...nextStats });
        setProgress(nextStats.processed);

        if (fatal) {
          setMessage(lastError + " Security ke liye migration yahin rok di gayi hai.");
          break;
        }
        if (!stopRequested.current) await sleep(COPY_DELAY_MS);
      }

      if (stopRequested.current) {
        setMessage("Migration pause kar di gayi. Resume karne par verified objects skip honge.");
      } else if (nextStats.failed > 0) {
        setMessage("Batch khatam hui, lekin kuch objects fail hue. Error list dekh kar Retry/Resume karein.");
      } else if (typeof maxObjects === "number" && pending.length < pendingAll.length && nextStats.failed === 0) {
        setMessage("One-object pilot successfully copied and verified by the endpoint. Full migration abhi start nahi hui; independent R2 check ke baad hi full batch chalayein.");
      } else if (completedHashes.size >= manifest.length) {
        setMessage("Tamam manifest objects copy ya pehle se verified present hain. Final independent R2 inventory verification abhi baqi hai.");
      } else if (nextStats.processed < manifest.length) {
        setMessage("Security/session issue ki wajah se migration ruk gayi. Login/session theek karke Resume karein.");
      } else {
        setMessage("Current batch complete hui. Final independent R2 inventory verification abhi baqi hai.");
      }
    } finally {
      setRunning(false);
    }
  };

  if (!authorized) {
    return (
      <Card className="p-6 space-y-2">
        <h2 className="text-lg font-bold">Restricted migration utility</h2>
        <p className="text-sm text-on-surface-variant">Yeh utility sirf active Super Admin ke production account ke liye hai. Demo mode supported nahi.</p>
      </Card>
    );
  }

  return (
    <Card className="p-5 sm:p-7 space-y-5">
      <div className="space-y-2">
        <p className="text-xs font-bold uppercase tracking-wider text-primary">Phase E · Copy only</p>
        <h2 className="text-xl font-bold">Legacy Supabase → R2 Media Migration</h2>
        <p className="text-sm text-on-surface-variant">
          Yeh utility source files ko read karke matching visibility wale R2 bucket mein copy karti hai. Database URLs, Auth, RLS aur original Supabase files ko change ya delete nahi karti.
        </p>
      </div>

      <div className="flex flex-wrap gap-3">
        <button type="button" onClick={loadManifest} disabled={loadingManifest || running}
          className="rounded-xl bg-primary px-4 py-2.5 text-sm font-bold text-on-primary disabled:opacity-50">
          {loadingManifest ? "Inventory load ho rahi hai..." : "Refresh source inventory"}
        </button>
        <button type="button" onClick={() => copyAll(1)}
          disabled={running || !manifest.length || !summary || summary.ineligible_objects > 0}
          className="rounded-xl border border-outline px-4 py-2.5 text-sm font-bold disabled:opacity-50">
          Test one object
        </button>
        <button type="button" onClick={() => copyAll()}
          disabled={running || !manifest.length || !summary || summary.ineligible_objects > 0}
          className="rounded-xl border border-primary px-4 py-2.5 text-sm font-bold text-primary disabled:opacity-50">
          {running ? "Copy chal rahi hai..." : "Start / Resume copy"}
        </button>
        {running && (
          <button type="button" onClick={() => { stopRequested.current = true; }}
            className="rounded-xl border border-outline px-4 py-2.5 text-sm font-bold">
            Current file ke baad Pause
          </button>
        )}
      </div>

      {summary && (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div className="rounded-xl bg-surface-container p-3"><p className="text-xs text-on-surface-variant">Total objects</p><p className="text-lg font-bold tabular-nums">{summary.total_objects.toLocaleString()}</p></div>
          <div className="rounded-xl bg-surface-container p-3"><p className="text-xs text-on-surface-variant">Public objects</p><p className="text-lg font-bold tabular-nums">{summary.public_objects.toLocaleString()}</p><p className="text-xs text-on-surface-variant">{formatBytes(summary.public_bytes)}</p></div>
          <div className="rounded-xl bg-surface-container p-3"><p className="text-xs text-on-surface-variant">Private objects</p><p className="text-lg font-bold tabular-nums">{summary.private_objects.toLocaleString()}</p><p className="text-xs text-on-surface-variant">{formatBytes(summary.private_bytes)}</p></div>
          <div className="rounded-xl bg-surface-container p-3"><p className="text-xs text-on-surface-variant">Ineligible</p><p className="text-lg font-bold tabular-nums">{summary.ineligible_objects.toLocaleString()}</p></div>
        </div>
      )}

      {summary && (
        <div className="space-y-2">
          <div className="flex justify-between text-xs font-semibold">
            <span>Processed {progress.toLocaleString()} / {summary.total_objects.toLocaleString()}</span>
            <span>{summary.total_objects ? Math.round((progress / summary.total_objects) * 100) : 0}%</span>
          </div>
          <div className="h-2 overflow-hidden rounded-full bg-surface-container">
            <div className="h-full bg-primary transition-all" style={{ width: (summary.total_objects ? Math.min(100, (progress / summary.total_objects) * 100) : 0) + "%" }} />
          </div>
          <p className="text-xs text-on-surface-variant">
            Copied: {stats.copied} · Already verified: {stats.alreadyPresent} · Failed: {stats.failed} · Previously completed: {stats.skipped}
          </p>
        </div>
      )}

      <div className="rounded-xl border border-outline-variant/50 p-4">
        <p className="text-sm font-semibold">Current status</p>
        <p className="mt-1 text-sm text-on-surface-variant">{message}</p>
      </div>

      {errors.length > 0 && (
        <div className="space-y-2">
          <h3 className="text-sm font-bold text-error">Recent failures ({errors.length})</h3>
          <ul className="max-h-64 space-y-2 overflow-auto text-xs">
            {errors.map((item, index) => (
              <li key={item.path + index} className="rounded-lg bg-surface-container p-3">
                <p className="font-semibold break-all">{item.path}</p>
                <p className="mt-1 text-error">{item.message}</p>
              </li>
            ))}
          </ul>
        </div>
      )}

      <p className="text-xs text-on-surface-variant">
        Security: har object ke liye active Super Admin JWT, short-lived source URL, source/destination visibility validation, SHA-256, no-overwrite collision check aur post-write R2 verification hoti hai. Rate limit se bachne ke liye copy ko controlled speed par chalaya jata hai.
      </p>
    </Card>
  );
}
