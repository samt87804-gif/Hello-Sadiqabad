const HEALTH_HEADERS = {
  'Cache-Control': 'no-store',
  'X-Content-Type-Options': 'nosniff',
};

export async function onRequestGet({ env }) {
  const publicReady = typeof env?.MEDIA_PUBLIC?.get === 'function' &&
    typeof env?.MEDIA_PUBLIC?.put === 'function';
  const privateReady = typeof env?.MEDIA_PRIVATE?.get === 'function' &&
    typeof env?.MEDIA_PRIVATE?.put === 'function';

  if (!publicReady || !privateReady) {
    return Response.json(
      { ok: false, error: 'Media storage is not configured.' },
      { status: 503, headers: HEALTH_HEADERS },
    );
  }

  return Response.json(
    { ok: true, service: 'media-api', storage: 'ready' },
    { status: 200, headers: HEALTH_HEADERS },
  );
}
