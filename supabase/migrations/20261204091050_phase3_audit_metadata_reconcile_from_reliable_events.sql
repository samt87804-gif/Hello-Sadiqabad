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

-- Keep future audit metadata timestamps server-generated rather than accepting
-- client-supplied business timestamps.
CREATE OR REPLACE FUNCTION public.capture_business_audit_metadata()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  v_actor uuid := auth.uid();
  v_now timestamptz := clock_timestamp();
BEGIN
  IF TG_OP = 'INSERT' THEN
    INSERT INTO public.business_audit_metadata (
      business_id, created_by, created_at, updated_by, updated_at
    )
    VALUES (
      NEW.id,
      COALESCE(v_actor, NEW.created_by),
      v_now,
      COALESCE(v_actor, NEW.created_by),
      v_now
    )
    ON CONFLICT (business_id) DO NOTHING;
  ELSE
    INSERT INTO public.business_audit_metadata (
      business_id, created_by, created_at, updated_by, updated_at
    )
    VALUES (
      NEW.id,
      OLD.created_by,
      OLD.created_at,
      v_actor,
      v_now
    )
    ON CONFLICT (business_id) DO UPDATE
      SET updated_by = EXCLUDED.updated_by,
          updated_at = EXCLUDED.updated_at;
  END IF;
  RETURN NEW;
END;
$function$;

REVOKE ALL ON FUNCTION public.capture_business_audit_metadata() FROM PUBLIC, anon, authenticated, service_role;
