-- offline-test: skip (needs pg_cron, pg_net and Vault, which the PGlite harness doesn't have)
--
-- Runs the reveal-countdown Edge Function every minute: it starts the Lock
-- Screen countdown on members' iPhones 30 minutes before a trip unlocks.
-- Reuses the purge job's Vault secrets (URL derived from `purge_url`, shared
-- secret `purge_secret`), so no new database secrets are needed.

select cron.unschedule('relive-reveal-countdown')
where exists (select 1 from cron.job where jobname = 'relive-reveal-countdown');

select cron.schedule(
  'relive-reveal-countdown',
  '* * * * *',
  $$
  select net.http_post(
    url := replace((select decrypted_secret from vault.decrypted_secrets where name = 'purge_url'), '/purge-media', '/reveal-countdown'),
    headers := jsonb_build_object(
      'content-type', 'application/json',
      'x-purge-secret', (select decrypted_secret from vault.decrypted_secrets where name = 'purge_secret')
    ),
    body := '{}'::jsonb,
    timeout_milliseconds := 30000
  );
  $$
);
