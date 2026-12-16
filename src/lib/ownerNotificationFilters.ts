import type { NotificationRow, NotificationType } from '../types/database';

export type OwnerNotificationReadFilter = 'all' | 'unread' | 'read';
export type OwnerNotificationTypeFilter = 'all' | NotificationType;

export function filterOwnerNotifications(
  notifications: readonly NotificationRow[],
  query: string,
  readFilter: OwnerNotificationReadFilter,
  typeFilter: OwnerNotificationTypeFilter
): NotificationRow[] {
  const normalizedQuery = query.trim().toLocaleLowerCase();
  return notifications.filter((notification) => {
    if (readFilter === 'unread' && notification.is_read) return false;
    if (readFilter === 'read' && !notification.is_read) return false;
    if (typeFilter !== 'all' && notification.type !== typeFilter) return false;
    if (!normalizedQuery) return true;
    const searchable = [notification.title_en, notification.title_ur, notification.body_en, notification.body_ur]
      .join(' ')
      .toLocaleLowerCase();
    return searchable.includes(normalizedQuery);
  });
}
