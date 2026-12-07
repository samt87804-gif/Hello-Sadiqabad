import React, { useCallback, useEffect, useState } from 'react';
import type { BusinessPublicView } from '../../types/directory';
import type { OfferRow } from '../../types/database';
import { effectivePlanCode } from '../../lib/searchFilter';
import { getSupabaseClient } from '../../lib/supabase';
import { deleteOwnerBusinessMediaAsset, retryOwnerBusinessMediaCleanup } from '../../lib/api';
import { compressImageFile } from '../../lib/imageCompression';
import { useRealtimeRefreshKey } from '../../hooks/useRealtimeRefreshKey';
import { Badge, Card } from '../ui/Surface';
import { Button } from '../ui/Button';
import { Input } from '../ui/FormFields';
import { ImageWithFallback } from '../ui/ImageWithFallback';
import { useToast } from '../ui/Toast';
import { ConfirmDialog } from '../ui/Modal';

interface OfferPosterAsset { id: string; offer_id: string; status: string; created_at: string; }
const RESERVED_STATUSES = ['pending_review', 'approved_pending_promotion', 'approved_published', 'removal_requested'];

export function OwnerOfferPosterManager({ business, offer }: { business: BusinessPublicView; offer: OfferRow }) {
  const { showToast } = useToast();
  const [assets, setAssets] = useState<OfferPosterAsset[]>([]);
  const [posterUrl, setPosterUrl] = useState<string | null>(offer.image_url ?? null);
  const [file, setFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const realtimeRefreshKey = useRealtimeRefreshKey(['business_media_assets', 'offers']);
  const planCode = effectivePlanCode(business.plan_code, business.plan_expires_at);
  const canUpload = planCode === 'basic' || planCode === 'premium';
  const reservedAsset = assets.find((asset) => RESERVED_STATUSES.includes(asset.status));
  const atCapacity = Boolean(posterUrl) || Boolean(reservedAsset);

  const reload = useCallback(async () => {
    const client = getSupabaseClient();
    if (!client) { setAssets([]); setLoading(false); return; }
    try {
      const [assetResult, offerResult] = await Promise.all([
        client.from('business_media_assets').select('id,offer_id,status,created_at')
          .eq('business_id', business.id).eq('offer_id', offer.id).eq('media_field', 'offer')
          .order('created_at', { ascending: false }).limit(10),
        client.from('offers').select('image_url').eq('id', offer.id).eq('business_id', business.id).single(),
      ]);
      if (assetResult.error) throw assetResult.error;
      if (offerResult.error) throw offerResult.error;
      setAssets((assetResult.data ?? []) as OfferPosterAsset[]);
      setPosterUrl(offerResult.data.image_url ?? null);
    } catch (error) {
      showToast(error instanceof Error ? error.message : 'Offer poster history could not be loaded.', 'error');
    } finally { setLoading(false); }
  }, [business.id, offer.id, showToast]);

  useEffect(() => { void reload(); }, [reload]);
  useEffect(() => { if (realtimeRefreshKey > 0) void reload(); }, [realtimeRefreshKey, reload]);

  const uploadPoster = async () => {
    if (!file || busy || atCapacity || !canUpload || business.status !== 'published') return;
    const client = getSupabaseClient();
    if (!client) { showToast('Please sign in again before uploading an offer poster.', 'error'); return; }
    if (!['image/jpeg', 'image/png', 'image/webp', 'image/avif'].includes(file.type) ||
        file.size <= 0 || file.size > 15 * 1024 * 1024) {
      showToast('Choose a JPG, PNG, WebP or AVIF image no larger than 15 MB.', 'error'); return;
    }
    setBusy(true);
    let cleanupCapability: string | null = null;
    try {
      const compressed = await compressImageFile(file, {
        maxDimension: 1600, quality: 0.80,
        maxInputBytes: 15 * 1024 * 1024, maxOutputBytes: 5 * 1024 * 1024,
      });
      if (compressed.compressedBytes >= compressed.originalBytes ||
          compressed.file.type !== 'image/webp' || compressed.file.size > 5 * 1024 * 1024) {
        throw new Error('Poster must convert to WebP, be smaller than the original and no larger than 5 MB.');
      }
      const { data: authorization, error: authorizationError } = await client.functions.invoke('create-business-media-upload', {
        body: {
          mode: 'owner_change', business_id: business.id, offer_id: offer.id, media_field: 'offer',
          mime_type: compressed.file.type, file_size_bytes: compressed.file.size,
        },
      });
      const r2 = authorization?.data?.r2;
      if (authorizationError || !authorization?.ok || typeof r2?.path !== 'string' ||
          typeof r2?.capability !== 'string' || typeof r2?.cleanup_capability !== 'string' ||
          r2.upload_url !== '/api/media/upload') {
        throw new Error(authorization?.error || authorizationError?.message || 'Secure offer poster upload could not be prepared.');
      }
      cleanupCapability = r2.cleanup_capability;
      const uploadResponse = await fetch(r2.upload_url, {
        method: 'POST',
        headers: { 'Content-Type': compressed.file.type, 'X-Media-Capability': r2.capability },
        body: compressed.file,
      });
      const uploadResult = await uploadResponse.json().catch(() => null);
      if (!uploadResponse.ok || uploadResult?.ok !== true || uploadResult?.data?.object_key !== r2.path) {
        throw new Error(uploadResult?.error || 'Offer poster could not be uploaded to private R2 storage.');
      }
      const { data: assetId, error: requestError } = await client.rpc('request_business_offer_poster', {
        p_business_id: business.id, p_offer_id: offer.id, p_storage_path: r2.path,
        p_mime_type: compressed.file.type, p_file_size_bytes: compressed.file.size,
      });
      if (requestError || !assetId) throw requestError ?? new Error('Offer poster request could not be recorded.');
      cleanupCapability = null;
      setFile(null);
      showToast('Offer poster Admin approval ke liye bhej diya gaya hai.', 'success');
      await reload();
    } catch (error) {
      let cleanupFailed = false;
      if (cleanupCapability) {
        try {
          const cleanupResponse = await fetch('/api/media/ops', { method: 'POST', headers: { 'X-Media-Capability': cleanupCapability } });
          cleanupFailed = !cleanupResponse.ok;
        } catch { cleanupFailed = true; }
      }
      const message = error instanceof Error ? error.message : 'Offer poster upload failed.';
      showToast(cleanupFailed
        ? message + ' Temporary poster cleanup could not be confirmed; Admin support se rabta karein.'
        : message, 'error');
    } finally { setBusy(false); }
  };

  const deletePoster = async (assetId: string) => {
    try {
      const cleanupComplete = await deleteOwnerBusinessMediaAsset(assetId, business.id);
      showToast(
        cleanupComplete
          ? 'Offer poster public se remove ho gaya aur storage cleanup complete hai.'
          : 'Offer poster public se foran remove ho gaya hai. Storage cleanup retry queue mein hai.',
        cleanupComplete ? 'success' : 'info'
      );
      await reload();
    } catch (error) {
      showToast(error instanceof Error ? error.message : 'Offer poster delete nahi ho saka.', 'error');
    } finally {
      setConfirmDeleteId(null);
    }
  };

  const retryCleanup = async () => {
    const complete = await retryOwnerBusinessMediaCleanup(business.id);
    showToast(
      complete ? 'Media storage cleanup complete hai.' : 'Kuch media cleanup abhi pending hai; dobara Retry kar sakte hain.',
      complete ? 'success' : 'info'
    );
  };

  return (
    <Card className="mt-3 p-3 space-y-3">
      <div className="flex items-center justify-between gap-2">
        <div>
          <h4 className="text-xs font-bold text-on-surface">Offer Poster</h4>
          <p className="text-[11px] text-on-surface-variant">1 poster per approved offer · Admin approval required</p>
        </div>
        <Badge variant={posterUrl ? 'success' : reservedAsset ? 'warning' : canUpload ? 'neutral' : 'warning'}>
          {posterUrl ? 'Published' : reservedAsset ? reservedAsset.status.replaceAll('_', ' ') : canUpload ? 'No poster' : 'Plan locked'}
        </Badge>
      </div>
      {posterUrl && <ImageWithFallback src={posterUrl} alt={offer.title + ' offer poster'}
        className="w-full max-h-40 rounded-lg object-contain bg-surface-container-low" />}
      {!canUpload ? (
        <p className="text-[11px] text-on-surface-variant">Offer posters Basic aur Premium plans mein available hain. Existing poster data محفوظ rahega.</p>
      ) : business.status !== 'published' ? (
        <p className="text-[11px] text-on-surface-variant">Business publish hone ke baad poster upload kar sakte hain.</p>
      ) : atCapacity ? (
        <p className="text-[11px] text-on-surface-variant">
          {reservedAsset?.status === 'removal_requested'
            ? 'Poster removal Admin approval ka intezar kar rahi hai.'
            : posterUrl
              ? 'Poster public hai. Replace karne ke liye pehle removal request Admin se approve karwayein.'
              : 'Poster request Admin review mein hai.'}
        </p>
      ) : (
        <div className="space-y-2">
          <Input label="Poster (JPG, PNG, WebP or AVIF · max 15 MB)" type="file"
            accept="image/jpeg,image/png,image/webp,image/avif" disabled={busy}
            onChange={(event) => { setFile(event.target.files?.[0] ?? null); event.currentTarget.value = ''; }} />
          {file && <p className="text-[11px] text-on-surface-variant truncate">{file.name}</p>}
          <Button size="sm" fullWidth disabled={!file || busy} loading={busy} onClick={() => void uploadPoster()}>
            Upload poster for Admin approval
          </Button>
        </div>
      )}
      <div className="space-y-2">
        <p className="text-[11px] font-semibold text-on-surface">Poster approval history</p>
        {loading ? <p className="text-[11px] text-on-surface-variant">Loading…</p> : assets.length === 0 ? (
          <p className="text-[11px] text-on-surface-variant">No poster requests yet.</p>
        ) : assets.map((asset) => (
          <div key={asset.id} className="flex items-center justify-between gap-2 border-t border-outline-variant/30 pt-2">
            <div className="min-w-0">
              <p className="text-[11px] text-on-surface">{new Date(asset.created_at).toLocaleDateString()}</p>
              <p className="text-[10px] text-on-surface-variant">{asset.status.replaceAll('_', ' ')}</p>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <Badge variant={asset.status === 'approved_published' ? 'success' : asset.status === 'rejected' ? 'danger' : asset.status === 'unpublished' ? 'neutral' : 'warning'}>
                {asset.status === 'approved_published' ? 'Public' : asset.status === 'rejected' ? 'Rejected' : asset.status === 'unpublished' ? 'Removed' : asset.status === 'removal_requested' ? 'Removal requested' : 'Pending'}
              </Badge>
              {['pending_review','approved_pending_promotion','approved_published','removal_requested','rejected'].includes(asset.status) && (
                <Button size="sm" variant="danger" onClick={() => setConfirmDeleteId(asset.id)}>Delete</Button>
              )}
              {asset.status === 'unpublished' && (
                <Button size="sm" variant="outline" onClick={() => void retryCleanup()}>Retry cleanup</Button>
              )}
            </div>
          </div>
        ))}
      </div>
      <ConfirmDialog
        open={Boolean(confirmDeleteId)}
        onClose={() => setConfirmDeleteId(null)}
        destructive
        title="Delete offer poster"
        message="Yeh poster foran offer se hata diya jayega. Storage cleanup fail ho to system retry queue mein rakhega."
        confirmLabel="Delete poster"
        onConfirm={async () => {
          if (confirmDeleteId) await deletePoster(confirmDeleteId);
        }}
      />
    </Card>
  );
}
