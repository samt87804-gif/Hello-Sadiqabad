import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import type { BusinessPublicView } from '../../types/directory';
import type { PlanRow } from '../../types/database';
import { effectivePlanCode } from '../../lib/searchFilter';
import { getSupabaseClient } from '../../lib/supabase';
import { deleteOwnerBusinessMediaAsset, retryOwnerBusinessMediaCleanup } from '../../lib/api';
import { compressBusinessImage, getApprovedBusinessMediaUrl } from '../../lib/businessMedia';
import { useRealtimeRefreshKey } from '../../hooks/useRealtimeRefreshKey';
import { Badge, Card } from '../ui/Surface';
import { Button } from '../ui/Button';
import { Input } from '../ui/FormFields';
import { ImageWithFallback } from '../ui/ImageWithFallback';
import { useToast } from '../ui/Toast';
import { ConfirmDialog } from '../ui/Modal';

interface GalleryAsset {
  id: string;
  media_field: string;
  status: string;
  created_at: string;
  mime_type: string;
  bucket_id: string | null;
}

export function OwnerPhotoGalleryManager({ business, plans }: { business: BusinessPublicView; plans: PlanRow[] }) {
  const { showToast } = useToast();
  const [assets, setAssets] = useState<GalleryAsset[]>([]);
  const [file, setFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const realtimeRefreshKey = useRealtimeRefreshKey(['business_media_assets', 'businesses']);
  const planCode = effectivePlanCode(business.plan_code, business.plan_expires_at);
  const activePlan = plans.find((plan) => plan.code === planCode) ?? plans[0];
  const maxGallery = activePlan?.limits.gallery ?? 0;
  const galleryUrls = business.gallery_urls ?? [];
  const pendingCount = assets.filter((asset) => ['pending_review', 'approved_pending_promotion'].includes(asset.status)).length;
  const galleryUsedCount = galleryUrls.length + pendingCount;
  const atCapacity = galleryUsedCount >= maxGallery;

  const reload = useCallback(async () => {
    const client = getSupabaseClient();
    if (!client) {
      setAssets([]);
      setLoading(false);
      return;
    }
    try {
      const { data, error } = await client.from('business_media_assets')
        .select('id,media_field,status,created_at,mime_type,bucket_id')
        .eq('business_id', business.id)
        .eq('media_field', 'gallery')
        .order('created_at', { ascending: false })
        .limit(50);
      if (error) throw error;
      setAssets((data ?? []) as GalleryAsset[]);
    } catch (error) {
      showToast(error instanceof Error ? error.message : 'Photo gallery history could not be loaded.', 'error');
    } finally {
      setLoading(false);
    }
  }, [business.id, showToast]);

  useEffect(() => { void reload(); }, [reload]);
  useEffect(() => {
    if (realtimeRefreshKey > 0) void reload();
  }, [realtimeRefreshKey, reload]);

  const submitGalleryImage = async () => {
    if (!file || busy) return;
    const client = getSupabaseClient();
    if (!client) {
      showToast('Please sign in again before uploading a gallery photo.', 'error');
      return;
    }
    if (maxGallery <= 0) {
      showToast('Photo gallery is not included in your current plan.', 'error');
      return;
    }
    if (atCapacity) {
      showToast('Your current plan gallery limit has been reached.', 'error');
      return;
    }
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type) || file.size <= 0 || file.size > 5 * 1024 * 1024) {
      showToast('Choose a JPG, PNG or WebP image no larger than 5 MB.', 'error');
      return;
    }

    setBusy(true);
    let storagePath: string | null = null;
    let cleanupCapability: string | null = null;
    let requestCreated = false;
    try {
      const compressedImage = await compressBusinessImage(file, 'gallery');
      const uploadFile = compressedImage.file;
      if (compressedImage.compressedBytes >= compressedImage.originalBytes || uploadFile.size > 5 * 1024 * 1024) {
        throw new Error('Image must compress to a WebP file smaller than the original and no larger than 5 MB.');
      }

      const { data: authorization, error: authorizationError } = await client.functions.invoke('create-business-media-upload', {
        body: {
          mode: 'owner_change',
          business_id: business.id,
          media_field: 'gallery',
          mime_type: uploadFile.type,
          file_size_bytes: uploadFile.size,
        },
      });
      const r2Authorization = authorization?.data?.r2;
      if (authorizationError || !authorization?.ok ||
          typeof r2Authorization?.path !== 'string' ||
          typeof r2Authorization?.capability !== 'string' ||
          typeof r2Authorization?.cleanup_capability !== 'string') {
        throw new Error(authorization?.error || authorizationError?.message || 'A secure R2 gallery upload could not be prepared.');
      }

      storagePath = r2Authorization.path;
      cleanupCapability = r2Authorization.cleanup_capability;
      const uploadResponse = await fetch('/api/media/upload', {
        method: 'POST',
        headers: { 'Content-Type': uploadFile.type, 'X-Media-Capability': r2Authorization.capability },
        body: uploadFile,
      });
      const uploadResult = await uploadResponse.json().catch(() => null);
      if (!uploadResponse.ok || uploadResult?.ok !== true || uploadResult?.data?.object_key !== storagePath) {
        throw new Error(uploadResult?.error || 'Gallery photo could not be uploaded to private R2 storage.');
      }

      const { data: requestId, error: requestError } = await client.rpc('request_business_image_change', {
        p_business_id: business.id,
        p_media_field: 'gallery',
        p_storage_path: storagePath,
        p_mime_type: uploadFile.type,
        p_file_size_bytes: uploadFile.size,
      });
      if (requestError || !requestId) throw requestError ?? new Error('The gallery photo request could not be recorded.');
      requestCreated = true;
      setFile(null);
      showToast('Gallery photo sent to Admin for approval. It will appear publicly after approval.', 'success');
      await reload();
    } catch (error) {
      if (storagePath && !requestCreated) {
        await client.functions.invoke('cleanup-business-media-upload', {
          body: {
            mode: 'owner_change',
            business_id: business.id,
            storage_paths: [storagePath],
            r2_cleanup_capabilities: cleanupCapability ? [cleanupCapability] : [],
          },
        }).catch(() => undefined);
      }
      showToast(error instanceof Error ? error.message : 'The gallery photo request could not be sent.', 'error');
    } finally {
      setBusy(false);
    }
  };

  const deletePhoto = async (assetId: string) => {
    try {
      const cleanupComplete = await deleteOwnerBusinessMediaAsset(assetId, business.id);
      showToast(
        cleanupComplete
          ? 'Photo public gallery se remove ho gayi aur storage cleanup bhi complete hai.'
          : 'Photo public gallery se foran remove ho gayi hai. Storage cleanup retry queue mein hai.',
        cleanupComplete ? 'success' : 'info'
      );
      await reload();
    } catch (error) {
      showToast(error instanceof Error ? error.message : 'Photo delete nahi ho saki.', 'error');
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
    <Card className="p-4 sm:p-5 space-y-4">
      <div className="flex items-start justify-between gap-3 flex-wrap">
        <div>
          <h2 className="text-base font-bold text-on-surface">Photo Gallery</h2>
          <p className="text-xs text-on-surface-variant mt-1">Upload photos for Admin review and see which photos are already public</p>
        </div>
        <Badge variant="neutral">{galleryUsedCount} / {maxGallery} published or pending limit</Badge>
      </div>
      {maxGallery > 0 ? (
        <div className="rounded-xl border border-outline-variant/40 p-3 space-y-3">
          <Input label="Add gallery photo (JPG, PNG or WebP · max 5 MB)" type="file" accept="image/jpeg,image/png,image/webp"
            disabled={busy || atCapacity}
            onChange={(event) => { setFile(event.target.files?.[0] ?? null); event.currentTarget.value = ''; }} />
          {file && <p className="text-[11px] text-on-surface-variant truncate">{file.name}</p>}
          <Button size="sm" fullWidth disabled={!file || busy || atCapacity} loading={busy} onClick={() => void submitGalleryImage()}>
            Send gallery photo for Admin approval
          </Button>
          {atCapacity && <p className="text-xs text-on-surface-variant">Your current plan's gallery limit is full. Upgrade your plan to add more photos.</p>}
        </div>
      ) : (
        <p className="text-xs text-on-surface-variant">Photo Gallery is not included in your current plan. Existing public photos remain visible. <Link to="/owner/plan" className="font-bold text-primary underline">View plans</Link></p>
      )}
      {galleryUrls.length > 0 ? (
        <div className="space-y-2">
          <h3 className="text-sm font-bold text-on-surface">Public gallery</h3>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
            {galleryUrls.map((url, index) => (
              <div key={url + index} className="rounded-xl border border-outline-variant/30 p-2 space-y-1">
                <ImageWithFallback src={url} alt={business.name_en + ' gallery photo ' + (index + 1)} className="w-full aspect-square rounded-lg object-cover" />
                <Badge variant="success">Public</Badge>
              </div>
            ))}
          </div>
        </div>
      ) : (
        <p className="text-xs text-on-surface-variant rounded-lg bg-surface-container-low p-3">No public gallery photos yet.</p>
      )}
      <div className="space-y-2">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-sm font-bold text-on-surface">Upload & approval history</h3>
          <Button size="sm" variant="outline" disabled={loading} onClick={() => void reload()}>Refresh</Button>
        </div>
        {loading ? <p className="text-xs text-on-surface-variant">Loading gallery history…</p> : assets.length === 0 ? (
          <p className="text-xs text-on-surface-variant">No gallery requests yet.</p>
        ) : assets.map((asset) => {
          const extension = asset.mime_type === 'image/jpeg' ? 'jpg' : asset.mime_type === 'image/png' ? 'png' : 'webp';
          const publicPath = `businesses/${business.id}/gallery/${asset.id}.${extension}`;
          const legacyPublicUrl = !asset.bucket_id || asset.bucket_id === 'sadiqabad-media-private'
            ? null
            : getSupabaseClient()?.storage.from('Hello Sadiqabad').getPublicUrl(publicPath).data.publicUrl;
          const publicUrl = asset.bucket_id
            ? getApprovedBusinessMediaUrl(asset.bucket_id, publicPath, legacyPublicUrl)
            : null;
          const published = asset.status === 'approved_published';
          return (
            <div key={asset.id} className="flex items-center gap-3 rounded-xl border border-outline-variant/30 p-2">
              {published && publicUrl ? <ImageWithFallback src={publicUrl} alt="Approved gallery photo" className="w-14 h-14 rounded-lg object-cover" /> : <div className="w-14 h-14 rounded-lg bg-surface-container-low flex items-center justify-center text-xs text-on-surface-variant">Photo</div>}
              <div className="flex-1 min-w-0">
                <p className="text-xs font-semibold text-on-surface">{new Date(asset.created_at).toLocaleDateString()}</p>
                <p className="text-[11px] text-on-surface-variant capitalize">{asset.status.replaceAll('_', ' ')}</p>
              </div>
              <Badge variant={published ? 'success' : asset.status === 'rejected' ? 'danger' : asset.status === 'unpublished' ? 'neutral' : 'warning'}>
                {published ? 'Public' : asset.status === 'rejected' ? 'Rejected' : asset.status === 'unpublished' ? 'Removed' : asset.status === 'removal_requested' ? 'Removal requested' : 'Pending'}
              </Badge>
              {['pending_review','approved_pending_promotion','approved_published','removal_requested','rejected'].includes(asset.status) && (
                <Button size="sm" variant="danger" onClick={() => setConfirmDeleteId(asset.id)}>Delete</Button>
              )}
              {asset.status === 'unpublished' && (
                <Button size="sm" variant="outline" onClick={() => void retryCleanup()}>Retry cleanup</Button>
              )}
            </div>
          );
        })}
      </div>
      <ConfirmDialog
        open={Boolean(confirmDeleteId)}
        onClose={() => setConfirmDeleteId(null)}
        destructive
        title="Delete gallery photo"
        message="Yeh photo foran public gallery se hata di jayegi. Storage cleanup fail ho to system usay retry queue mein rakhega."
        confirmLabel="Delete photo"
        onConfirm={async () => {
          if (confirmDeleteId) await deletePhoto(confirmDeleteId);
        }}
      />
    </Card>
  );
}
