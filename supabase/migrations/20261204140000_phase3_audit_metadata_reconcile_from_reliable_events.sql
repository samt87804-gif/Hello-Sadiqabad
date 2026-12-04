-- Reconcile historical business actor/time metadata from auditable INSERT/UPDATE events only.
-- Direct row timestamps/creator values are not used to guess missing historical actors.

ALTER TABLE public.business_audit_metadata
  ALTER COLUMN updated_at DROP NOT NULL;

WITH latest_business_inserts AS (
  SELECT DISTINCT ON (entity_id)
    entity_id,
    actor_id,
    created_at
  FROM public.audit_logs
  WHERE entity = 'businesses'
    AND action = 'INSERT'
  ORDER BY entity_id, created_at DESC, id DESC
),
latest_meaningful_business_updates AS (
  SELECT DISTINCT ON (entity_id)
    entity_id,
    actor_id,
    created_at
  FROM public.audit_logs
  WHERE entity = 'businesses'
    AND action = 'UPDATE'
    AND details ? 'changes'
  ORDER BY entity_id, created_at DESC, id DESC
)
UPDATE public.business_audit_metadata AS metadata
SET created_by = inserts.actor_id,
    created_at = inserts.created_at,
    updated_by = updates.actor_id,
    updated_at = updates.created_at
FROM latest_business_inserts AS inserts
LEFT JOIN latest_meaningful_business_updates AS updates
  ON updates.entity_id = inserts.entity_id
WHERE metadata.business_id::text = inserts.entity_id;

COMMENT ON COLUMN public.business_audit_metadata.updated_at IS
  'Timestamp of the latest meaningful business UPDATE audit event; NULL when no reliable event exists.';
