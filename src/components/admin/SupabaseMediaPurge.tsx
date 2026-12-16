import { CheckCircle2, ShieldAlert } from "lucide-react";
import { Card } from "../ui/Surface";

export function SupabaseMediaPurge() {
  return (
    <Card className="p-4 sm:p-5 space-y-4">
      <div className="flex items-start gap-3">
        <div className="rounded-xl bg-success-container/50 p-2 text-success">
          <CheckCircle2 className="w-5 h-5" />
        </div>
        <div className="min-w-0">
          <h2 className="text-base font-bold text-on-surface">Supabase Storage Image Cleanup</h2>
          <p className="mt-1 text-sm text-on-surface-variant">
            One-time cleanup complete. The two approved Supabase Storage buckets were independently
            verified empty on 2 December 2026, and the active database media-reference scan returned zero matches.
          </p>
        </div>
      </div>

      <div className="rounded-xl border border-success/30 bg-success-container/20 p-3 text-sm text-success">
        <p className="font-semibold">Verified inventory: 0 objects, 0 bytes</p>
        <p className="mt-1 text-xs">
          Public bucket: Hello Sadiqabad · Private bucket: hs-pending-business-media
        </p>
      </div>

      <div className="flex items-start gap-2 rounded-xl border border-outline-variant/40 p-3 text-xs text-on-surface-variant">
        <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" />
        <p>
          The destructive one-time endpoint has been retired. New website uploads use Cloudflare R2.
          Existing Supabase Storage RLS policies remain unchanged as required; this status does not
          claim that direct authenticated Storage API writes are globally blocked.
        </p>
      </div>
    </Card>
  );
}
