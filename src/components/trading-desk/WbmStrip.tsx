// Carsales "well below market" strip for the Trading Desk.
// Owner-only for now; may become a paid dealer feature. Portal sign-ins go through the operator-desk
// `wbm_list` and `caught_list` actions, which the server refuses (403) for yard owners. Renders nothing when there is no fresh data.
// Read-only: memo23_wbm finder catches first, then any fresh retail_listings rows. The website's "Great price" badge
// counts the same as the app's "Well below market".
import { useEffect, useState } from 'react';
import { ExternalLink } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import type { GatewayDeskData } from '@/pages/operator/deskData';
import { mergeWbmRows, wbmCatchRows, type LiveCatch, type WbmRow } from '@/components/trading-desk/finderMerge';

type Wbm = WbmRow;
const WBM_LIMIT = 12;
const quiet = <T,>(p: Promise<T[]>): Promise<T[]> => p.catch(() => [] as T[]);

async function loadRetailDirect(): Promise<Wbm[]> {
  const since = new Date(Date.now() - 48 * 3600_000).toISOString();
  const { data } = await supabase.from('retail_listings')
    .select('id, year, make, model, asking_price, price_difference, listing_url')
    .eq('source', 'carsales').or('price_badge.ilike.%below market%,price_badge.ilike.%great price%').is('delisted_at', null).gte('last_seen_at', since)
    .order('price_difference', { ascending: false, nullsFirst: false }).limit(WBM_LIMIT);
  return (data ?? []) as Wbm[];
}

async function loadCatchesDirect(): Promise<LiveCatch[]> {
  const { data, error } = await (supabase as any).from('finder_catches')
    .select('catch_id, found_at, source, finder, url, year, make, model, badge, km, ask, gap_dollars, gap_pct, closes_at, alert_line, status')
    .eq('finder', 'memo23_wbm').eq('status', 'live').order('found_at', { ascending: false }).limit(50);
  if (error) throw error;
  return (data ?? []) as LiveCatch[];
}

async function loadCatchesGateway(gw: GatewayDeskData): Promise<LiveCatch[]> {
  const r = await gw.call<{ rows: LiveCatch[] }>('caught_list', { page: 0, source: 'memo23', status: 'live' });
  return r.rows ?? [];
}

async function loadWbm(gw: GatewayDeskData | null): Promise<Wbm[]> {
  const [catches, retail] = await Promise.all([
    quiet(gw ? loadCatchesGateway(gw) : loadCatchesDirect()),
    quiet(gw ? gw.call<{ listings: Wbm[] }>('wbm_list').then((r) => r.listings ?? []) : loadRetailDirect()),
  ]);
  return mergeWbmRows(wbmCatchRows(catches), retail, WBM_LIMIT);
}

export function WbmStrip({ data }: { data: GatewayDeskData | null }) {
  const [rows, setRows] = useState<Wbm[]>([]);
  useEffect(() => {
    let live = true;
    loadWbm(data)
      .then((r) => { if (live) setRows(r); })
      .catch(() => { if (live) setRows([]); });
    return () => { live = false; };
  }, [data]);
  if (!rows.length) return null;
  return (
    <div className="flex items-center gap-3 overflow-x-auto border-b border-border px-2 py-1 text-xs" aria-label="Carsales well below market">
      <span className="shrink-0 font-semibold text-muted-foreground">Carsales WBM</span>
      {rows.map((r) => (
        <a key={r.id} href={r.listing_url ?? undefined} target="_blank" rel="noreferrer" className="flex shrink-0 items-center gap-1 text-foreground hover:text-primary">
          {r.year} {r.make} {r.model}
          {r.asking_price != null && <span className="font-mono">${Math.round(r.asking_price).toLocaleString('en-AU')}</span>}
          <ExternalLink className="h-3 w-3" />
        </a>
      ))}
    </div>
  );
}
