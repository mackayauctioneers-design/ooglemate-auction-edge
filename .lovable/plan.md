# Lock down public.cron_heartbeat

## Audit findings

Live state (checked): RLS is off. anon, authenticated and service_role all have SELECT/INSERT/UPDATE/DELETE. The ingestion_source_health view is security_invoker=true.

(a) Edge function writers: 42 files under supabase/functions mention cron_heartbeat. Every one creates its client with SUPABASE_SERVICE_ROLE_KEY. None uses the anon/publishable key or forwards the caller's Authorization header. No edge function writes to it as anon.
- Flag: the vps-* rows (vps-memo23-*, vps-finder-*, vps-finder-catches-push) are not written by any function in this repo, and sales-ingest does not touch the table. The VPS writes them directly. If the VPS uses the anon/publishable key, its heartbeats will start failing after this change. Confirm the VPS uses the service-role key (or route its writes through an authenticated function) before applying.

(b) Front end (all reads, no writes):
- src/components/operator/VpsFeedHeartbeats.tsx, used on /operator/ingestion-health and /operator/pipeline (OperatorGuard)
- src/pages/operator/IngestionAuditPage.tsx, used on /operator/ingestion-audit and /operator/pipeline (OperatorGuard)
- src/pages/operator/CrossSafeMonitorPage.tsx, used on /operator/crosssafe and /operator/pipeline (OperatorGuard)
- src/components/operator/IngestionSourceHealthGrid.tsx reads the ingestion_source_health view, inside IngestionHealthContent (OperatorGuard)
- src/hooks/useDealerDashboard.ts is only used by DealerHomePage, which no route mounts (/dealer-home renders TradingDeskPage). It is not reachable.
- ArchitectureOverviewPage mentions the name in text only.
No public page reads either one, so revoking anon is safe.

(c) Database: no public SQL function, no trigger on the table and no pg_cron job command references cron_heartbeat. The only dependent object is the ingestion_source_health view. Because the view is security_invoker, signed-in operators keep reading it through the new SELECT policy.

## Migration (the only change)

```sql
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
```

## Verification after applying
- Check the privileges again: anon has no privileges, authenticated has SELECT only, service_role has all, and RLS is on.
- Confirm that new vps-* and Lovable job heartbeats keep arriving (last_seen_at advances).
- Open the operator Health tab and check that VPS feeds and source health still load.
