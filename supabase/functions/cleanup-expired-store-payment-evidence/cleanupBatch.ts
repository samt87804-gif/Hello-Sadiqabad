export interface CleanupEvidenceItem {
  evidence_id: string;
  order_id: string;
  business_id: string;
  object_key: string;
}

export interface CleanupBatchDependencies {
  issueDeleteCapability(item: CleanupEvidenceItem): Promise<string>;
  deletePrivateObject(token: string): Promise<{ ok: boolean }>;
  finishCleanup(evidenceId: string, success: boolean, error: string | null): Promise<{ finished: boolean; error: unknown | null }>;
}

export interface CleanupBatchResult {
  claimed: number;
  deleted: number;
  retry_scheduled: number;
}

/** Executes a claimed cleanup batch and persists each delete outcome. */
export async function processCleanupBatch(items: CleanupEvidenceItem[], dependencies: CleanupBatchDependencies): Promise<CleanupBatchResult> {
  let deleted = 0;
  let retried = 0;
  for (const item of items) {
    let success = false;
    try {
      const capability = await dependencies.issueDeleteCapability(item);
      const result = await dependencies.deletePrivateObject(capability);
      success = result.ok === true;
    } catch {
      success = false;
    }
    const { finished, error } = await dependencies.finishCleanup(
      item.evidence_id, success, success ? null : "Private R2 deletion did not complete",
    );
    if (!error && finished === true && success) deleted++;
    else retried++;
  }
  return { claimed: items.length, deleted, retry_scheduled: retried };
}
