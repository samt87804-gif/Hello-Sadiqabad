import { getSupabaseClient } from './supabase';
import { invalidateBusinessDirectoryCache } from './api';
import {
  ADMIN_PORTAL_REALTIME_TABLES,
  OWNER_PORTAL_REALTIME_TABLES,
  getOwnerRealtimeFilter,
  isDirectoryDataTable,
  parsePublicDataChange,
  type RealtimeDataChangeDetail,
} from './realtimeDataSyncConfig';

export type PortalRealtimeScope = 'admin' | 'owner';

const PUBLIC_CHANNEL_TOPIC = 'site-data:public';
const PUBLIC_CHANNEL_EVENT = 'site_data_changed';

function dispatchDatabaseChange(detail: RealtimeDataChangeDetail): void {
  if (typeof window === 'undefined') return;
  if (detail.table === '*' || isDirectoryDataTable(detail.table)) {
    invalidateBusinessDirectoryCache();
  }
  window.dispatchEvent(new CustomEvent<RealtimeDataChangeDetail>('hs:database-change', { detail }));
}

function dispatchRealtimeStatus(scope: PortalRealtimeScope | 'public', status: string): void {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(new CustomEvent('hs:realtime-status', { detail: { scope, status } }));
}

/**
 * Public pages receive a minimal invalidation event, never a database row.
 * The channel is private so browsers cannot publish fake refresh events; its
 * narrowly scoped SELECT policy permits receiving this harmless topic only.
 */
export function startPublicRealtimeDataSync(): () => void {
  const client = getSupabaseClient();
  if (!client || typeof window === 'undefined') return () => undefined;

  void client.realtime.setAuth();
  const channel = client.channel(PUBLIC_CHANNEL_TOPIC, { config: { private: true } });
  let hasSubscribed = false;

  channel
    .on('broadcast', { event: PUBLIC_CHANNEL_EVENT }, (message) => {
      const change = parsePublicDataChange(message);
      if (!change) return;
      dispatchDatabaseChange({ ...change, source: 'broadcast' });
    })
    .subscribe((status) => {
      dispatchRealtimeStatus('public', status);
      if (status === 'SUBSCRIBED') {
        if (hasSubscribed) {
          dispatchDatabaseChange({ table: '*', operation: 'RESYNC', scope: 'all', source: 'lifecycle' });
        }
        hasSubscribed = true;
      }
    });

  const { data: { subscription } } = client.auth.onAuthStateChange((_event, session) => {
    if (session?.access_token) void client.realtime.setAuth(session.access_token);
    else void client.realtime.setAuth();
  });

  const onVisibilityChange = () => {
    if (document.visibilityState === 'visible') {
      dispatchDatabaseChange({ table: '*', operation: 'RESYNC', scope: 'all', source: 'lifecycle' });
    }
  };
  const onOnline = () => {
    dispatchDatabaseChange({ table: '*', operation: 'RESYNC', scope: 'all', source: 'lifecycle' });
  };
  document.addEventListener('visibilitychange', onVisibilityChange);
  window.addEventListener('online', onOnline);

  return () => {
    subscription.unsubscribe();
    document.removeEventListener('visibilitychange', onVisibilityChange);
    window.removeEventListener('online', onOnline);
    void client.removeChannel(channel);
  };
}

/**
 * Private portal subscriptions use Postgres Changes only while the relevant
 * authenticated portal is open. Existing table RLS remains the authorization
 * boundary; payload rows are never copied into the application event bus.
 */
export async function startPortalRealtimeDataSync(scope: PortalRealtimeScope): Promise<() => void> {
  const client = getSupabaseClient();
  if (!client || typeof window === 'undefined') return () => undefined;

  const { data: { session }, error } = await client.auth.getSession();
  if (error || !session) return () => undefined;

  void client.realtime.setAuth(session.access_token);
  const tables = scope === 'admin' ? ADMIN_PORTAL_REALTIME_TABLES : OWNER_PORTAL_REALTIME_TABLES;
  const channel = client.channel('portal-data-sync:' + scope);
  let hasSubscribed = false;

  for (const table of tables) {
    const filter = scope === 'owner' ? getOwnerRealtimeFilter(table, session.user.id) : null;
    channel.on(
      'postgres_changes',
      {
        event: '*',
        schema: 'public',
        table,
        ...(filter ? { filter } : {}),
      },
      (payload) => {
        dispatchDatabaseChange({
          table,
          operation: payload.eventType,
          scope: 'portal',
          source: 'postgres',
        });
      }
    );
  }

  channel.subscribe((status) => {
    dispatchRealtimeStatus(scope, status);
    if (status === 'SUBSCRIBED') {
      if (hasSubscribed) {
        dispatchDatabaseChange({ table: '*', operation: 'RESYNC', scope: 'all', source: 'lifecycle' });
      }
      hasSubscribed = true;
    }
  });

  return () => {
    void client.removeChannel(channel);
  };
}
