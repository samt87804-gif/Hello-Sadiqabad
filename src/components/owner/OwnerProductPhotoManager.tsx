import React, { useCallback, useEffect, useState } from 'react';
import type { BusinessPublicView } from '../../types/directory';
import type { PlanRow, ProductRow } from '../../types/database';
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

interface ProductPhotoAsset {
  id: string;
  product_id: string;
  status: string;
  created_at: string;
  storage_path: string | null;
}

const RESERVED_STATUSES = ['pending_review', 'approved_pending_promotion', 'approved_published', 'removal_requested'];

export function OwnerProductPhotoManager({
  business,
  product,
  plans,
}: {
  business: BusinessPublicView;
  product: ProductRow;
  plans: PlanRow[];
}) {
  const { showToast } = useToast();
  const [assets, setAssets] = useState<ProductPhotoAsset[]>([]);
  const [photoUrls, setPhotoUrls] = useState<string[]>(product.photo_urls ?? []);
  const [file, setFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const realtimeRefreshKey = useRealtimeRefreshKey(['business_media_assets', 'business_products']);
  const planCode = effectivePlanCode(business.plan_code, business.plan_expires_at);
  const activePlan = plans.find((plan) => plan.code === planCode) ?? null;
  const photoLimit = Number(activePlan?.limits?.product_photos ?? 0);
  const reservedCount = assets.filter((asset) => RESERVED_STATUSES.includes(asset.status)).length;
  const atCapacity = photoLimit <= 0 || reservedCount >= photoLimit;
  const productInactive = !product.is_active;

  const reload = useCallback(async () => {
    const client = getSupabaseClient();
    if (!client) {
      setAssets([]);
      setLoading(false);
      return;
    }
    try {
      const [assetResult, productResult] = await Promise.all([
        client.from('business_media_assets')
          .select('id,product_id,status,created_at,storage_path')
          .eq('business_id', business.id)
          .eq('product_id', product.id)
          .eq('media_field', 'product')
          .order('created_at', { ascending: false })
          .limit(10),
        client.from('business_products').select('photo_urls')
          .eq('id', product.id).eq('business_id', business.id).single(),
      ]);
      if (assetResult.error) throw assetResult.error;
      if (productResult.error) throw productResult.error;
      setAssets((assetResult.data ?? []).filter((asset) => !asset.storage_path?.includes('/product-submissions/')) as ProductPhotoAsset[]);
      setPhotoUrls(productResult.data.photo_urls ?? []);
    } catch (error) {
      showToast(error instanceof Error ? error.message : 'Product photo history could not be loaded.', 'error');
    } finally {
      setLoading(false);
    }
  }, [business.id, product.id, showToast]);

  useEffect(() => { void reload(); }, [reload]);
  useEffect(() => {
    if (realtimeRefreshKey > 0) void reload();
  }, [realtimeRefreshKey, reload]);

  const uploadPhoto = async () => {
    if (!file || busy || atCapacity) return;
    const client = getSupabaseClient();
    if (!client) {
      showToast('Please sign in again before uploading product photos.', 'error');
      return;
    }
    if (!['image/jpeg', 'image/png', 'image/webp', 'image/avif'].includes(file.type) ||
        file.size <= 0 || file.size > 15 * 1024 * 1024) {
      showToast('Choose a JPG, PNG, WebP or AVIF image no larger than 15 MB.', 'error');
      return;
    }

    setBusy(true);
    let cleanupCapability: string | null = null;
    try {
      const compressed = await compressImageFile(file, {
        maxDimension: 1600,
        quality: 0.80,
        maxInputBytes: 15 * 1024 * 1024,
        maxOutputBytes: 5 * 1024 * 1024,
      });
      if (compressed.compressedBytes >= compressed.originalBytes ||
          compressed.file.type !== 'image/webp' || compressed.file.size > 5 * 1024 * 1024) {
        throw new Error('Image must convert to a WebP file smaller than the original and no larger than 5 MB.');
      }

      const { data: authorization, error: authorizationError } = await client.functions.invoke('create-business-media-upload', {
        body: {
          mode: 'owner_change',
          business_id: business.id,
          product_id: product.id,
          media_field: 'product',
          mime_type: compressed.file.type,
          file_size_bytes: compressed.file.size,
        },
      });
      const r2 = authorization?.data?.r2;
      if (authorizationError || !authorization?.ok ||
          typeof r2?.path !== 'string' ||
          typeof r2?.capability !== 'string' ||
          typeof r2?.cleanup_capability !== 'string' ||
          r2.upload_url !== '/api/media/upload') {
        throw new Error(authorization?.error || authorizationError?.message || 'Secure product photo upload could not be prepared.');
      }

      cleanupCapability = r2.cleanup_capability;
      const uploadResponse = await fetch(r2.upload_url, {
        method: 'POST',
        headers: { 'Content-Type': compressed.file.type, 'X-Media-Capability': r2.capability },
        body: compressed.file,
      });
      const uploadResult = await uploadResponse.json().catch(() => null);
      if (!uploadResponse.ok || uploadResult?.ok !== true || uploadResult?.data?.object_key !== r2.path) {
        throw new Error(uploadResult?.error || 'Product photo could not be uploaded to private R2 storage.');
      }

      const { data: assetId, error: requestError } = await client.rpc('request_business_product_photo', {
        p_business_id: business.id,
        p_product_id: product.id,
        p_storage_path: r2.path,
        p_mime_type: compressed.file.type,
        p_file_size_bytes: compressed.file.size,
      });
      if (requestError || !assetId) throw requestError ?? new Error('Product photo request could not be recorded.');
      cleanupCapability = null;
      setFile(null);
      showToast('Product photo Admin approval ke liye bhej di gayi hai.', 'success');
      await reload();
    } catch (error) {
      let cleanupFailed = false;
      if (cleanupCapability) {
        try {
          const cleanupResponse = await fetch('/api/media/ops', {
            method: 'POST',
            headers: { 'X-Media-Capability': cleanupCapability },
          });
          cleanupFailed = !cleanupResponse.ok;
        } catch {
          cleanupFailed = true;
        }
      }
      const message = error instanceof Error ? error.message : 'Product photo upload failed.';
      showToast(cleanupFailed
        ? message + ' Temporary photo cleanup could not be confirmed; Admin support se rabta karein.'
        : message, 'error');
    } finally {
      setBusy(false);
    }
  };

  const deletePhoto = async (assetId: string) => {
    try {
      const cleanupComplete = await deleteOwnerBusinessMediaAsset(assetId, business.id);
      showToast(
        cleanupComplete
          ? 'Product photo public se remove ho gayi aur storage cleanup complete hai.'
          : 'Product photo public se foran remove ho gayi hai. Storage cleanup retry queue mein hai.',
        cleanupComplete ? 'success' : 'info'
      );
      await reload();
    } catch (error) {
      showToast(error instanceof Error ? error.message : 'Product photo delete nahi ho saki.', 'error');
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
    <Card className="p-3 space-y-3">
      <div className="flex items-center justify-between gap-2">
        <div>
          <h4 className="text-xs font-bold text-on-surface">Product Photos</h4>
          <p className="text-[11px] text-on-surface-variant">Admin approval ke baad public hongi</p>
        </div>
        <Badge variant="neutral">{reservedCount}/{photoLimit}</Badge>
      </div>
      {photoLimit > 0 ? (
        <div className="space-y-2">
          <Input label="Add photo (JPG, PNG, WebP or AVIF · max 15 MB)" type="file"
            accept="image/jpeg,image/png,image/webp,image/avif"
            disabled={busy || atCapacity || productInactive}
            onChange={(event) => { setFile(event.target.files?.[0] ?? null); event.currentTarget.value = ''; }} />
          {file && <p className="text-[11px] text-on-surface-variant truncate">{file.name}</p>}
          <Button size="sm" fullWidth disabled={!file || busy || atCapacity || productInactive} loading={busy} onClick={() => void uploadPhoto()}>
            Upload photo for Admin approval
          </Button>
          {productInactive && <p className="text-[11px] text-on-surface-variant">Pehle product ko Show karein; phir photos upload kar sakte hain.</p>}
          {atCapacity && <p className="text-[11px] text-on-surface-variant">Is product ki photo limit full hai. Existing photo remove karwane ya plan upgrade karne ke baad nayi photo add ho sakti hai.</p>}
        </div>
      ) : (
        <p className="text-[11px] text-on-surface-variant">Product photos Free plan mein available nahi hain. Existing approved photos remain saved.</p>
      )}
      {photoUrls.length > 0 && (
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
          {photoUrls.map((url, index) => (
            <ImageWithFallback key={url + index} src={url}
              alt={product.name_en + ' product photo ' + (index + 1)}
              className="w-full aspect-square rounded-lg object-cover bg-surface-container-low" />
          ))}
        </div>
      )}
      <div className="space-y-2">
        <p className="text-[11px] font-semibold text-on-surface">Approval history</p>
        {loading ? <p className="text-[11px] text-on-surface-variant">Loading…</p> : assets.length === 0 ? (
          <p className="text-[11px] text-on-surface-variant">No product photo requests yet.</p>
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
        title="Delete product photo"
        message="Yeh photo foran product aur public profile se hata di jayegi. Storage cleanup fail ho to system retry queue mein rakhega."
        confirmLabel="Delete photo"
        onConfirm={async () => {
          if (confirmDeleteId) await deletePhoto(confirmDeleteId);
        }}
      />
    </Card>
  );
}
