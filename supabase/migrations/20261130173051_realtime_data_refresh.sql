-- Safe, minimal Realtime invalidation for public content plus RLS-filtered
-- Postgres Changes for authenticated Admin/Owner portal screens.
-- Never broadcast row contents, submission payloads, private notes or credentials.

CREATE OR REPLACE FUNCTION private.broadcast_site_data_change()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_scope text;
BEGIN
  v_scope := CASE TG_TABLE_NAME
    WHEN 'businesses' THEN 'directory'
    WHEN 'categories' THEN 'directory'
    WHEN 'areas' THEN 'directory'
    WHEN 'plans' THEN 'directory'
    WHEN 'offers' THEN 'directory'
    WHEN 'reviews' THEN 'directory'
    WHEN 'business_products' THEN 'directory'
    WHEN 'ads' THEN 'content'
    WHEN 'announcements' THEN 'content'
    WHEN 'news_articles' THEN 'content'
    WHEN 'pages' THEN 'content'
    WHEN 'site_settings' THEN 'settings'
    WHEN 'government_jobs' THEN 'jobs'
    WHEN 'government_schemes' THEN 'jobs'
    WHEN 'sdk_jobs' THEN 'jobs'
    WHEN 'local_authorities' THEN 'civic'
    WHEN 'authority_profiles' THEN 'civic'
    WHEN 'emergency_contacts' THEN 'civic'
    WHEN 'owner_public_profiles' THEN 'profiles'
    WHEN 'owner_public_profile_businesses' THEN 'profiles'
    ELSE 'content'
  END;

  -- A missing daily Realtime partition or temporary Realtime outage must never
  -- roll back the business/admin transaction that caused this notification.
  BEGIN
    PERFORM realtime.send(
      jsonb_build_object(
        'table', TG_TABLE_NAME,
        'operation', TG_OP,
        'scope', v_scope
      ),
      'site_data_changed',
      'site-data:public',
      true
    );
  EXCEPTION WHEN OTHERS THEN
    RAISE WARNING 'Hello Sadiqabad Realtime invalidation failed for %.%: %',
      TG_TABLE_SCHEMA, TG_TABLE_NAME, SQLERRM;
  END;

  RETURN NULL;
END;
$$;

REVOKE ALL ON FUNCTION private.broadcast_site_data_change() FROM PUBLIC, anon, authenticated;
COMMENT ON FUNCTION private.broadcast_site_data_change() IS
  'Broadcasts only table name, operation and public scope for cache invalidation; never sends row data.';

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_policies
    WHERE schemaname = 'realtime'
      AND tablename = 'messages'
      AND policyname = 'hs_site_data_refresh_read'
  ) THEN
    CREATE POLICY hs_site_data_refresh_read
      ON realtime.messages
      FOR SELECT
      TO anon, authenticated
      USING (realtime.topic() = 'site-data:public');
  END IF;
END;
$$;

-- Public content changes send only the table name and scope. Businesses use a
-- separate update trigger to avoid broadcasting view/call/WhatsApp counters.
DO $$
DECLARE
  v_table text;
  v_public_tables text[] := ARRAY[
    'categories',
    'areas',
    'plans',
    'offers',
    'reviews',
    'business_products',
    'ads',
    'announcements',
    'news_articles',
    'pages',
    'site_settings',
    'government_jobs',
    'government_schemes',
    'sdk_jobs',
    'local_authorities',
    'authority_profiles',
    'emergency_contacts',
    'owner_public_profiles',
    'owner_public_profile_businesses'
  ];
BEGIN
  FOREACH v_table IN ARRAY v_public_tables LOOP
    EXECUTE format('DROP TRIGGER IF EXISTS hs_site_data_change ON public.%I', v_table);
    EXECUTE format(
      'CREATE TRIGGER hs_site_data_change AFTER INSERT OR UPDATE OR DELETE ON public.%I FOR EACH ROW EXECUTE FUNCTION private.broadcast_site_data_change()',
      v_table
    );
  END LOOP;
END;
$$;

DROP TRIGGER IF EXISTS hs_site_data_change_insert_delete ON public.businesses;
CREATE TRIGGER hs_site_data_change_insert_delete
  AFTER INSERT OR DELETE ON public.businesses
  FOR EACH ROW
  EXECUTE FUNCTION private.broadcast_site_data_change();

DROP TRIGGER IF EXISTS hs_site_data_change_update ON public.businesses;
CREATE TRIGGER hs_site_data_change_update
  AFTER UPDATE ON public.businesses
  FOR EACH ROW
  WHEN (
    (to_jsonb(OLD) - ARRAY['view_count', 'call_count', 'whatsapp_count', 'search_count', 'updated_at', 'last_viewed_at'])
    IS DISTINCT FROM
    (to_jsonb(NEW) - ARRAY['view_count', 'call_count', 'whatsapp_count', 'search_count', 'updated_at', 'last_viewed_at'])
  )
  EXECUTE FUNCTION private.broadcast_site_data_change();

-- Private portal table subscriptions are enabled only for authenticated
-- Admin/Owner routes. Existing table RLS decides which rows each user sees.
-- submissions and owner_public_profiles are deliberately excluded: submissions
-- contain restricted private-note columns; owner_public_profiles contains
-- visibility-controlled private columns. Public invalidation for owner profiles
-- is sent through the minimal Broadcast trigger above.
DO $$
DECLARE
  v_table text;
  v_portal_tables text[] := ARRAY[
    'ads',
    'announcements',
    'areas',
    'authority_profiles',
    'business_field_reviews',
    'business_image_change_requests',
    'business_media_assets',
    'business_notes',
    'business_products',
    'businesses',
    'categories',
    'chatbot_knowledge_sync_runs',
    'daily_business_stats',
    'emergency_contacts',
    'government_jobs',
    'government_scheme_reports',
    'government_scheme_revisions',
    'government_schemes',
    'import_batches',
    'inquiries',
    'leads',
    'local_authorities',
    'news_articles',
    'notifications',
    'offers',
    'owner_password_change_requests',
    'owner_public_profile_businesses',
    'owner_registration_requests',
    'pages',
    'plans',
    'profiles',
    'reviews',
    'sdk_job_admin_notes',
    'sdk_job_status_history',
    'sdk_jobs',
    'site_settings',
    'staff_members'
  ];
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_publication WHERE pubname = 'supabase_realtime') THEN
    RAISE EXCEPTION 'Required supabase_realtime publication does not exist.';
  END IF;

  FOREACH v_table IN ARRAY v_portal_tables LOOP
    IF to_regclass(format('public.%I', v_table)) IS NULL THEN
      RAISE EXCEPTION 'Realtime table public.% does not exist.', v_table;
    END IF;

    IF NOT EXISTS (
      SELECT 1 FROM pg_publication_tables
      WHERE pubname = 'supabase_realtime'
        AND schemaname = 'public'
        AND tablename = v_table
    ) THEN
      EXECUTE format('ALTER PUBLICATION supabase_realtime ADD TABLE public.%I', v_table);
    END IF;
  END LOOP;
END;
$$;
