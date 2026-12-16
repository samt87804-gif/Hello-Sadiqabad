-- Run the private 180-day evidence cleanup once daily at 02:00 UTC.
begin;
select cron.schedule(
  'hello-sadiqabad-store-payment-evidence-retention',
  '0 2 * * *',
  $job$
    select net.http_post(
      url := (select decrypted_secret from vault.decrypted_secrets where name='hello_sadiqabad_supabase_project_url')
        || '/functions/v1/cleanup-expired-store-payment-evidence',
      headers := jsonb_build_object(
        'Content-Type','application/json',
        'apikey',(select decrypted_secret from vault.decrypted_secrets where name='hello_sadiqabad_publishable_key'),
        'x-cleanup-token',(select decrypted_secret from vault.decrypted_secrets where name='hello_sadiqabad_store_evidence_cleanup_token')
      ),
      body := jsonb_build_object('batch_size',25),
      timeout_milliseconds := 15000
    );
  $job$
);
commit;
