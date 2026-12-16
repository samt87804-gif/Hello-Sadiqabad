export const OWNER_PRESENCE_ONLINE_WINDOW_MS = 2 * 60 * 1000;

export interface OwnerPresenceSnapshot {
  owner_id: string;
  last_seen_at: string | null;
}

export function isOwnerPresenceOnline(
  lastSeenAt: string | null | undefined,
  now = Date.now(),
): boolean {
  if (!lastSeenAt) return false;
  const timestamp = Date.parse(lastSeenAt);
  if (!Number.isFinite(timestamp) || timestamp > now) return false;
  return now - timestamp < OWNER_PRESENCE_ONLINE_WINDOW_MS;
}

export function formatOwnerLastSeen(lastSeenAt: string | null | undefined): string {
  if (!lastSeenAt) return 'Never seen';
  const timestamp = Date.parse(lastSeenAt);
  if (!Number.isFinite(timestamp)) return 'Unknown';
  return new Intl.DateTimeFormat('en-PK', {
    dateStyle: 'medium',
    timeStyle: 'short',
    timeZone: 'Asia/Karachi',
  }).format(new Date(timestamp));
}
