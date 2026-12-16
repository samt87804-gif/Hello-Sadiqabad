export type BusinessReviewQueueFilter = 'all' | 'unread' | 'read';

export interface BusinessReviewQueueItem {
  id: string;
  created_at: string;
}

export interface BusinessReviewQueueView<T extends BusinessReviewQueueItem> {
  items: T[];
  totalCount: number;
  unreadCount: number;
  readCount: number;
}

export function buildBusinessReviewQueueView<T extends BusinessReviewQueueItem>(
  submissions: readonly T[],
  readSubmissionIds: ReadonlySet<string>,
  filter: BusinessReviewQueueFilter = 'all',
): BusinessReviewQueueView<T> {
  const unreadCount = submissions.reduce(
    (count, submission) => count + (readSubmissionIds.has(submission.id) ? 0 : 1),
    0,
  );
  const readCount = submissions.length - unreadCount;

  const sorted = [...submissions].sort((left, right) => {
    const readOrder = Number(readSubmissionIds.has(left.id)) - Number(readSubmissionIds.has(right.id));
    if (readOrder !== 0) return readOrder;

    const leftTime = Date.parse(left.created_at);
    const rightTime = Date.parse(right.created_at);
    return (Number.isFinite(rightTime) ? rightTime : 0) - (Number.isFinite(leftTime) ? leftTime : 0);
  });

  const items = filter === 'unread'
    ? sorted.filter((submission) => !readSubmissionIds.has(submission.id))
    : filter === 'read'
      ? sorted.filter((submission) => readSubmissionIds.has(submission.id))
      : sorted;

  return { items, totalCount: submissions.length, unreadCount, readCount };
}
