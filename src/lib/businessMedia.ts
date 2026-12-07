import { getSupabaseClient } from './supabase';
import { compressImageFile } from './imageCompression';

export const BUSINESS_MEDIA_BUCKET = 'Hello Sadiqabad';
export const R2_PUBLIC_MEDIA_BASE_URL = 'https://media.hellosadiqabad.com';
export const MAX_RAW_BUSINESS_IMAGE_BYTES = 15 * 1024 * 1024;

export function getApprovedBusinessMediaUrl(
  bucketId: string | null | undefined,
  publicPath: string,
  legacyPublicUrl: string | null | undefined
): string | null {
  if (bucketId === 'sadiqabad-media-private') {
    return R2_PUBLIC_MEDIA_BASE_URL + '/' + publicPath.replace(/^\/+/, '');
  }
  return legacyPublicUrl ?? null;
}

export type BusinessMediaKind = 'logo' | 'cover' | 'gallery';
export interface BusinessMediaObjectRef {
  provider: 'r2' | 'supabase';
  path: string;
  cleanupCapability?: string;
}
export interface CompressedBusinessImage {
  file: File;
  originalBytes: number;
  compressedBytes: number;
  width: number;
  height: number;
}

function isBusinessMediaUuid(value: string): boolean {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value);
}

export function getBusinessMediaObjectRef(url: string | null | undefined): BusinessMediaObjectRef | null {
  if (!url) return null;
  try {
    const parsed = new URL(url);
    if (parsed.protocol !== 'https:') return null;

    if (url.startsWith(R2_PUBLIC_MEDIA_BASE_URL + '/')) {
      if (parsed.hostname.toLowerCase() !== 'media.hellosadiqabad.com' || parsed.port) return null;
      const path = decodeURIComponent(parsed.pathname.slice(1));
      const parts = path.split('/');
      if (parts.length !== 3 || parts[0] !== 'business-media' ||
          !isBusinessMediaUuid(parts[1]) ||
          !isBusinessMediaUuid(parts[2].slice(0, 36)) ||
          (parts[2].slice(36) !== '-logo.webp' && parts[2].slice(36) !== '-cover.webp')) return null;
      return { provider: 'r2', path };
    }
    const marker = `/storage/v1/object/public/${encodeURIComponent(BUSINESS_MEDIA_BUCKET)}/`;
    const decodedMarker = `/storage/v1/object/public/${BUSINESS_MEDIA_BUCKET}/`;
    const markerIndex = parsed.pathname.indexOf(marker);
    const decodedIndex = parsed.pathname.indexOf(decodedMarker);
    const index = markerIndex >= 0 ? markerIndex + marker.length
      : decodedIndex >= 0 ? decodedIndex + decodedMarker.length : -1;
    if (index < 0) return null;
    const path = decodeURIComponent(parsed.pathname.slice(index));
    if (!path.startsWith('business-media/')) return null;
    return { provider: 'supabase', path };
  } catch {
    return null;
  }
}

export function getBusinessMediaObjectPath(url: string | null | undefined): string | null {
  return getBusinessMediaObjectRef(url)?.path ?? null;
}

export async function compressBusinessImage(
  source: File,
  kind: BusinessMediaKind
): Promise<CompressedBusinessImage> {
  return compressImageFile(source, {
    maxDimension: kind === 'logo' ? 640 : 1800,
    quality: kind === 'logo' ? 0.82 : 0.80,
    maxInputBytes: MAX_RAW_BUSINESS_IMAGE_BYTES,
    maxOutputBytes: 8 * 1024 * 1024,
  });
}

async function postMediaOperation(capability: string): Promise<boolean> {
  const response = await fetch('/api/media/ops', {
    method: 'POST',
    headers: { 'X-Media-Capability': capability },
  });
  return response.ok;
}

async function issuePublicDeleteCapability(
  client: NonNullable<ReturnType<typeof getSupabaseClient>>,
  path: string
): Promise<string> {
  const { data, error } = await client.functions.invoke('create-admin-business-media-upload', {
    body: { action: 'delete', object_key: path },
  });
  const capability = data?.data?.capability;
  if (error || data?.ok !== true || typeof capability !== 'string') {
    throw new Error(data?.error || error?.message || 'R2 image deletion permission could not be prepared.');
  }
  return capability;
}

export async function uploadBusinessImage(
  file: File,
  kind: BusinessMediaKind
): Promise<{ path: string; publicUrl: string; ref: BusinessMediaObjectRef }> {
  const client = getSupabaseClient();
  if (!client) throw new Error('Supabase session configured nahi hai; Admin image upload available nahi.');
  if (kind === 'gallery') throw new Error('Gallery uploads use the separate Admin gallery workflow.');
  if (file.type !== 'image/webp' || file.size <= 0 || file.size > 8 * 1024 * 1024) {
    throw new Error('Sirf compressed WebP image (maximum 8 MB) upload ho sakti hai.');
  }

  const { data, error } = await client.functions.invoke('create-admin-business-media-upload', {
    body: {
      action: 'upload',
      media_field: kind,
      mime_type: file.type,
      file_size_bytes: file.size,
    },
  });
  const upload = data?.data;
  if (error || data?.ok !== true || typeof upload?.path !== 'string' ||
      typeof upload?.capability !== 'string' || typeof upload?.cleanup_capability !== 'string') {
    throw new Error(data?.error || error?.message || 'Secure R2 image upload permission could not be prepared.');
  }

  try {
    const response = await fetch('/api/media/upload', {
      method: 'POST',
      headers: {
        'Content-Type': file.type,
        'X-Media-Capability': upload.capability,
      },
      body: file,
    });
    const result = await response.json().catch(() => null);
    const publicUrl = result?.data?.public_url;
    if (!response.ok || result?.ok !== true || typeof publicUrl !== 'string' ||
        !publicUrl.startsWith(R2_PUBLIC_MEDIA_BASE_URL + '/')) {
      throw new Error(result?.error || 'Cloudflare R2 image upload failed.');
    }
    return {
      path: upload.path,
      publicUrl,
      ref: { provider: 'r2', path: upload.path, cleanupCapability: upload.cleanup_capability },
    };
  } catch (error) {
    const cleaned = await postMediaOperation(upload.cleanup_capability).catch(() => false);
    if (!cleaned) {
      throw new Error('R2 upload failed and temporary-object cleanup could not be confirmed. Admin support se rabta karein.');
    }
    throw error;
  }
}

export async function deleteBusinessImages(refs: BusinessMediaObjectRef[]): Promise<void> {
  if (!refs.length) return;
  const client = getSupabaseClient();
  if (!client) throw new Error('Image cleanup ke liye Admin login dobara verify karein.');

  const unique = refs.filter((ref, index, all) =>
    all.findIndex((item) => item.provider === ref.provider && item.path === ref.path) === index
  );
  const r2Refs = unique.filter((ref) => ref.provider === 'r2');
  const legacyPaths = unique.filter((ref) => ref.provider === 'supabase').map((ref) => ref.path);

  for (const ref of r2Refs) {
    let deleted = ref.cleanupCapability
      ? await postMediaOperation(ref.cleanupCapability).catch(() => false)
      : false;
    if (!deleted) {
      const capability = await issuePublicDeleteCapability(client, ref.path);
      deleted = await postMediaOperation(capability);
    }
    if (!deleted) throw new Error('Cloudflare R2 se purani business image delete nahi ho saki.');
  }

  if (legacyPaths.length) {
    const { error } = await client.storage.from(BUSINESS_MEDIA_BUCKET).remove(legacyPaths);
    if (error) throw error;
  }
}
