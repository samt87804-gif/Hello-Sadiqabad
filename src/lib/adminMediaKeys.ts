export const ADMIN_IMAGE_PURPOSES = [
  'directory',
  'banner',
  'profile',
  'news',
  'campaign',
  'gallery',
  'payment',
  'footer-banner',
  'site-logo',
] as const;

export type AdminImagePurpose = (typeof ADMIN_IMAGE_PURPOSES)[number];

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function isAdminImagePurpose(value: unknown): value is AdminImagePurpose {
  return typeof value === 'string' && (ADMIN_IMAGE_PURPOSES as readonly string[]).includes(value);
}

export function buildAdminMediaObjectKey(
  userId: string,
  purpose: AdminImagePurpose,
  objectId: string,
): string {
  if (!UUID_PATTERN.test(userId) || !UUID_PATTERN.test(objectId) || !isAdminImagePurpose(purpose)) {
    throw new Error('Invalid Admin site-media object identity');
  }
  return `site-media/${userId}/${purpose}/${objectId}.webp`;
}
