import { getSupabaseClient } from './supabase';
import { compressImageFile } from './imageCompression';
import { buildAdminMediaObjectKey, type AdminImagePurpose } from './adminMediaKeys';

export { type AdminImagePurpose } from './adminMediaKeys';

export const ADMIN_MEDIA_BUCKET = 'Hello Sadiqabad';
export const R2_PUBLIC_MEDIA_BASE_URL = 'https://media.hellosadiqabad.com';
export const MAX_ADMIN_IMAGE_BYTES = 15 * 1024 * 1024;
const MAX_COMPRESSED_IMAGE_BYTES = 8 * 1024 * 1024;

const IMAGE_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/avif']);

export async function cleanupAdminImageUpload(capability: string): Promise<boolean> {
  if (!capability) return false;
  try {
    const response = await fetch('/api/media/ops', {
      method: 'POST',
      headers: { 'X-Media-Capability': capability },
    });
    return response.ok;
  } catch {
    return false;
  }
}

export async function uploadAdminImage(
  source: File,
  purpose: AdminImagePurpose
): Promise<{
  path: string;
  publicUrl: string;
  cleanupCapability: string;
  originalBytes: number;
  compressedBytes: number;
  width: number;
  height: number;
}> {
  if (!IMAGE_TYPES.has(source.type)) {
    throw new Error('JPG, PNG, WebP ya AVIF image select karein. SVG aur doosri file types allowed nahi.');
  }
  if (source.size > MAX_ADMIN_IMAGE_BYTES) {
    throw new Error('Original image 15 MB se chhoti honi chahiye.');
  }
  if (typeof createImageBitmap === 'undefined') {
    throw new Error('Is browser mein image compression supported nahi. Updated Chrome/Edge use karein.');
  }

  const client = getSupabaseClient();
  if (!client) throw new Error('Supabase session configured nahi hai; Admin image upload available nahi.');
  const { data: authData, error: authError } = await client.auth.getUser();
  if (authError || !authData.user) throw new Error('Image upload ke liye admin login dobara verify karein.');

  const maxDimension = purpose === 'payment' ? 256 : purpose === 'profile' ? 900 : purpose === 'banner' ? 1920 : purpose === 'directory' ? 1200 : 1600;
  const quality = purpose === 'profile' ? 0.86 : purpose === 'banner' ? 0.83 : purpose === 'payment' ? 0.82 : 0.84;
  const compressed = await compressImageFile(source, {
    maxDimension,
    quality,
    maxInputBytes: MAX_ADMIN_IMAGE_BYTES,
    maxOutputBytes: MAX_COMPRESSED_IMAGE_BYTES,
  });
  if (compressed.file.type !== 'image/webp' || compressed.compressedBytes >= compressed.originalBytes) {
    throw new Error('Image compression required size reduction nahi kar saki. Doosri image select karein.');
  }

  const { data: authorization, error: authorizationError } = await client.functions.invoke('create-admin-site-media-upload', {
    body: {
      action: 'upload',
      purpose,
      mime_type: compressed.file.type,
      file_size_bytes: compressed.file.size,
    },
  });
  const upload = authorization?.data;
  if (authorizationError || authorization?.ok !== true ||
      typeof upload?.path !== 'string' ||
      typeof upload?.capability !== 'string' ||
      typeof upload?.cleanup_capability !== 'string') {
    throw new Error(authorization?.error || authorizationError?.message || 'Secure R2 Admin image permission could not be prepared.');
  }

  try {
    const response = await fetch('/api/media/upload', {
      method: 'POST',
      headers: {
        'Content-Type': compressed.file.type,
        'X-Media-Capability': upload.capability,
      },
      body: compressed.file,
    });
    const result = await response.json().catch(() => null);
    const publicUrl = result?.data?.public_url;
    const expectedKey = buildAdminMediaObjectKey(authData.user.id, purpose, upload.path.split('/').at(-1)?.replace(/\.webp$/i, '') ?? '');
    if (!response.ok || result?.ok !== true ||
        result?.data?.object_key !== upload.path ||
        upload.path !== expectedKey ||
        typeof publicUrl !== 'string' ||
        publicUrl !== R2_PUBLIC_MEDIA_BASE_URL + '/' + upload.path) {
      throw new Error(result?.error || 'Cloudflare R2 Admin image upload failed.');
    }
    return {
      path: upload.path,
      publicUrl,
      cleanupCapability: upload.cleanup_capability,
      originalBytes: compressed.originalBytes,
      compressedBytes: compressed.compressedBytes,
      width: compressed.width,
      height: compressed.height,
    };
  } catch (error) {
    const cleaned = await cleanupAdminImageUpload(upload.cleanup_capability);
    if (!cleaned) {
      throw new Error('R2 upload fail hui aur temporary image cleanup confirm nahi ho saki. Admin support se rabta karein.');
    }
    throw error;
  }
}
