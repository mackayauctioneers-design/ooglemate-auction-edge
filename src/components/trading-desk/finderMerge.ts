// Live finder catches merged into the Trading Desk as read-only rows (pure; node-tested).
// No scoring here: tier is a neutral label and every margin/anchor/dealer field stays null.

export const CATCH_PAGE = 50;
export const CATCH_MAX_PAGES = 20;
export const CATCH_WINDOW_MS = 7 * 24 * 60 * 60 * 1000;

export type LiveCatch = {
  catch_id: string; found_at: string; source: string; url: string | null;
  year: number | null; make: string | null; model: string | null; badge: string | null;
  km: number | null; ask: number | null; gap_dollars: number | null; gap_pct: number | null;
  closes_at: string | null; status?: string | null;
};

/** trim → lowercase host → drop query/hash → strip trailing slash. Null when not a usable URL. */
export function normaliseAdUrl(url: string | null | undefined): string | null {
  const raw = (url ?? '').trim();
  if (!raw) return null;
  try {
    const u = new URL(raw);
    if (!u.host) return null;
    return `${u.host.toLowerCase()}${u.pathname.replace(/\/+$/, '')}`;
  } catch { return null; }
}

const within = (iso: string | null | undefined, cutoff: number) => !!iso && Number.isFinite(Date.parse(iso)) && Date.parse(iso) >= cutoff;

/** Pages caught_list (status live) until a short page, a page ending older than 7 days, or the page cap. */
export async function pageLiveCatches(
  fetchPage: (page: number) => Promise<{ rows: LiveCatch[] }>,
  now: number,
): Promise<LiveCatch[]> {
  const cutoff = now - CATCH_WINDOW_MS;
  const out: LiveCatch[] = [];
  for (let page = 0; page < CATCH_MAX_PAGES; page++) {
    const rows = (await fetchPage(page))?.rows ?? [];
    out.push(...rows.filter((r) => within(r.found_at, cutoff)));
    if (rows.length < CATCH_PAGE) break;
    if (!within(rows[rows.length - 1]?.found_at, cutoff)) break;
  }
  return out;
}

export function catchToDeskRow(c: LiveCatch) {
  return {
    id: `catch:${c.catch_id}`, origin: 'finder' as const, listing_id: null,
    listing_source: c.source, source_url: c.url,
    year: c.year, make: c.make, model: c.model, variant: c.badge, km: c.km,
    asking_price: c.ask, created_at: c.found_at, updated_at: c.found_at,
    auction_datetime: c.closes_at, floor_gap: c.gap_dollars, floor_gap_pct: c.gap_pct,
    status: 'new', tier: 'CAUGHT', is_starred: false,
    best_account_id: null, best_account_name: null, best_expected_margin: null, best_under_buy: null,
    alt_matches: [], assigned_to_name: null, days_listed: null, freshness: null,
    anchor_sale_id: null, anchor_sale_buy_price: null, anchor_sale_sell_price: null, anchor_sale_profit: null,
    anchor_sale_sold_at: null, anchor_sale_km: null, anchor_sale_trim_class: null,
    auction_status: null, auction_target_price: null, auction_house: null, reminder_at: null,
    retail_median: null, retail_median_confidence: null, retail_median_sample: null, retail_vs_ask_pct: null,
    strategic_fit_score: null, strategic_fit_reason: null, match_lane: null, recommended_dealer_reason: null,
  };
}

/** Drops catches already on the desk (same normalised URL) and repeat catches; newest kept. */
export function mergeCatches<T extends { source_url: string | null }>(desk: T[], catches: LiveCatch[]) {
  const seen = new Set(desk.map((o) => normaliseAdUrl(o.source_url)).filter(Boolean) as string[]);
  const sorted = [...catches].sort((a, b) => Date.parse(b.found_at) - Date.parse(a.found_at));
  const rows: ReturnType<typeof catchToDeskRow>[] = [];
  for (const c of sorted) {
    const key = normaliseAdUrl(c.url);
    if (key) { if (seen.has(key)) continue; seen.add(key); }
    rows.push(catchToDeskRow(c));
  }
  return rows;
}

export const isFinderRow = (o: { origin?: string } | null | undefined) => o?.origin === 'finder';
