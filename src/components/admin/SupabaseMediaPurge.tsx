import React, { useState } from "react";
import { AlertTriangle, CheckCircle2, RefreshCw, ShieldAlert, Trash2 } from "lucide-react";
import { getSupabaseClient } from "../../lib/supabase";
import { useAuth } from "../../lib/auth";
import { Card } from "../ui/Surface";
import { Button } from "../ui/Button";
import { Input } from "../ui/FormFields";

type InventorySummary = {
  total_objects: number;
  total_bytes: number;
  non_image_objects: number;
  invalid_metadata_objects: number;
  public_objects: number;
  public_bytes: number;
  private_objects: number;
  private_bytes: number;
};

type PurgeManifest = {
  summary: InventorySummary;
  fingerprint: string;
  confirmation_phrase: string;
  buckets: string[];
};

type PurgeResult = {
  deleted_objects?: number;
  deleted_bytes?: number;
  deleted_objects_confirmed?: number;
  deleted_bytes_confirmed?: number;
  remaining_objects?: number;
  remaining_summary?: InventorySummary;
  references_cleared?: Record<string, number>;
};

function formatBytes(value: number): string {
  if (!Number.isFinite(value) || value < 0) return "—";
  if (value < 1024) return value + " B";
  if (value < 1024 * 1024) return (value / 1024).toFixed(1) + " KB";
  return (value / (1024 * 1024)).toFixed(2) + " MB";
}

export function SupabaseMediaPurge() {
  const { role, isActiveUser, isDemoMode } = useAuth();
  const client = getSupabaseClient();
  const authorized = role === "super_admin" && isActiveUser && !isDemoMode && Boolean(client);
  const [manifest, setManifest] = useState<PurgeManifest | null>(null);
  const [confirmation, setConfirmation] = useState("");
  const [loading, setLoading] = useState(false);
  const [purging, setPurging] = useState(false);
  const [message, setMessage] = useState("Pehle fresh inventory load karein.");
  const [result, setResult] = useState<PurgeResult | null>(null);
  const [errorMessage, setErrorMessage] = useState("");

  const loadInventory = async () => {
    if (!authorized || !client) {
      setErrorMessage("Sirf active Super Admin production session is tool ko use kar sakti hai.");
      return;
    }
    setLoading(true);
    setErrorMessage("");
    setResult(null);
    setMessage("Dono approved Supabase buckets ki inventory check ho rahi hai...");
    try {
      const { data, error } = await client.functions.invoke("purge-legacy-supabase-media", {
        body: { action: "manifest" },
      });
      if (error) throw new Error(error.message || "Inventory load nahi hui.");
      if (!data?.ok || !data?.data?.summary || typeof data.data.fingerprint !== "string") {
        throw new Error(data?.error || "Inventory response valid nahi hai.");
      }
      setManifest(data.data as PurgeManifest);
      setConfirmation("");
      setMessage(data.data.summary.total_objects > 0
        ? "Inventory ready hai. Counts aur image-only check verify karein."
        : "Dono Supabase buckets mein koi object baqi nahi.");
    } catch (error) {
      setManifest(null);
      setErrorMessage(error instanceof Error ? error.message : "Inventory load nahi ho saki.");
    } finally {
      setLoading(false);
    }
  };

  const runPurge = async () => {
    if (!authorized || !client || !manifest || purging ||
        confirmation !== manifest.confirmation_phrase ||
        manifest.summary.non_image_objects > 0 ||
        manifest.summary.invalid_metadata_objects > 0 ||
        manifest.summary.total_objects <= 0) return;

    setPurging(true);
    setErrorMessage("");
    setResult(null);
    setMessage("Database references clear ho rahe hain; us ke baad sirf approved Supabase image objects delete honge...");
    try {
      const { data, error } = await client.functions.invoke("purge-legacy-supabase-media", {
        body: {
          action: "purge",
          expected_fingerprint: manifest.fingerprint,
          expected_total_objects: manifest.summary.total_objects,
          confirmation,
        },
      });
      if (error) throw new Error(error.message || "Purge request fail ho gayi.");
      if (data?.data) setResult(data.data as PurgeResult);
      if (!data?.ok) {
        setMessage(data?.partial
          ? "Purge partially complete hui. Refresh inventory karke remaining images check karein."
          : "Purge execute nahi hui. Neeche error dekhein.");
        setErrorMessage(data?.error || "Purge complete nahi hui.");
      } else {
        setMessage("Supabase Storage image purge complete report hui. Final inventory verify ho rahi hai...");
        setConfirmation("");
      }
      await loadInventory();
      if (data?.ok) setMessage("Purge successful: final inventory mein dono buckets empty hain.");
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : "Purge request complete nahi ho saki.");
      setMessage("Purge ka final status verify karne ke liye inventory refresh karein.");
    } finally {
      setPurging(false);
    }
  };

  const summary = manifest?.summary;
  const blocked = Boolean(summary && (summary.non_image_objects > 0 || summary.invalid_metadata_objects > 0));
  const canPurge = Boolean(authorized && manifest && summary && summary.total_objects > 0 &&
    !blocked && confirmation === manifest.confirmation_phrase && !loading && !purging);

  return (
    <div className="space-y-5">
      <Card className="p-4 sm:p-5 space-y-4">
        <div className="flex items-start gap-3">
          <div className="rounded-xl bg-error-container/50 p-2 text-error"><ShieldAlert className="w-5 h-5" /></div>
          <div className="min-w-0">
            <h2 className="text-base font-bold text-on-surface">Supabase Storage Image Cleanup</h2>
            <p className="mt-1 text-xs text-on-surface-variant">
              Sirf <strong>Hello Sadiqabad</strong> aur <strong>hs-pending-business-media</strong> buckets ke image objects target honge.
              Existing R2 buckets, external URLs, business records, Auth aur RLS is utility ke scope mein nahi.
            </p>
          </div>
        </div>

        {!authorized && (
          <div className="rounded-xl border border-error/30 bg-error-container/20 p-3 text-sm text-error">
            Sirf active Super Admin production account is operation ko use kar sakta hai.
          </div>
        )}

        <div className="flex flex-wrap items-center gap-2">
          <Button size="sm" variant="outline" disabled={!authorized || loading || purging} loading={loading} onClick={() => void loadInventory()}>
            <RefreshCw className="w-4 h-4 me-1.5" /> Refresh inventory
          </Button>
          {summary && <span className="text-xs text-on-surface-variant">Fingerprint: {manifest?.fingerprint.slice(0, 16)}…</span>}
        </div>

        {summary && (
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            <div className="rounded-xl bg-surface-container-low p-3">
              <p className="text-[11px] text-on-surface-variant">Total images</p>
              <p className="text-xl font-bold tabular-nums">{summary.total_objects.toLocaleString()}</p>
            </div>
            <div className="rounded-xl bg-surface-container-low p-3">
              <p className="text-[11px] text-on-surface-variant">Total size</p>
              <p className="text-xl font-bold tabular-nums">{formatBytes(summary.total_bytes)}</p>
            </div>
            <div className="rounded-xl bg-surface-container-low p-3">
              <p className="text-[11px] text-on-surface-variant">Public bucket</p>
              <p className="text-xl font-bold tabular-nums">{summary.public_objects.toLocaleString()}</p>
              <p className="text-[10px] text-on-surface-variant">{formatBytes(summary.public_bytes)}</p>
            </div>
            <div className="rounded-xl bg-surface-container-low p-3">
              <p className="text-[11px] text-on-surface-variant">Private bucket</p>
              <p className="text-xl font-bold tabular-nums">{summary.private_objects.toLocaleString()}</p>
              <p className="text-[10px] text-on-surface-variant">{formatBytes(summary.private_bytes)}</p>
            </div>
          </div>
        )}

        {summary && (
          <div className="rounded-xl border border-outline-variant/40 p-3 space-y-1 text-xs">
            <p>Non-image objects: <strong>{summary.non_image_objects}</strong></p>
            <p>Invalid image metadata: <strong>{summary.invalid_metadata_objects}</strong></p>
            <p>Target buckets: {manifest?.buckets.join(" · ")}</p>
          </div>
        )}

        {blocked && (
          <div className="flex items-start gap-2 rounded-xl border border-warning/40 bg-warning-container/20 p-3 text-xs text-warning">
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
            Purge blocked hai: inventory mein non-image ya invalid-metadata object mila. Koi Storage object delete nahi hoga.
          </div>
        )}

        {summary && summary.total_objects > 0 && !blocked && (
          <div className="space-y-3 rounded-xl border border-error/30 p-3">
            <div className="flex items-start gap-2 text-xs text-error">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
              <p>Yeh permanent deletion hai. Images ka backup nahi banega. Pehle se delete hui images recover nahi ki ja sakengi. Database rows preserve rahengi; sirf matching Supabase image references clear honge.</p>
            </div>
            <Input
              label={'Confirmation ke liye exactly type karein: ' + manifest?.confirmation_phrase}
              value={confirmation}
              onChange={(event) => setConfirmation(event.target.value)}
              autoComplete="off"
              disabled={purging}
            />
            <Button size="sm" variant="danger" disabled={!canPurge} loading={purging} onClick={() => void runPurge()}>
              <Trash2 className="w-4 h-4 me-1.5" /> Permanently delete Supabase images
            </Button>
          </div>
        )}

        {summary && summary.total_objects === 0 && (
          <div className="flex items-center gap-2 rounded-xl border border-success/30 bg-success-container/20 p-3 text-sm text-success">
            <CheckCircle2 className="w-4 h-4" /> Dono approved Supabase buckets empty hain.
          </div>
        )}

        {message && <p className="text-xs text-on-surface-variant">{message}</p>}
        {errorMessage && <p className="text-xs text-error">{errorMessage}</p>}
      </Card>

      {result && (
        <Card className="p-4 space-y-2">
          <h3 className="text-sm font-bold text-on-surface">Purge result</h3>
          {typeof result.deleted_objects === "number" && <p className="text-xs">Deleted objects: <strong>{result.deleted_objects}</strong></p>}
          {typeof result.deleted_bytes === "number" && <p className="text-xs">Deleted size: <strong>{formatBytes(result.deleted_bytes)}</strong></p>}
          {typeof result.deleted_objects_confirmed === "number" && <p className="text-xs">Confirmed removed before partial stop: <strong>{result.deleted_objects_confirmed}</strong></p>}
          {typeof result.remaining_objects === "number" && <p className="text-xs">Remaining objects: <strong>{result.remaining_objects}</strong></p>}
          {result.references_cleared && <p className="text-xs">Database reference cleanup: completed. Detailed row counts are retained in the Admin audit log.</p>}
        </Card>
      )}
    </div>
  );
}
