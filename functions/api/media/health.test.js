import test from 'node:test';
import assert from 'node:assert/strict';
import { onRequestGet } from './health.js';

const bucketStub = {
  get: async () => null,
  put: async () => undefined,
};

test('media health reports unavailable when either R2 binding is missing', async () => {
  const response = await onRequestGet({ env: { MEDIA_PUBLIC: bucketStub } });

  assert.equal(response.status, 503);
  assert.deepEqual(await response.json(), {
    ok: false,
    error: 'Media storage is not configured.',
  });
  assert.equal(response.headers.get('cache-control'), 'no-store');
});

test('media health reports ready when both R2 bindings are present', async () => {
  const response = await onRequestGet({
    env: { MEDIA_PUBLIC: bucketStub, MEDIA_PRIVATE: bucketStub },
  });

  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), {
    ok: true,
    service: 'media-api',
    storage: 'ready',
  });
  assert.equal(response.headers.get('x-content-type-options'), 'nosniff');
});
