import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { processCleanupBatch, type CleanupEvidenceItem } from './cleanupBatch.ts';

const item: CleanupEvidenceItem = {
  evidence_id: '00000000-0000-4000-8000-000000000001',
  order_id: '00000000-0000-4000-8000-000000000002',
  business_id: '00000000-0000-4000-8000-000000000003',
  object_key: 'store-order-evidence/test/order/evidence.webp',
};

function dependencies(overrides: Partial<{
  issueDeleteCapability: (value: CleanupEvidenceItem) => Promise<string>;
  deletePrivateObject: (token: string) => Promise<{ ok: boolean }>;
  finishCleanup: (id: string, success: boolean, error: string | null) => Promise<{ finished: boolean; error: unknown | null }>;
}> = {}) {
  return {
    issueDeleteCapability: async () => 'single-use-capability',
    deletePrivateObject: async () => ({ ok: true }),
    finishCleanup: async (_id: string, success: boolean) => ({ finished: success, error: null }),
    ...overrides,
  };
}

describe('private payment evidence cleanup worker batch', () => {
  it('counts a successful private R2 deletion only after DB completion succeeds', async () => {
    let finishedSuccess: boolean | undefined;
    const result = await processCleanupBatch([item], dependencies({
      finishCleanup: async (_id, success) => {
        finishedSuccess = success;
        return { finished: true, error: null };
      },
    }));
    assert.deepEqual(result, { claimed: 1, deleted: 1, retry_scheduled: 0 });
    assert.equal(finishedSuccess, true);
  });

  it('schedules DB retry when the private media endpoint returns a non-success response', async () => {
    let finishArgs: [string, boolean, string | null] | undefined;
    const result = await processCleanupBatch([item], dependencies({
      deletePrivateObject: async () => ({ ok: false }),
      finishCleanup: async (id, success, error) => {
        finishArgs = [id, success, error];
        return { finished: false, error: null };
      },
    }));
    assert.deepEqual(result, { claimed: 1, deleted: 0, retry_scheduled: 1 });
    assert.deepEqual(finishArgs, [item.evidence_id, false, 'Private R2 deletion did not complete']);
  });

  it('schedules DB retry when the private R2 request throws due to a network failure', async () => {
    let finishSuccess: boolean | undefined;
    const result = await processCleanupBatch([item], dependencies({
      deletePrivateObject: async () => { throw new Error('synthetic network failure'); },
      finishCleanup: async (_id, success) => {
        finishSuccess = success;
        return { finished: false, error: null };
      },
    }));
    assert.deepEqual(result, { claimed: 1, deleted: 0, retry_scheduled: 1 });
    assert.equal(finishSuccess, false);
  });

  it('schedules DB retry when issuing the one-time capability fails', async () => {
    let finishSuccess: boolean | undefined;
    const result = await processCleanupBatch([item], dependencies({
      issueDeleteCapability: async () => { throw new Error('synthetic capability failure'); },
      finishCleanup: async (_id, success) => {
        finishSuccess = success;
        return { finished: false, error: null };
      },
    }));
    assert.deepEqual(result, { claimed: 1, deleted: 0, retry_scheduled: 1 });
    assert.equal(finishSuccess, false);
  });

  it('does not report deletion complete if the database completion RPC fails', async () => {
    const result = await processCleanupBatch([item], dependencies({
      finishCleanup: async () => ({ finished: false, error: new Error('synthetic RPC failure') }),
    }));
    assert.deepEqual(result, { claimed: 1, deleted: 0, retry_scheduled: 1 });
  });
});
