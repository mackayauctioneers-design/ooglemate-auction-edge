ALTER TABLE public.cron_heartbeat ENABLE ROW LEVEL SECURITY;

REVOKE INSERT, UPDATE, DELETE, TRUNCATE ON public.cron_heartbeat FROM anon, authenticated;
REVOKE SELECT ON public.cron_heartbeat FROM anon;

GRANT SELECT ON public.cron_heartbeat TO authenticated;
GRANT ALL ON public.cron_heartbeat TO service_role;

DROP POLICY IF EXISTS "Authenticated can read cron heartbeat" ON public.cron_heartbeat;
CREATE POLICY "Authenticated can read cron heartbeat"
  ON public.cron_heartbeat
  FOR SELECT
  TO authenticated
  USING (true);