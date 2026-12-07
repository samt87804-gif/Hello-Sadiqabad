-- Phase 3: explicit business WhatsApp controls and private audit metadata.
-- Additive only: existing business/contact values and historical audit logs are preserved.

ALTER TABLE public.businesses
  ADD COLUMN IF NOT EXISTS whatsapp_enabled boolean NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS whatsapp_same_as_phone boolean NOT NULL DEFAULT false;

COMMENT ON COLUMN public.businesses.whatsapp_enabled IS
  'Admin-controlled visibility of the public business WhatsApp action. A valid Pakistani mobile number is still required.';
COMMENT ON COLUMN public.businesses.whatsapp_same_as_phone IS
  'When true, the business WhatsApp number is kept synchronized with the primary phone number.';

-- An empty historical WhatsApp value is not treated as an enabled contact.
-- Existing non-empty values remain enabled; public rendering still validates mobile numbers.
UPDATE public.businesses
SET whatsapp_enabled = false
WHERE whatsapp IS NULL OR btrim(whatsapp) = '';

CREATE OR REPLACE FUNCTION public.sync_business_whatsapp_number()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $function$
BEGIN
  IF NEW.whatsapp_same_as_phone THEN
    NEW.whatsapp := NEW.phone_primary;
  END IF;
  RETURN NEW;
END;
$function$;

REVOKE ALL ON FUNCTION public.sync_business_whatsapp_number() FROM PUBLIC, anon, authenticated, service_role;

DROP TRIGGER IF EXISTS a_business_whatsapp_sync ON public.businesses;
CREATE TRIGGER a_business_whatsapp_sync
BEFORE INSERT OR UPDATE ON public.businesses
FOR EACH ROW
EXECUTE FUNCTION public.sync_business_whatsapp_number();

-- Keep actor/time metadata outside the public businesses row. This table is
-- Admin-readable only and intentionally has no cascading FK so audit metadata
-- is not erased if a business record is later removed.
CREATE TABLE IF NOT EXISTS public.business_audit_metadata (
  business_id uuid PRIMARY KEY,
  created_by uuid,
  created_at timestamptz NOT NULL,
  updated_by uuid,
  updated_at timestamptz NOT NULL
);

COMMENT ON TABLE public.business_audit_metadata IS
  'Private current creator and latest meaningful editor metadata for business records. Historical unknown actors remain NULL.';

ALTER TABLE public.business_audit_metadata ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.business_audit_metadata FROM PUBLIC, anon, authenticated, service_role;
GRANT SELECT ON TABLE public.business_audit_metadata TO authenticated;

DROP POLICY IF EXISTS business_audit_metadata_admin_read ON public.business_audit_metadata;
CREATE POLICY business_audit_metadata_admin_read
ON public.business_audit_metadata
FOR SELECT
TO authenticated
USING (
  private.is_super_admin()
  OR private.staff_has_permission('business.create')
  OR private.staff_has_permission('business.publish')
);

-- Backfill creator data only from existing businesses.created_by and creation
-- timestamps. Backfill the latest editor only from the latest recorded UPDATE
-- audit event; a NULL actor remains unknown and is not guessed.
WITH latest_business_updates AS (
  SELECT DISTINCT ON (entity_id)
    entity_id,
    actor_id
  FROM public.audit_logs
  WHERE entity = 'businesses'
    AND action = 'UPDATE'
  ORDER BY entity_id, created_at DESC, id DESC
)
INSERT INTO public.business_audit_metadata (
  business_id,
  created_by,
  created_at,
  updated_by,
  updated_at
)
SELECT
  b.id,
  b.created_by,
  b.created_at,
  latest.actor_id,
  b.updated_at
FROM public.businesses AS b
LEFT JOIN latest_business_updates AS latest
  ON latest.entity_id = b.id::text
ON CONFLICT (business_id) DO NOTHING;

CREATE OR REPLACE FUNCTION public.capture_business_audit_metadata()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  v_actor uuid := auth.uid();
BEGIN
  IF TG_OP = 'INSERT' THEN
    INSERT INTO public.business_audit_metadata (
      business_id, created_by, created_at, updated_by, updated_at
    )
    VALUES (
      NEW.id,
      COALESCE(v_actor, NEW.created_by),
      NEW.created_at,
      COALESCE(v_actor, NEW.created_by),
      NEW.updated_at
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
      NEW.updated_at
    )
    ON CONFLICT (business_id) DO UPDATE
      SET updated_by = EXCLUDED.updated_by,
          updated_at = EXCLUDED.updated_at;
  END IF;

  RETURN NEW;
END;
$function$;

REVOKE ALL ON FUNCTION public.capture_business_audit_metadata() FROM PUBLIC, anon, authenticated, service_role;

DROP TRIGGER IF EXISTS businesses_capture_audit_metadata_insert ON public.businesses;
CREATE TRIGGER businesses_capture_audit_metadata_insert
AFTER INSERT ON public.businesses
FOR EACH ROW
EXECUTE FUNCTION public.capture_business_audit_metadata();

DROP TRIGGER IF EXISTS businesses_capture_audit_metadata_update ON public.businesses;
CREATE TRIGGER businesses_capture_audit_metadata_update
AFTER UPDATE ON public.businesses
FOR EACH ROW
WHEN (
  (to_jsonb(OLD) - ARRAY[
    'owner_name','owner_photo_url','created_at','updated_at','phone_normalized',
    'view_count','call_count','whatsapp_count','review_count','rating_avg','rating_count'
  ]::text[])
  IS DISTINCT FROM
  (to_jsonb(NEW) - ARRAY[
    'owner_name','owner_photo_url','created_at','updated_at','phone_normalized',
    'view_count','call_count','whatsapp_count','review_count','rating_avg','rating_count'
  ]::text[])
)
EXECUTE FUNCTION public.capture_business_audit_metadata();
