import assert from 'node:assert/strict';
import test from 'node:test';
import { ADMIN_IMAGE_PURPOSES, buildAdminMediaObjectKey, isAdminImagePurpose } from './adminMediaKeys';

const userId = '00000000-0000-4000-8000-000000000001';
const objectId = '00000000-0000-4000-8000-000000000002';

test('allows only the established Admin image purposes', () => {
  for (const purpose of ADMIN_IMAGE_PURPOSES) assert.equal(isAdminImagePurpose(purpose), true);
  for (const purpose of ['other', '../gallery', '', null, 4]) assert.equal(isAdminImagePurpose(purpose), false);
});

test('builds an exact public site-media key for the authenticated Admin and purpose', () => {
  assert.equal(
    buildAdminMediaObjectKey(userId, 'gallery', objectId),
    `site-media/${userId}/gallery/${objectId}.webp`,
  );
});

test('rejects unsafe identities and purpose values', () => {
  assert.throws(() => buildAdminMediaObjectKey('../other', 'gallery', objectId));
  assert.throws(() => buildAdminMediaObjectKey(userId, 'gallery' as never, '../object'));
  assert.throws(() => buildAdminMediaObjectKey(userId, 'unknown' as never, objectId));
});
