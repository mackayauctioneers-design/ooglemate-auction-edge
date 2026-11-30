// Expected VPS feed heartbeats (cron_heartbeat rows) and retired Lovable job names. Pure; node-tested.

export const VPS_FEEDS = [
  { name: 'vps-memo23-carsales', label: 'CarSales (memo23)', staleHours: 36 },
  { name: 'vps-memo23-autotrader', label: 'AutoTrader (memo23)', staleHours: 36 },
  { name: 'vps-memo23-gumtree', label: 'Gumtree (memo23)', staleHours: 36 },
  { name: 'vps-finder-pickles', label: 'Pickles finder', staleHours: 12 },
  { name: 'vps-finder-grays', label: 'Grays finder', staleHours: 12 },
  { name: 'vps-finder-slattery', label: 'Slattery finder', staleHours: 12 },
  { name: 'vps-finder-easyauto', label: 'EasyAuto finder', staleHours: 12 },
  { name: 'vps-finder-catches-push', label: 'Catch push', staleHours: 12 },
] as const;
export const VPS_FEED_NAMES = VPS_FEEDS.map((f) => f.name);

export type HeartbeatRow = {
  cron_name: string; last_seen_at: string | null; last_ok: boolean | null; note: string | null;
  rows_inserted: number | null; unique_urls: number | null; states_failed: number | null;
};
export type FeedState = 'waiting' | 'failed' | 'empty' | 'stale' | 'ok';
export type FeedEntry = {
  name: string; label: string; state: FeedState; lastSeenAt: string | null;
  records: number | null; failures: number | null; note: string | null;
};

export function feedStates(rows: HeartbeatRow[], now: number): FeedEntry[] {
  const byName = new Map(rows.map((r) => [r.cron_name, r]));
  return VPS_FEEDS.map((f) => {
    const r = byName.get(f.name);
    if (!r) return { name: f.name, label: f.label, state: 'waiting', lastSeenAt: null, records: null, failures: null, note: null };
    const seen = r.last_seen_at && Number.isFinite(Date.parse(r.last_seen_at)) ? Date.parse(r.last_seen_at) : null;
    let state: FeedState;
    if (r.last_ok === false) state = 'failed';
    else if ((r.note ?? '').trim().startsWith('status=empty') || (r.rows_inserted === 0 && r.unique_urls === 0)) state = 'empty';
    else if (seen == null || now - seen > f.staleHours * 3_600_000) state = 'stale';
    else state = 'ok';
    return { name: f.name, label: f.label, state, lastSeenAt: seen == null ? null : r.last_seen_at, records: r.rows_inserted, failures: r.states_failed, note: r.note };
  });
}

/** ingestion_source_health keys that are old Lovable jobs, not live feeds. auto-auctions-ingest stays live. */
export const RETIRED_SOURCE_KEYS = new Set([
  'autotrader-api-cron', 'caroogle-autotrader-ingest', 'caroogle-gumtree-ingest', 'caroogle-pickles-ingest',
  'caroogle-toyota-ingest', 'easyauto-ingest', 'hunt-scan-cron', 'manheim-html-ingest', 'auction-detail-enricher',
  'f3_crawl', 'slattery', 'uaa_nsw', 'vma-search-harvest',
]);
export const isRetiredSource = (s: { source_key: string; enabled: boolean }) => !s.enabled || RETIRED_SOURCE_KEYS.has(s.source_key);

/** cron_heartbeat names on the Audit tab that are old Lovable jobs. */
export const RETIRED_CRON_NAMES = new Set([
  'apify-carsales-ingest', 'autotrader-api-cron', 'autotrader-fetch', 'autotrader-stale-sweep', 'caroogle-autotrader-ingest',
  'caroogle-gumtree-ingest', 'caroogle-pickles-ingest', 'caroogle-toyota-ingest', 'caroogle-shadow-cron', 'caroogle-shadow-promotion',
  'carsales_micro_cron_high', 'carsales_micro_cron_low', 'carsales_micro_cron_medium', 'carsales-micro-cron', 'carsales-cleanup',
  'carsales-cost-guard', 'easyauto-ingest', 'easyauto-scrape', 'f3-crawl', 'fb-marketplace-scan-cron', 'gumtree-scan-cron',
  'hunt-scan-cron', 'manheim-html-ingest', 'ops-guardian', 'pickles-ingest-cron', 'pickles-replication-cron', 'pre-josh-filter',
  'run-mandates', 'snapshot-market-velocity', 'crosssafe-worker',
]);
export const isVpsCron = (name: string) => name.startsWith('vps-');
export const isRetiredCron = (name: string) => RETIRED_CRON_NAMES.has(name);

export const sydneyTime = (iso: string) =>
  new Intl.DateTimeFormat('en-AU', { timeZone: 'Australia/Sydney', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' }).format(new Date(iso));
