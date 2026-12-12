// Live finder catches merged into the Trading Desk as read-only rows (pure; node-tested).
// No scoring here: tier is a neutral label and every margin/anchor/dealer field stays null.
// catch_account_id (yard tag) and catch_tier (from the call rule) only drive the desk's yard and tier filters.

export const CATCH_PAGE = 50;
export const CATCH_MAX_PAGES = 20;
export const CATCH_WINDOW_MS = 7 * 24 * 60 * 60 * 1000;

export type LiveCatch = {
  catch_id: string; found_at: string; source: string; url: string | null;
  year: number | null; make: string | null; model: string | null; badge: string | null;
  km: number | null; ask: number | null; gap_dollars: number | null; gap_pct: number | null;
  closes_at: string | null; status?: string | null;
  updated_at?: string | null; received_at?: string | null; finder?: string | null; finders?: unknown;
  state?: string | null; seller_type?: 'dealer' | 'private' | 'auction' | string | null;
  floor?: number | null; floor_basis?: string | null; engine_confidence?: 'high' | 'medium' | 'low' | string | null;
  comp_count?: number | null; check_this?: boolean | null; alert_line?: string | null;
  alerted_to?: string | null; alerted_at?: string | null; corrected?: unknown;
  /** Set by the operator-desk yard_catches action (server-side yard match); wins over the local match. */
  yard_account_id?: string | null;
};

export const AUCTION_SOURCES = ['pickles', 'grays', 'slattery', 'manheim', 'auto_auctions', 'f3', 'vma'];
export type CatchCall = { decision: 'BUY' | 'WATCH' | 'PASS' | null; flag: 'no_floor' | 'bid_not_price' | null; reason: string };

export const isAuctionCatch = (c: Pick<LiveCatch, 'seller_type' | 'source'>) =>
  c.seller_type === 'auction' || AUCTION_SOURCES.includes((c.source ?? '').toLowerCase());

/** Owner-approved call rule for a catch. Auction asks are current bids, so they can never be BUY. */
export function catchCall(c: LiveCatch): CatchCall {
  const floor = typeof c.floor === 'number' ? c.floor : null;
  const ask = typeof c.ask === 'number' && Number.isFinite(c.ask) ? c.ask : null;
  if (floor == null || floor <= 0 || c.floor_basis === 'no_floor') return { decision: null, flag: 'no_floor', reason: "No floor - can't judge" };
  if (ask == null) return { decision: null, flag: isAuctionCatch(c) ? 'bid_not_price' : null, reason: 'No price' };
  const threshold = floor > 80000 ? Math.max(0.08 * floor, 5000) : Math.max(0.08 * floor, 3000);
  const gap = floor - ask;
  const cheap = ask >= 10000 && gap >= threshold;
  if (isAuctionCatch(c)) return { decision: cheap ? 'WATCH' : 'PASS', flag: 'bid_not_price', reason: cheap ? 'Current bid, not a price - watch it' : 'Current bid, not a price - gap under the cheap rule' };
  if (ask < 10000) return { decision: 'PASS', flag: null, reason: 'Under $10k' };
  if (gap <= 0) return { decision: 'PASS', flag: null, reason: 'At or over floor' };
  if (!cheap) return { decision: 'PASS', flag: null, reason: 'Gap under the cheap rule' };
  const thin = !(typeof c.comp_count === 'number' && c.comp_count >= 5);
  const low = !(c.engine_confidence === 'high' || c.engine_confidence === 'medium');
  if (!thin && !low && c.check_this !== true) return { decision: 'BUY', flag: null, reason: 'Passes the cheap rule with solid evidence' };
  return { decision: 'WATCH', flag: null, reason: thin ? 'Thin comps' : low ? 'Low confidence' : 'Flagged check this' };
}

/** Yard accounts the desk knows about (same shape as the desk's account list). */
export type YardAccount = { id: string; display_name: string };

// Same rule as supabase/functions/_shared/catchYard.ts (the server copy used for yard logins); keep them identical.
// Yard tags seen in alerted_to ("Macka/Vassy", "Macka (Carby)") that don't spell the yard's display name.
const YARD_TAG_ALIASES: Record<string, string> = { macka: 'mackay traders', vassy: 'mackay traders' };

/** The yard a catch is tagged to (from alerted_to), or null when untagged or the tag matches no known yard. */
export function catchYardAccountId(c: Pick<LiveCatch, 'alerted_to'>, accounts: YardAccount[]): string | null {
  const tag = (c.alerted_to ?? '').trim().toLowerCase();
  if (!tag) return null;
  const byName = (name: string) => accounts.find((a) => (a.display_name ?? '').trim().toLowerCase() === name)?.id ?? null;
  for (const [alias, name] of Object.entries(YARD_TAG_ALIASES)) {
    if (tag.includes(alias)) { const id = byName(name); if (id) return id; }
  }
  return accounts.find((a) => { const n = (a.display_name ?? '').trim().toLowerCase(); return n.length > 0 && tag.includes(n); })?.id ?? null;
}

/** Desk tier a catch can be filed under, from the owner-approved call. Null when no tier can be worked out. */
export function catchDeskTier(c: LiveCatch): 'BUY' | 'WATCH' | 'AUCTION_WATCH' | null {
  const d = catchCall(c).decision;
  if (d === 'BUY') return 'BUY';
  if (d === 'WATCH') return isAuctionCatch(c) ? 'AUCTION_WATCH' : 'WATCH';
  return null;
}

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

export function catchToDeskRow(c: LiveCatch, accounts: YardAccount[] = []) {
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
    catch_floor: c.floor ?? null, catch_floor_basis: c.floor_basis ?? null, catch_comp_count: c.comp_count ?? null,
    catch_confidence: c.engine_confidence ?? null, catch_check_this: c.check_this ?? null, catch_state: c.state ?? null,
    catch_seller_type: c.seller_type ?? null, catch_alert_line: c.alert_line ?? null, catch_alerted_to: c.alerted_to ?? null,
    catch_alerted_at: c.alerted_at ?? null, catch_finder: c.finder ?? null, catch_received_at: c.received_at ?? null,
    catch_is_auction: isAuctionCatch(c), catch_call: catchCall(c),
    catch_account_id: c.yard_account_id ?? catchYardAccountId(c, accounts), catch_tier: catchDeskTier(c),
  };
}

/** Drops catches already on the desk (same normalised URL) and repeat catches; newest kept. */
export function mergeCatches<T extends { source_url: string | null }>(desk: T[], catches: LiveCatch[], accounts: YardAccount[] = []) {
  const seen = new Set(desk.map((o) => normaliseAdUrl(o.source_url)).filter(Boolean) as string[]);
  const sorted = [...catches].sort((a, b) => Date.parse(b.found_at) - Date.parse(a.found_at));
  const rows: ReturnType<typeof catchToDeskRow>[] = [];
  for (const c of sorted) {
    const key = normaliseAdUrl(c.url);
    if (key) { if (seen.has(key)) continue; seen.add(key); }
    rows.push(catchToDeskRow(c, accounts));
  }
  return rows;
}

export const isFinderRow = (o: { origin?: string } | null | undefined) => o?.origin === 'finder';

/**
 * Yard filter for a merged catch row. Tagged catches show only under their own yard.
 * Untagged catches show under every yard, but only in the owner view (showUntagged).
 */
export function catchInYard(o: { catch_account_id?: string | null }, yard: string, showUntagged: boolean): boolean {
  if (yard === 'all') return true;
  if (o.catch_account_id) return o.catch_account_id === yard;
  return showUntagged;
}

/** Tier filter for a merged catch row: only catches whose tier could be worked out appear under a specific tier. */
export function catchInTier(o: { catch_tier?: string | null }, tier: string): boolean {
  return tier === 'all' || (!!o.catch_tier && o.catch_tier === tier);
}

// ─── WBM strip (pure) ─────────────────────────────────────────────────────────
export type WbmRow = { id: string; year: number | null; make: string | null; model: string | null; asking_price: number | null; price_difference: number | null; listing_url: string | null };

// The website's "Great price" badge counts the same as the app's "Well below market".
const WBM_BADGE = /below market|great price/i;
export const isWbmBadge = (badge: string | null | undefined) => !!badge && WBM_BADGE.test(badge);

/** Badge quoted in a memo23 alert line ("Carsales tags this 'Well below market price' ..."), or null. */
export function catchBadge(alertLine: string | null | undefined): string | null {
  const m = /tags this '([^']+)'/i.exec(alertLine ?? '');
  return m ? m[1] : null;
}

/** memo23_wbm catches for the strip: kept when no badge is quoted, or the badge is WBM / Great price. */
export function wbmCatchRows(catches: LiveCatch[]): WbmRow[] {
  return [...catches]
    .filter((c) => c.finder === 'memo23_wbm' && (c.status == null || c.status === 'live'))
    .filter((c) => { const b = catchBadge(c.alert_line); return b == null || isWbmBadge(b); })
    .sort((a, b) => Date.parse(b.found_at) - Date.parse(a.found_at))
    .map((c) => ({ id: `catch:${c.catch_id}`, year: c.year, make: c.make, model: c.model, asking_price: c.ask, price_difference: c.gap_dollars, listing_url: c.url }));
}

/** Catches first, then retail_listings rows, dropping repeats by normalised URL; capped. */
export function mergeWbmRows(first: WbmRow[], second: WbmRow[], limit = 12): WbmRow[] {
  const seen = new Set<string>();
  const out: WbmRow[] = [];
  for (const r of [...first, ...second]) {
    const key = normaliseAdUrl(r.listing_url) ?? r.id;
    if (seen.has(key)) continue;
    seen.add(key); out.push(r);
    if (out.length >= limit) break;
  }
  return out;
}
