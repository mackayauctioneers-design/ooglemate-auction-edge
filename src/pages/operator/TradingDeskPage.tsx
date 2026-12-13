import { directDeskData, isGateway, loadLiveCatches, loadYardCatches, type DeskData } from './deskData';
import { blankStaleAnchor, expiryReason, formatAuctionEnd } from '../../../supabase/functions/_shared/deskFreshness';
import { WbmStrip } from '@/components/trading-desk/WbmStrip';
import { CaughtTab } from '@/components/trading-desk/CaughtTab';
import { useEffect, useState, useCallback, useMemo } from 'react';
import { OperatorLayout } from '@/components/layout/OperatorLayout';
import { DealerLayout } from '@/components/layout/DealerLayout';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Input } from '@/components/ui/input';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from '@/components/ui/command';
import { ExternalLink, RefreshCw, ChevronDown, ChevronUp, Loader2, Anchor, Check, ArrowRight, Users, CalendarDays, Clock, Star, Bell, BellOff, Trash2, Send, TrendingUp, TrendingDown, Minus, Radio } from 'lucide-react';
import { MarketTicker, DeskCharts, DeskValuation } from '@/components/trading-desk/DeskOverview';
import { counterTrend, decisionTier, latestScanTime, returnedFloorGap, sourceName, sydneyFoundTime } from '@/components/trading-desk/deskPresentation';
import { CaroogleAIFindsDrawer } from '@/components/trading-desk/CaroogleAIFindsDrawer';
import { HuntForThisDialog } from '@/components/trading-desk/HuntForThisDialog';
import { catchInTier, catchInYard, isFinderRow, mergeCatches, type CatchCall, type LiveCatch } from '@/components/trading-desk/finderMerge';
import { DealerSoulDealsStrip } from '@/components/dealersoul/DealerSoulLive';

import { toast } from 'sonner';
import { format, formatDistanceToNow, isPast, isToday, isTomorrow, differenceInHours } from 'date-fns';

interface OperatorOpportunity {
  id: string;
  listing_id: string;
  listing_source: string | null;
  source_url: string | null;
  make: string | null;
  model: string | null;
  variant: string | null;
  year: number | null;
  km: number | null;
  asking_price: number | null;
  best_account_id: string | null;
  best_account_name: string | null;
  best_expected_margin: number | null;
  best_under_buy: number | null;
  alt_matches: any[];
  tier: string;
  status: string;
  assigned_to_name: string | null;
  days_listed: number | null;
  freshness: string | null;
  created_at: string;
  updated_at: string;
  anchor_sale_id: string | null;
  anchor_sale_buy_price: number | null;
  anchor_sale_sell_price: number | null;
  anchor_sale_profit: number | null;
  anchor_sale_sold_at: string | null;
  anchor_sale_km: number | null;
  anchor_sale_trim_class: string | null;
  auction_datetime: string | null;
  auction_status: string | null;
  auction_target_price: number | null;
  auction_house: string | null;
  is_starred: boolean;
  reminder_at: string | null;
  retail_median: number | null;
  retail_median_confidence: string | null;
  retail_median_sample: number | null;
  retail_vs_ask_pct: number | null;
  strategic_fit_score: number | null;
  strategic_fit_reason: string | null;
  match_lane: string | null;
  recommended_dealer_reason: string | null;
  floor_gap?: number | null;
  floor_gap_pct?: number | null;
  last_scan_at?: string | null;
  origin?: 'finder';
  catch_floor?: number | null; catch_floor_basis?: string | null; catch_comp_count?: number | null;
  catch_confidence?: string | null; catch_check_this?: boolean | null; catch_state?: string | null;
  catch_seller_type?: string | null; catch_alert_line?: string | null; catch_alerted_to?: string | null;
  catch_alerted_at?: string | null; catch_finder?: string | null; catch_received_at?: string | null;
  catch_is_auction?: boolean; catch_call?: CatchCall;
  catch_account_id?: string | null; catch_tier?: string | null;
}

const sydClock = (iso: string | null | undefined) => {
  if (!iso || !Number.isFinite(Date.parse(iso))) return null;
  return new Intl.DateTimeFormat('en-AU', { timeZone: 'Australia/Sydney', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' }).format(new Date(iso));
};
const callBadgeClass = (d: string) => d === 'BUY' ? 'border-desk-positive/30 bg-desk-positive/10 text-desk-positive' : d === 'WATCH' ? 'border-desk-caution/30 bg-desk-caution/10 text-desk-caution' : 'border-border bg-muted text-muted-foreground';

const laneColors: Record<string, string> = {
  sales_truth: 'bg-blue-500/15 text-blue-700 border border-blue-500/30',
  strategic_fit: 'bg-purple-500/15 text-purple-700 border border-purple-500/30',
  both: 'bg-emerald-500/15 text-emerald-700 border border-emerald-500/30',
};
const laneLabels: Record<string, string> = {
  sales_truth: 'SALES TRUTH',
  strategic_fit: 'STRATEGIC FIT',
  both: 'BOTH',
};


type SortField = 'best_expected_margin' | 'best_under_buy' | 'asking_price' | 'year' | 'created_at' | 'tier' | 'auction_datetime';

const ACTIONABLE_STATUSES = ['new', 'assigned', 'reviewed'];

const tierOrder: Record<string, number> = { CODE_RED: 0, HIGH: 1, BUY: 2, RETAIL_BUY: 3, RETAIL_TARGET: 4, AUCTION_WATCH: 5, WATCH: 6 };
const tierColors: Record<string, string> = {
  CODE_RED: 'bg-desk-urgent text-primary-foreground',
  HIGH: 'bg-primary text-primary-foreground',
  BUY: 'bg-accent text-accent-foreground',
  RETAIL_BUY: 'bg-desk-positive/10 text-desk-positive border border-desk-positive/30',
  RETAIL_TARGET: 'bg-desk-caution/10 text-desk-caution border border-desk-caution/30',
  AUCTION_WATCH: 'bg-desk-information/10 text-desk-information border border-desk-information/30',
  WATCH: 'bg-muted text-muted-foreground',
};

const auctionStatusColors: Record<string, string> = {
  upcoming: 'bg-violet-500/15 text-violet-700 border-violet-500/30',
  watch: 'bg-blue-500/15 text-blue-700 border-blue-500/30',
  bid_target: 'bg-emerald-500/15 text-emerald-700 border-emerald-500/30',
  live_buy: 'bg-destructive/15 text-destructive border-destructive/30',
};

const fmt = (n: number | null) => n != null ? `$${n.toLocaleString()}` : '-';
const fmtKm = (n: number | null) => n != null ? `${(n / 1000).toFixed(0)}k` : '-';

// ─── Auction Calendar Badge ──────────────────────────────────────────────────
function AuctionCalendarBadge({ datetime, status, house, targetPrice }: {
  datetime: string | null;
  status: string | null;
  house: string | null;
  targetPrice: number | null;
}) {
  if (!datetime && (!status || status === 'none')) return null;

  const dt = datetime ? new Date(datetime) : null;
  const past = dt ? isPast(dt) : false;
  const today = dt ? isToday(dt) : false;
  const tomorrow = dt ? isTomorrow(dt) : false;
  const hoursUntil = dt ? differenceInHours(dt, new Date()) : null;
  const isUrgent = hoursUntil != null && hoursUntil >= 0 && hoursUntil <= 24;
  const isLive = hoursUntil != null && hoursUntil >= -2 && hoursUntil <= 2;


  const urgencyClass = isLive
    ? 'border-destructive bg-destructive/10 ring-2 ring-destructive/20'
    : isUrgent
      ? 'border-amber-500 bg-amber-500/10 ring-1 ring-amber-500/20'
      : today
        ? 'border-primary bg-primary/5'
        : tomorrow
          ? 'border-blue-400 bg-blue-400/5'
          : 'border-border bg-muted/30';

  return (
    <div className="flex items-start gap-2">
      {/* Details: auction END, Sydney time */}
      <div className="space-y-0.5">
        {dt && (
          <div className={`flex items-center gap-1 rounded border px-1 ${urgencyClass}`}>
            <Clock className="h-3 w-3 text-muted-foreground" />
            <span className="text-xs font-medium text-foreground whitespace-nowrap">{formatAuctionEnd(datetime)}</span>
          </div>
        )}
        {dt && !past && (
          <span className={`text-[10px] ${isUrgent ? 'text-amber-600 font-semibold' : 'text-muted-foreground'}`}>
            {isLive ? '🔴 LIVE NOW' : formatDistanceToNow(dt, { addSuffix: true })}
          </span>
        )}
        {past && dt && <span className="text-[10px] text-muted-foreground">Ended</span>}
        {house && <p className="text-[10px] text-muted-foreground">{house}</p>}
        {targetPrice != null && (
          <p className="text-[10px] font-mono text-emerald-600">Target: ${targetPrice.toLocaleString()}</p>
        )}
        {status && status !== 'none' && (
          <Badge variant="outline" className={`text-[9px] px-1 py-0 ${auctionStatusColors[status] || ''}`}>
            {status.replace('_', ' ').toUpperCase()}
          </Badge>
        )}
      </div>
    </div>
  );
}

// ─── Override Dealer Popover ──────────────────────────────────────────────────

function OverrideDealerPopover({
  accounts,
  onSelect,
}: {
  accounts: { id: string; display_name: string }[];
  onSelect: (accountId: string) => void;
}) {
  const [open, setOpen] = useState(false);
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button variant="outline" size="sm" className="text-xs h-7 px-2 gap-1">
          <Users className="h-3 w-3" />
          Override
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-56 p-0" align="end">
        <Command>
          <CommandInput placeholder="Search dealer..." />
          <CommandList>
            <CommandEmpty>No dealer found.</CommandEmpty>
            <CommandGroup>
              {accounts.map(a => (
                <CommandItem
                  key={a.id}
                  value={a.display_name}
                  onSelect={() => { onSelect(a.id); setOpen(false); }}
                >
                  {a.display_name}
                </CommandItem>
              ))}
            </CommandGroup>
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
}

// ─── Main Page ────────────────────────────────────────────────────────────────

interface TradingDeskPageProps {
  mode?: 'operator' | 'dealer';
  lockedAccountId?: string | null;
  /** Data source; defaults to the direct calls used by /auth operators. */
  data?: DeskData;
}

export default function TradingDeskPage({ mode = 'operator', lockedAccountId = null, data: deskData = directDeskData }: TradingDeskPageProps = {}) {
  const viaGateway = deskData.gateway;
  const gw = isGateway(deskData) ? deskData : null;
  // Cross-yard tools: old /auth operators, or the owner record via the gateway. Yard owners never see them (the server refuses anyway).
  const [gatewayOwner, setGatewayOwner] = useState(false);
  const allYards = !viaGateway || gatewayOwner;
  const isDealerMode = mode === 'dealer';
  const [view, setView] = useState<'desk' | 'caught'>('desk');
  const Layout = isDealerMode ? DealerLayout : OperatorLayout;

  const [opportunities, setOpportunities] = useState<OperatorOpportunity[]>([]);
  const [loading, setLoading] = useState(true);
  const [catches, setCatches] = useState<LiveCatch[]>([]);
  const [scoring, setScoring] = useState(false);
  const [accounts, setAccounts] = useState<{ id: string; display_name: string }[]>([]);
  const [expandedRows, setExpandedRows] = useState<Set<string>>(new Set());
  const [altExpandedRows, setAltExpandedRows] = useState<Set<string>>(new Set());
  const [nowTick, setNowTick] = useState<number>(Date.now());

  // Tick every 30s so "last updated" + "next scan" labels stay fresh.
  useEffect(() => {
    const t = setInterval(() => setNowTick(Date.now()), 30_000);
    return () => clearInterval(t);
  }, []);

  // Scoring cron runs every 30 minutes — compute next boundary.
  const nextScanAt = (() => {
    const d = new Date(nowTick);
    const mins = d.getMinutes();
    const add = mins < 30 ? 30 - mins : 60 - mins;
    d.setMinutes(mins + add, 0, 0);
    return d;
  })();


  // Persist dealer/account selection across scoring runs and reloads.
  // In dealer mode, lock to the signed-in dealership's account.
  const [filterAccount, setFilterAccount] = useState<string>(() => {
    if (isDealerMode && lockedAccountId) return lockedAccountId;
    try { return localStorage.getItem('td.filterAccount') ?? 'all'; } catch { return 'all'; }
  });
  const [filterTier, setFilterTier] = useState<string>('all');
  const [filterSource, setFilterSource] = useState<string>('all');

  const [filterStatus, setFilterStatus] = useState<string>('active');
  const [filterDealerSearch, setFilterDealerSearch] = useState<string>('');
  const [filterKmMax, setFilterKmMax] = useState<string>('120000');
  const [filterFresh, setFilterFresh] = useState<'all' | '24h' | '7d'>('all');

  const [sortField, setSortField] = useState<SortField>('created_at');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc');


  useEffect(() => {
    if (isDealerMode) return; // never persist in dealer mode
    try { localStorage.setItem('td.filterAccount', filterAccount); } catch { /* ignore */ }
  }, [filterAccount, isDealerMode]);

  // Keep dealer-mode filter pinned to the locked account.
  useEffect(() => {
    if (isDealerMode && lockedAccountId && filterAccount !== lockedAccountId) {
      setFilterAccount(lockedAccountId);
    }
  }, [isDealerMode, lockedAccountId, filterAccount]);


  // Only the secondary filters get reset — never the dealer/account selection.
  const resetFilters = useCallback(() => {
    setFilterTier('all');
    setFilterSource('all');
    setFilterStatus('active');
    setFilterDealerSearch('');
    setFilterKmMax('120000');
    setFilterFresh('all');
  }, []);

  useEffect(() => { document.title = isDealerMode ? 'Trading Desk | Carbitrage' : 'Trading Desk | Operator'; }, [isDealerMode]);

  const fetchData = useCallback(async () => {
    setLoading(true);
    try {
      const listed = await deskData.list(filterAccount);
      const { opportunities: merged, accounts: accts } = listed;
      if (viaGateway) setGatewayOwner(Boolean((listed as { owner?: boolean }).owner));
      // Same rules as the server: no prices from anchors older than 120 days; ended auctions never show (starred kept).
      const now = new Date();
      setOpportunities((merged as any[])
        .filter((o) => o.is_starred === true || !expiryReason(o, undefined, now))
        .map((o) => blankStaleAnchor(o, now)) as OperatorOpportunity[]);
      setAccounts(accts);
      // Live finder catches: the owner gets every live catch; a gateway yard login is scoped by yard_catches.
      // Dealer logins read directly, with the database policy limiting catches to their own yard. Failures stay silent.
      const owner = viaGateway ? Boolean((listed as { owner?: boolean }).owner) : true;
      if (!isDealerMode && owner) void loadLiveCatches(gw).then(setCatches);
      else if (!isDealerMode && gw) void loadYardCatches(gw).then(setCatches);
      else if (isDealerMode && !gw && lockedAccountId) void loadLiveCatches(null).then(setCatches);
      else setCatches([]);
    } catch (err) {
      console.error('Failed to load trading desk:', err);
      toast.error('Failed to load opportunities');
    } finally {
      setLoading(false);
    }
  }, [filterAccount, deskData, isDealerMode]);

  useEffect(() => { fetchData(); }, [fetchData]);

  const newestData = useMemo(() => {
    let best = 0;
    const take = (iso?: string | null) => { const t = iso ? Date.parse(iso) : NaN; if (Number.isFinite(t) && t > best) best = t; };
    for (const o of opportunities) take(o.last_scan_at ?? o.created_at);
    for (const c of catches) { take(c.found_at); take(c.received_at); }
    return best ? new Date(best) : null;
  }, [opportunities, catches]);

  const runScoring = async () => {
    setScoring(true);
    // Capture the selected dealer so post-run reload cannot drift to another tenant.
    const dealerScopeBefore = filterAccount;
    try {
      if (gw) {
        await gw.call('score', dealerScopeBefore !== 'all' ? { focus_account_id: dealerScopeBefore } : {});
      } else {
        const { error } = await supabase.functions.invoke('score-operator-opportunities', {
          body: dealerScopeBefore !== 'all' ? { focus_account_id: dealerScopeBefore } : {},
        });
        if (error) throw error;
      }
      // Do NOT call resetFilters() — that would wipe the dealer context the
      // operator just chose, which the shared scoring pass would otherwise
      // mask by surfacing whichever tenant (typically Mackay) has the deepest
      // sales-truth. Keep the dealer filter sticky.
      await fetchData();
      // Re-assert the dealer scope in case any upstream change cleared it.
      if (dealerScopeBefore !== filterAccount) setFilterAccount(dealerScopeBefore);
      const label = dealerScopeBefore === 'all'
        ? 'all accounts'
        : (accounts.find(a => a.id === dealerScopeBefore)?.display_name ?? 'selected dealer');
      toast.success(`Scoring complete — Trading Desk refreshed (scope: ${label})`);
    } catch (err: any) {
      toast.error(err.message || 'Scoring failed');
    } finally {
      setScoring(false);
    }
  };

  const updateStatus = async (id: string, newStatus: string, assignTo?: string) => {
    const update: any = { status: newStatus, updated_at: new Date().toISOString() };
    if (assignTo) {
      const acct = accounts.find(a => a.id === assignTo);
      update.assigned_to_account = assignTo;
      update.assigned_to_name = acct?.display_name || assignTo;
      update.assigned_at = new Date().toISOString();
    }
    try { await deskData.update(id, assignTo ? { status: newStatus, assigned_to_account: assignTo } : { status: newStatus }); }
    catch (e: any) { toast.error(e.message); return; }
    toast.success(`Status → ${newStatus}`);
    setOpportunities(prev => prev.map(o => o.id === id ? { ...o, ...update } : o));
  };

  const toggleStar = async (id: string, current: boolean, listingId?: string) => {
    const newVal = !current;
    try { await deskData.update(id, { is_starred: newVal }); } catch (e: any) { toast.error(e.message); return; }
    setOpportunities(prev => prev.map(o => o.id === id ? { ...o, is_starred: newVal } : o));
    toast.success(newVal ? 'Added to watchlist ⭐' : 'Removed from watchlist');

    if (newVal && gw) {
      // Server files the watch and hunt under the car's own yard.
      gw.call('watch', { id }).catch(e => console.warn('Star-watch dispatch failed (non-blocking):', e));
      gw.call<{ created?: boolean }>('hunt', { id }).then(r => { if (r?.created) toast.success('Hunt created — Arby will alert on similar arrivals'); }).catch(e => console.warn('Hunt mandate failed (non-blocking):', e));
      return;
    }
    if (newVal && listingId) {
      // 1. Re-scrape this exact listing for price/condition/status changes.
      supabase.functions.invoke('star-watch-dispatch', {
        body: { listing_id: listingId, account_id: filterAccount || null },
      }).then(({ error: watchErr }) => {
        if (watchErr) console.warn('Star-watch dispatch failed (non-blocking):', watchErr);
      });

      // 2. Create a hunt mandate so similar incoming inventory routes to Arby alerts.
      //    Band: ±1 year, ±15,000 km around the anchored car. No fabricated price band.
      const opp = opportunities.find(o => o.id === id);
      if (opp?.make && opp?.model && opp?.year) {
        const acctId = filterAccount || (opp as any).assigned_to_account || (opp as any).best_account_id || null;
        try {
          const { data: existing } = await supabase
            .from('active_mandates')
            .select('id')
            .eq('is_active', true)
            .eq('lane', 'star_hunt')
            .eq('make', opp.make)
            .eq('model', opp.model)
            .eq('account_id', acctId as any)
            .maybeSingle();

          if (!existing) {
            const km = (opp as any).km ?? null;
            const insertRow: any = {
              name: `⭐ ${opp.year} ${opp.make} ${opp.model}${(opp as any).variant ? ' ' + (opp as any).variant : ''}`,
              make: opp.make,
              model: opp.model,
              variant_family: (opp as any).variant || null,
              year_min: opp.year - 1,
              year_max: opp.year + 1,
              km_min: km !== null ? Math.max(0, km - 15000) : null,
              km_max: km !== null ? km + 15000 : null,
              lane: 'star_hunt',
              priority: 'high',
              account_id: acctId,
              run_frequency_minutes: 240,
              is_active: true,
            };
            const { error: huntErr } = await supabase.from('active_mandates').insert(insertRow);
            if (huntErr) console.warn('Hunt mandate insert failed (non-blocking):', huntErr);
            else toast.success('Hunt created — Arby will alert on similar arrivals');
          }
        } catch (e) {
          console.warn('Hunt mandate exception (non-blocking):', e);
        }
      }
    }
  };


  const setReminder = async (id: string, auctionDatetime: string | null, listingId?: string) => {
    if (!auctionDatetime) { toast.error('No auction date set'); return; }
    // Set reminder 1 hour before auction
    const auctionDt = new Date(auctionDatetime);
    const reminderDt = new Date(auctionDt.getTime() - 60 * 60 * 1000);
    try { await deskData.update(id, { reminder_at: reminderDt.toISOString(), is_starred: true }); } catch (e: any) { toast.error(e.message); return; }
    setOpportunities(prev => prev.map(o => o.id === id ? { ...o, reminder_at: reminderDt.toISOString(), is_starred: true } : o));
    toast.success(`Reminder set for ${format(reminderDt, 'd MMM h:mm a')}`);

    // Also dispatch star-watch for reminder (implies starring) — internal Arby pipeline
    if (gw) { gw.call('watch', { id }).catch(e => console.warn('Star-watch dispatch failed (non-blocking):', e)); return; }
    if (listingId) {
      supabase.functions.invoke('star-watch-dispatch', {
        body: { listing_id: listingId, account_id: filterAccount || null },
      }).then(({ error: watchErr }) => {
        if (watchErr) console.warn('Star-watch dispatch failed (non-blocking):', watchErr);
      });
    }
  };

  const clearReminder = async (id: string) => {
    try { await deskData.update(id, { reminder_at: null }); } catch (e: any) { toast.error(e.message); return; }
    setOpportunities(prev => prev.map(o => o.id === id ? { ...o, reminder_at: null } : o));
    toast.success('Reminder cleared');
  };

  const [sendingPush, setSendingPush] = useState<Set<string>>(new Set());

  const sendToDealer = async (opp: OperatorOpportunity) => {
    const dealerName = opp.assigned_to_name || opp.best_account_name;
    if (!dealerName) { toast.error('No dealer matched to this opportunity'); return; }

    setSendingPush(prev => new Set(prev).add(opp.id));
    try {
      const vehicle = `${opp.year || ''} ${opp.make || ''} ${opp.model || ''}`.trim();
      const emoji = opp.auction_datetime ? '🔨' : '🎯';
      const auctionInfo = opp.auction_datetime
        ? ` • ${format(new Date(opp.auction_datetime), 'd MMM h:mm a')}`
        : '';

      if (gw) { await gw.call('send_to_dealer', { id: opp.id }); toast.success(`Push sent to ${dealerName}`); return; }
      const { error } = await supabase.functions.invoke('push-send', {
        body: {
          dealer_name: dealerName,
          title: `${emoji} ${opp.tier}: ${vehicle}`,
          body: `${opp.asking_price ? '$' + opp.asking_price.toLocaleString() : 'No price'} • ${opp.listing_source || 'Unknown'}${auctionInfo}`,
          url: opp.source_url || '/',
          alertId: opp.id,
          force: true,
        },
      });

      if (error) throw error;
      toast.success(`Push sent to ${dealerName}`);
    } catch (err: any) {
      toast.error(err.message || 'Failed to send push');
    } finally {
      setSendingPush(prev => { const n = new Set(prev); n.delete(opp.id); return n; });
    }
  };

  const deleteAnchor = async (oppId: string, anchorSaleId: string) => {
    if (!confirm('Remove this anchor? The pipeline will not re-attach any anchor to this opportunity.')) return;
    if (gw) {
      try { await gw.call('remove_anchor', { id: oppId, anchor_sale_id: anchorSaleId }); } catch (e: any) { toast.error(e.message); return; }
      setOpportunities(prev => prev.map(o => o.id === oppId ? {
        ...o, anchor_sale_id: null, anchor_sale_buy_price: null, anchor_sale_sell_price: null,
        anchor_sale_profit: null, anchor_sale_sold_at: null, anchor_sale_km: null, anchor_sale_trim_class: null,
      } : o));
      toast.success('Anchor removed — pipeline will not re-attach');
      return;
    }
    // Get current dismissed list
    const { data: existing } = await supabase.from('operator_opportunities').select('dismissed_anchor_ids').eq('id', oppId).single();
    const dismissed: string[] = (existing?.dismissed_anchor_ids as string[] || []);
    if (!dismissed.includes(anchorSaleId)) dismissed.push(anchorSaleId);
    // Clear anchor + set suppress_anchor so no future anchor can be attached by pipeline
    const { error: updErr } = await supabase.from('operator_opportunities').update({
      anchor_sale_id: null, anchor_sale_buy_price: null, anchor_sale_sell_price: null,
      anchor_sale_profit: null, anchor_sale_sold_at: null, anchor_sale_km: null,
      anchor_sale_trim_class: null, dismissed_anchor_ids: dismissed,
      suppress_anchor: true,
      updated_at: new Date().toISOString(),
    }).eq('id', oppId);
    if (updErr) { toast.error(updErr.message); return; }
    setOpportunities(prev => prev.map(o => o.id === oppId ? {
      ...o, anchor_sale_id: null, anchor_sale_buy_price: null, anchor_sale_sell_price: null,
      anchor_sale_profit: null, anchor_sale_sold_at: null, anchor_sale_km: null, anchor_sale_trim_class: null,
    } : o));
    toast.success('Anchor removed — pipeline will not re-attach');
  };

  const toggleRow = (id: string) => {
    setExpandedRows(prev => { const n = new Set(prev); n.has(id) ? n.delete(id) : n.add(id); return n; });
  };
  const toggleAltRow = (id: string) => {
    setAltExpandedRows(prev => { const n = new Set(prev); n.has(id) ? n.delete(id) : n.add(id); return n; });
  };

  // ─── Filter + Sort ──────────────────────────────────────────────────────────
  const matchesFilters = (o: OperatorOpportunity, options?: { ignoreSource?: boolean }) => {
    if (filterStatus === 'starred' && !o.is_starred) return false;
    if (filterStatus === 'active' && !ACTIONABLE_STATUSES.includes(o.status)) return false;
    if (filterStatus !== 'all' && filterStatus !== 'active' && filterStatus !== 'starred' && o.status !== filterStatus) return false;
    // Live catches: matched on their yard tag (untagged ones only in the owner view) and their worked-out tier.
    if (isFinderRow(o)) {
      if (!catchInYard(o, filterAccount, allYards && !isDealerMode)) return false;
      if (!catchInTier(o, filterTier)) return false;
    } else {
      if (filterAccount !== 'all') {
        const isBest = o.best_account_id === filterAccount;
        const isAlt = Array.isArray(o.alt_matches) && o.alt_matches.some((m: any) => m.account_id === filterAccount);
        if (!isBest && !isAlt) return false;
      }
      if (filterTier !== 'all' && o.tier !== filterTier) return false;
    }
    if (!options?.ignoreSource && filterSource !== 'all' && o.listing_source !== filterSource) return false;
    if (filterDealerSearch) {
      const q = filterDealerSearch.toLowerCase();
      const nameMatch = o.best_account_name?.toLowerCase().includes(q);
      const assignedMatch = o.assigned_to_name?.toLowerCase().includes(q);
      if (!nameMatch && !assignedMatch) return false;
    }
    if (filterKmMax && filterKmMax !== 'none') {
      const maxKm = parseInt(filterKmMax);
      if (!isNaN(maxKm) && o.km != null && o.km > maxKm) return false;
    }
    if (filterFresh !== 'all') {
      const cutoffMs = filterFresh === '24h' ? 24 * 60 * 60 * 1000 : 7 * 24 * 60 * 60 * 1000;
      if (Date.now() - new Date(o.created_at).getTime() > cutoffMs) return false;
    }
    return true;
  };

  // Operator rows first, then read-only live catches not already on the desk.
  // Owner: every live catch (untagged too). Yard login: only catches tagged to one of its own yards (a second check on top of the server's scoping).
  const ownYards = new Set(accounts.map((a) => a.id));
  const catchRows = (mergeCatches(opportunities, catches, accounts) as unknown as OperatorOpportunity[])
    .filter((r) => isDealerMode ? (!!lockedAccountId && r.catch_account_id === lockedAccountId) : (allYards || (!!r.catch_account_id && ownYards.has(r.catch_account_id))));
  const deskRows: OperatorOpportunity[] = [...opportunities, ...catchRows];
  const filtered = deskRows.filter(o => matchesFilters(o));
  const sourcePool = deskRows.filter(o => matchesFilters(o, { ignoreSource: true }));

  const AUCTION_SOURCES = new Set(["pickles","grays","manheim","slattery","f3","auto_auctions","vma","bidsonline","caroogle_shadow"]);
  const sorted = [...filtered].sort((a, b) => {
    // Primary: auction sources always above retail
    const aIsAuction = AUCTION_SOURCES.has(a.listing_source || "");
    const bIsAuction = AUCTION_SOURCES.has(b.listing_source || "");
    if (aIsAuction !== bIsAuction) return aIsAuction ? -1 : 1;

    let aVal: number, bVal: number;
    if (sortField === 'tier') { aVal = tierOrder[a.tier] ?? 99; bVal = tierOrder[b.tier] ?? 99; }
    else if (sortField === 'created_at') { aVal = new Date(a.created_at).getTime(); bVal = new Date(b.created_at).getTime(); }
    else if (sortField === 'auction_datetime') {
      aVal = a.auction_datetime ? new Date(a.auction_datetime).getTime() : 0;
      bVal = b.auction_datetime ? new Date(b.auction_datetime).getTime() : 0;
    }
    else { aVal = (a[sortField] as number) ?? 0; bVal = (b[sortField] as number) ?? 0; }
    return sortDir === 'desc' ? bVal - aVal : aVal - bVal;
  });

  const handleSort = (field: SortField) => {
    if (sortField === field) setSortDir(d => d === 'asc' ? 'desc' : 'asc');
    else { setSortField(field); setSortDir('desc'); }
  };

  const SortIcon = ({ field }: { field: SortField }) => {
    if (sortField !== field) return null;
    return sortDir === 'asc' ? <ChevronUp className="h-3 w-3 inline ml-1" /> : <ChevronDown className="h-3 w-3 inline ml-1" />;
  };

  const uniqueSources = [...new Set(deskRows.map(o => o.listing_source).filter(Boolean))] as string[];
  const sourceCounts = uniqueSources
    .map(source => ({
      source,
      count: sourcePool.filter(o => o.listing_source === source).length,
    }))
    .filter(item => item.count > 0)
    .sort((a, b) => b.count - a.count || a.source.localeCompare(b.source));

  // Charts: merged rows, same dealer/search scope as the KPIs, plus the list's status filter.
  const inScope = (o: OperatorOpportunity) => {
    if (isFinderRow(o)) {
      if (!catchInYard(o, filterAccount, allYards && !isDealerMode)) return false;
    } else if (filterAccount !== 'all') {
      const isBest = o.best_account_id === filterAccount;
      const isAlt = Array.isArray(o.alt_matches) && o.alt_matches.some((m: any) => m.account_id === filterAccount);
      if (!isBest && !isAlt) return false;
    }
    if (filterDealerSearch) {
      const q = filterDealerSearch.toLowerCase();
      if (!o.best_account_name?.toLowerCase().includes(q) && !o.assigned_to_name?.toLowerCase().includes(q)) return false;
    }
    return true;
  };
  const statusMatches = (o: OperatorOpportunity) => {
    if (filterStatus === 'starred') return o.is_starred;
    if (filterStatus === 'active') return ACTIONABLE_STATUSES.includes(o.status);
    if (filterStatus !== 'all') return o.status === filterStatus;
    return true;
  };
  const chartRows = deskRows.filter(o => inScope(o) && statusMatches(o));

  // Base set respects dealer search + account filter so KPI counts update
  const baseFiltered = opportunities.filter(o => {
    if (filterAccount !== 'all') {
      const isBest = o.best_account_id === filterAccount;
      const isAlt = Array.isArray(o.alt_matches) && o.alt_matches.some((m: any) => m.account_id === filterAccount);
      if (!isBest && !isAlt) return false;
    }
    if (filterDealerSearch) {
      const q = filterDealerSearch.toLowerCase();
      const nameMatch = o.best_account_name?.toLowerCase().includes(q);
      const assignedMatch = o.assigned_to_name?.toLowerCase().includes(q);
      if (!nameMatch && !assignedMatch) return false;
    }
    return true;
  });
  const active = (tier: string) => baseFiltered.filter(o => o.tier === tier && ACTIONABLE_STATUSES.includes(o.status)).length;
  const codeRedCount = active('CODE_RED');
  const highCount = active('HIGH');
  const buyCount = active('BUY');
  const retailBuyCount = active('RETAIL_BUY');
  const retailTargetCount = active('RETAIL_TARGET');
  const watchCount = active('WATCH');
  const auctionCount = baseFiltered.filter(o => o.auction_status && o.auction_status !== 'none' && ACTIONABLE_STATUSES.includes(o.status)).length;
  const starredCount = baseFiltered.filter(o => o.is_starred).length;
  const freshCutoff = Date.now() - 24 * 60 * 60 * 1000;
  const newCount = baseFiltered.filter(o => ACTIONABLE_STATUSES.includes(o.status) && new Date(o.created_at).getTime() >= freshCutoff).length;
  const totalActionableCount = opportunities.filter(o => ACTIONABLE_STATUSES.includes(o.status)).length;
  const filtersAreRestrictingResults = sorted.length === 0 && totalActionableCount > 0;
  const latestScan = latestScanTime(baseFiltered);

  // ─── Daily Signal Strip (deterministic, no AI) ──────────────────────────────
  const signalStrip = (() => {
    const now = new Date();
    const in48h = new Date(now.getTime() + 48 * 60 * 60 * 1000);

    // Respect account filter for dealer-scoped view
    const scoped = filterAccount !== 'all'
      ? opportunities.filter(o => o.best_account_id === filterAccount)
      : opportunities;

    const strong = scoped.filter(o =>
      (o.best_under_buy || 0) >= 1500 &&
      ACTIONABLE_STATUSES.includes(o.status)
    );

    // Explicit sort — never assume UI sort equals data truth
    const strongSorted = [...strong].sort(
      (a, b) => (b.best_under_buy || 0) - (a.best_under_buy || 0)
    );

    const urgent = strongSorted.filter(o => {
      if (!o.auction_datetime) return false;
      const dt = new Date(o.auction_datetime);
      return dt >= now && dt <= in48h;
    });

    // Sort urgent by soonest closing first
    const urgentSorted = [...urgent].sort(
      (a, b) => new Date(a.auction_datetime!).getTime() - new Date(b.auction_datetime!).getTime()
    );

    const closestUrgentHours = urgentSorted.length > 0
      ? Math.max(0, Math.round((new Date(urgentSorted[0].auction_datetime!).getTime() - now.getTime()) / (1000 * 60 * 60)))
      : null;

    const topOpp = strongSorted[0];

    if (strongSorted.length === 0) {
      return { type: 'empty' as const, text: 'No aligned inventory today.' };
    }

    const vehicle = topOpp ? `${topOpp.year || ''} ${topOpp.make || ''} ${topOpp.model || ''}`.trim() : '';
    const urgentText = urgentSorted.length > 0
      ? ` ${urgentSorted.length} closing in ${closestUrgentHours != null && closestUrgentHours < 48 ? closestUrgentHours + 'h' : '48h'}.`
      : '';

    return {
      type: 'strong' as const,
      text: `${strongSorted.length} strong opportunit${strongSorted.length === 1 ? 'y' : 'ies'} today.${urgentText}`,
      detail: `Top: ${vehicle}`,
      isUrgent: closestUrgentHours != null && closestUrgentHours < 24,
    };
  })();

  return (
    <Layout {...(!isDealerMode ? { desk: true } : {})}>
      <div className="trading-desk-tuned min-w-0 p-4 md:p-6 space-y-4 max-w-[1800px] mx-auto">
        {/* Header */}
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 pl-12 lg:pl-0">
          <div>
            <h1 className="text-2xl font-bold text-foreground">Trading Desk</h1>
            <p className="text-muted-foreground text-sm">
              {isDealerMode ? 'Ranked buy opportunities backed by your sales DNA' : 'Market intelligence · valuations · buying'}
            </p>
          </div>
          <div className="flex flex-col sm:items-end gap-2">
            <div className="flex items-center gap-2 text-xs text-muted-foreground">
              <Clock className="h-3.5 w-3.5" />
              <span>
                Newest data{' '}
                <span className="text-foreground font-medium">
                  {newestData ? formatDistanceToNow(newestData, { addSuffix: true }) : '—'}
                </span>
              </span>
              {newestData && <><span className="opacity-50">·</span><span>{sydClock(newestData.toISOString())} Sydney</span></>}
            </div>
            <div className="flex items-center gap-2">
              <Button
                onClick={fetchData}
                disabled={loading}
                variant="outline"
                size="sm"
                title="Reload the latest opportunities from the database"
              >
                {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <RefreshCw className="h-4 w-4" />}
                <span className="ml-1.5">Refresh</span>
              </Button>
              {isDealerMode && lockedAccountId && (
                <HuntForThisDialog accountId={lockedAccountId} variant="outline" />
              )}
              {!isDealerMode && allYards && (
                <Button onClick={runScoring} disabled={scoring || !allYards} variant="default" size="sm">
                  {scoring ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : <RefreshCw className="h-4 w-4 mr-2" />}
                  {scoring ? 'Scoring…' : 'Run Scoring'}
                </Button>
              )}
            </div>
          </div>

        </div>

        {/* Owner-only Caught view; the server refuses it for yard owners and the tables only allow admins. */}
        {allYards && (
          <div className="flex gap-1 border-b border-border" role="tablist" aria-label="Desk views">
            {(['desk', 'caught'] as const).map((v) => (
              <Button key={v} role="tab" aria-selected={view === v} variant="ghost" size="sm" onClick={() => setView(v)}
                className={`rounded-none border-b-2 ${view === v ? 'border-primary text-foreground' : 'border-transparent text-muted-foreground'}`}>
                {v === 'desk' ? 'Desk' : 'Caught'}
              </Button>
            ))}
          </div>
        )}

        {allYards && view === 'caught' ? <CaughtTab data={gw} now={nowTick} /> : (<>
        <MarketTicker now={nowTick} />

        {/* Daily Signal Strip */}
        {!loading && signalStrip.type === 'strong' && (
          <div className={`rounded-lg border px-4 py-2.5 text-sm font-medium flex items-center gap-2 ${
            signalStrip.type === 'strong'
              ? 'border-primary/30 bg-primary/5 text-foreground'
              : 'border-border bg-muted/30 text-muted-foreground'
          }`}>
            <Radio className="h-4 w-4 shrink-0 text-desk-positive" />
            <span>
              {signalStrip.text}
              {signalStrip.type === 'strong' && signalStrip.detail && (
                <>
                  {' '}
                  <span className={signalStrip.isUrgent ? 'text-desk-urgent font-bold' : 'font-semibold'}>
                    {signalStrip.detail}
                  </span>
                </>
              )}
            </span>
          </div>
        )}

        {/* DealerSoul live top-strip (dealer mode only) */}
        {isDealerMode && <DealerSoulDealsStrip limit={20} />}

        {/* Owner-only for now; may become a paid dealer feature. Hidden when the feed has nothing fresh. */}
        {allYards && <WbmStrip data={gw} />}

        {/* KPI Strip - Clickable Tier Buttons */}
        <div className="border-y border-border" aria-label="Opportunity counters"><div className={`grid min-w-0 grid-cols-2 divide-x divide-border sm:grid-cols-5 ${isDealerMode ? 'xl:grid-cols-9' : 'xl:grid-cols-10'}`}>
          {!isDealerMode && allYards && <CaroogleAIFindsDrawer compact data={gw} />}
          {[
            { tier: 'NEW_24H', count: newCount, label: 'New 24h', className: 'text-desk-information' },
            { tier: 'CODE_RED', count: codeRedCount, label: 'Code Red', className: 'text-desk-urgent' },
            { tier: 'HIGH', count: highCount, label: 'High', className: 'text-foreground' },
            { tier: 'BUY', count: buyCount, label: 'Buy', className: 'text-desk-positive' },
            { tier: 'RETAIL_BUY', count: retailBuyCount, label: 'Retail Buy', className: 'text-desk-positive' },
            { tier: 'RETAIL_TARGET', count: retailTargetCount, label: 'Retail Target', className: 'text-desk-caution' },
            { tier: 'AUCTION', count: auctionCount, label: 'Auction', className: 'text-desk-information' },
            { tier: 'starred', count: starredCount, label: 'Starred', className: 'text-desk-caution' },
            { tier: 'WATCH', count: watchCount, label: 'Watch', className: 'text-muted-foreground' },
          ].map(({ tier, count, label, className }) => {
            const trend = tier === 'AUCTION' ? null : counterTrend(baseFiltered, tier, new Date(nowTick));
            const isActive = tier === 'starred' ? filterStatus === 'starred' :
              tier === 'AUCTION' ? filterSource === 'auction' :
              tier === 'NEW_24H' ? filterFresh === '24h' :
              filterTier === tier;
            return (
              <Button
                variant="ghost"
                key={tier}
                aria-pressed={isActive}
                onClick={() => {
                  if (tier === 'starred') {
                    setFilterStatus(filterStatus === 'starred' ? 'active' : 'starred');
                    setFilterTier('all');
                  } else if (tier === 'AUCTION') {
                    // Toggle auction filter - not a real tier, just show auction items
                    setFilterTier('AUCTION_WATCH');
                    setFilterStatus('active');
                  } else if (tier === 'NEW_24H') {
                    const turningOn = filterFresh !== '24h';
                    setFilterFresh(turningOn ? '24h' : 'all');
                    setFilterStatus('active');
                    setFilterTier('all');
                    if (turningOn) { setSortField('created_at'); setSortDir('desc'); }
                  } else {
                    setFilterTier(filterTier === tier ? 'all' : tier);
                    setFilterStatus('active');
                  }
                }}
                className={`h-[76px] min-w-0 flex-col items-start justify-center gap-1.5 rounded-none px-3 ${className} ${isActive ? 'bg-muted ring-1 ring-inset ring-border' : ''}`}
              >
                <span className="flex w-full items-center justify-between gap-1"><span className="text-xl font-semibold tabular-nums">{loading ? '—' : count}</span>{trend && !loading ? <span title={`Finds in the last 24h versus the previous 24h: ${trend}`}>{trend === 'up' ? <TrendingUp className="h-3.5 w-3.5" /> : trend === 'down' ? <TrendingDown className="h-3.5 w-3.5" /> : <Minus className="h-3.5 w-3.5" />}</span> : null}</span>
                <span className="text-[10px] font-medium text-muted-foreground">{label}</span>
              </Button>
            );
          })}
        </div></div>

        <div className="grid min-w-0 items-start gap-5 lg:grid-cols-[minmax(0,1fr)_300px] xl:grid-cols-[minmax(0,1fr)_320px]">
          <div className="min-w-0 space-y-4">
            <DeskCharts rows={chartRows} now={nowTick} />


        {/* Filters */}
        <div className="flex flex-wrap gap-2 items-end border-b border-border pb-4">
          {!isDealerMode && (
            <div className="w-40">
              <label className="text-xs text-muted-foreground mb-1 block">Account</label>
              <Select value={filterAccount} onValueChange={setFilterAccount}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Accounts</SelectItem>
                  {accounts.map(a => <SelectItem key={a.id} value={a.id}>{a.display_name}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
          )}
          <div className="w-36">
            <label className="text-xs text-muted-foreground mb-1 block">Tier</label>
            <Select value={filterTier} onValueChange={setFilterTier}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Tiers</SelectItem>
                <SelectItem value="CODE_RED">CODE RED</SelectItem>
                <SelectItem value="HIGH">HIGH</SelectItem>
                <SelectItem value="BUY">BUY</SelectItem>
                <SelectItem value="RETAIL_BUY">RETAIL BUY</SelectItem>
                <SelectItem value="RETAIL_TARGET">RETAIL TARGET</SelectItem>
                <SelectItem value="AUCTION_WATCH">AUCTION WATCH</SelectItem>
                <SelectItem value="WATCH">WATCH</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="w-40">
            <label className="text-xs text-muted-foreground mb-1 block">Source</label>
            <Select value={filterSource} onValueChange={setFilterSource}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Sources</SelectItem>
                {uniqueSources.map(s => <SelectItem key={s} value={s}>{s}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          <div className="w-36">
            <label className="text-xs text-muted-foreground mb-1 block">Status</label>
            <Select value={filterStatus} onValueChange={setFilterStatus}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="active">New + Reviewed</SelectItem>
                <SelectItem value="new">New Only</SelectItem>
                <SelectItem value="starred">⭐ Starred</SelectItem>
                <SelectItem value="assigned">Assigned</SelectItem>
                <SelectItem value="bought">Bought</SelectItem>
                <SelectItem value="ignored">Ignored</SelectItem>
                <SelectItem value="all">All</SelectItem>
              </SelectContent>
            </Select>
          </div>
          {!isDealerMode && <div className="w-48">
            <label className="text-xs text-muted-foreground mb-1 block">Search Dealer</label>
            <Input value={filterDealerSearch} onChange={e => setFilterDealerSearch(e.target.value)} placeholder="Type dealer name…" />
          </div>}
          <div className="w-36">
            <label className="text-xs text-muted-foreground mb-1 block">Max KM</label>
            <Select value={filterKmMax} onValueChange={setFilterKmMax}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="none">No limit</SelectItem>
                <SelectItem value="50000">50,000 km</SelectItem>
                <SelectItem value="80000">80,000 km</SelectItem>
                <SelectItem value="100000">100,000 km</SelectItem>
                <SelectItem value="120000">120,000 km</SelectItem>
                <SelectItem value="150000">150,000 km</SelectItem>
                <SelectItem value="200000">200,000 km</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>

        {sourceCounts.length > 0 && (
          <div className="flex flex-wrap gap-2 items-center">
            <span className="text-xs text-muted-foreground">Live sources:</span>
            <Button
              size="sm"
              variant={filterSource === 'all' ? 'default' : 'outline'}
              className="h-7 text-xs"
              onClick={() => setFilterSource('all')}
            >
              All <span className="ml-1 text-xs opacity-70">{sourcePool.length}</span>
            </Button>
            {sourceCounts.map(({ source, count }) => (
              <Button
                key={source}
                size="sm"
                variant={filterSource === source ? 'default' : 'outline'}
                className="h-7 text-xs"
                onClick={() => setFilterSource(source)}
              >
                {source} <span className="ml-1 text-xs opacity-70">{count}</span>
              </Button>
            ))}
          </div>
        )}

        <p className="text-sm text-muted-foreground">
          {sorted.length} opportunities{filtersAreRestrictingResults ? ` · ${totalActionableCount} across all filters` : ''}
        </p>
          </div>
          <DeskValuation />
        </div>

        {/* Table — full page width, below the charts/valuation grid */}
        {loading ? (
          <div className="flex justify-center py-20"><Loader2 className="h-8 w-8 animate-spin text-muted-foreground" /></div>
        ) : sorted.length === 0 ? (
          <div className="flex flex-wrap items-center justify-between gap-3 border-y border-border px-3 py-2">
              <p role="status" className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground"><Radio className="h-3.5 w-3.5 text-desk-positive" />{filtersAreRestrictingResults ? 'No opportunities match the current filters.' : 'Scanning the market…'}{latestScan ? <span>· Latest scan {sydneyFoundTime(latestScan)}</span> : null}</p>
              <div className="flex justify-center gap-2">
                {filtersAreRestrictingResults && (
                  <Button variant="outline" onClick={resetFilters}>Reset filters</Button>
                )}
                {isDealerMode && lockedAccountId && !filtersAreRestrictingResults && (
                  <HuntForThisDialog accountId={lockedAccountId} />
                )}
              </div>
          </div>
        ) : (
          <div className="bg-card border border-border rounded-lg overflow-hidden">
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow className="hover:bg-transparent">
                    <TableHead className="w-7 px-1"></TableHead>
                    <TableHead className="w-7 px-1">★</TableHead>
                    <TableHead className="w-[72px] cursor-pointer px-2" onClick={() => handleSort('tier')}>Tier <SortIcon field="tier" /></TableHead>
                    <TableHead className="px-2">Vehicle</TableHead>
                    <TableHead className="w-[76px] text-right cursor-pointer px-2" onClick={() => handleSort('asking_price')}>Ask <SortIcon field="asking_price" /></TableHead>
                    <TableHead className="w-[110px] px-2">Best Fit</TableHead>
                    <TableHead className="w-[85px] text-right cursor-pointer px-2" onClick={() => handleSort('best_under_buy')}>Under-Buy <SortIcon field="best_under_buy" /></TableHead>
                    <TableHead className="w-[90px] text-right px-2">Gap to floor</TableHead>
                    <TableHead className="w-[90px] text-right px-2">Mkt Median</TableHead>
                    <TableHead className="w-[90px] cursor-pointer px-2" onClick={() => handleSort('auction_datetime')}>Auction <SortIcon field="auction_datetime" /></TableHead>
                    <TableHead className="w-[130px] px-2">Source · found (Sydney)</TableHead>
                    <TableHead className="w-[46px] text-right cursor-pointer px-1" onClick={() => handleSort('year')}>Year <SortIcon field="year" /></TableHead>
                    <TableHead className="w-[42px] text-right px-1">KM</TableHead>
                    <TableHead className="w-[42px] text-right px-1">Age</TableHead>
                    <TableHead className="w-[70px] px-2">Status</TableHead>
                    <TableHead className="w-[120px] text-right px-2">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {sorted.map(opp => {
                    const alts = (opp.alt_matches || []) as any[];
                    const hasAlts = alts.length > 0;
                    const readOnly = isFinderRow(opp);

                    return (
                      <Collapsible key={opp.id} asChild open={expandedRows.has(opp.id)} onOpenChange={() => toggleRow(opp.id)}>
                        <>
                          <TableRow className={`border-b border-border ${opp.tier === 'CODE_RED' ? 'bg-desk-urgent/5' : ''}`}>
                            {/* Anchor toggle */}
                            <TableCell className="px-1">
                              {!opp.anchor_sale_id && (opp as any).anchor_trend_only && (
                                <span className="text-[9px] text-muted-foreground" title="Older sales: trend only">trend</span>
                              )}
                              {opp.anchor_sale_id && !readOnly && (
                                <CollapsibleTrigger asChild>
                                  <Button variant="ghost" size="sm" className="h-6 w-6 p-0">
                                    <Anchor className={`h-3.5 w-3.5 transition-colors ${expandedRows.has(opp.id) ? 'text-primary' : 'text-muted-foreground'}`} />
                                  </Button>
                                </CollapsibleTrigger>
                              )}
                            </TableCell>
                            {/* Star */}
                            <TableCell className="px-1">
                              {!readOnly && <Button
                                variant="ghost"
                                size="sm"
                                className="h-6 w-6 p-0"
                                onClick={() => toggleStar(opp.id, opp.is_starred, opp.listing_id)}
                              >
                                <Star className={`h-3.5 w-3.5 transition-colors ${opp.is_starred ? 'fill-amber-400 text-amber-400' : 'text-muted-foreground'}`} />
                              </Button>}
                            </TableCell>
                            {/* Tier */}
                            <TableCell className="px-2">
                              {!readOnly && decisionTier(opp.tier) ? <Badge variant="outline" className={`rounded-sm px-1.5 py-0.5 text-[10px] ${callBadgeClass(decisionTier(opp.tier)!)}`}>{decisionTier(opp.tier)}</Badge> : null}
                              {readOnly && (() => { const call = opp.catch_call; const d = call?.flag && call.decision === 'BUY' ? 'WATCH' : call?.decision; return (
                                <span className="mb-1 flex flex-wrap items-center gap-1" title={call?.reason ?? ''}>
                                  {d ? <Badge variant="outline" className={`rounded-sm px-1.5 py-0.5 text-[10px] ${callBadgeClass(d)}`}>{d}</Badge> : null}
                                  {call?.flag ? <span className="rounded-sm bg-muted px-1 text-[9px] text-muted-foreground">{call.flag === 'no_floor' ? 'no floor' : 'bid, not price'}</span> : null}
                                </span>); })()}
                              {readOnly ? <Badge variant="outline" className="rounded-sm px-1.5 py-0.5 text-[10px] border-desk-information/30 bg-desk-information/10 text-desk-information">Caught</Badge> : <span className="mt-1 block text-[9px] text-muted-foreground">{opp.tier.replace(/_/g, ' ')}</span>}
                            </TableCell>
                            {/* Vehicle */}
                            <TableCell className="px-2">
                              <p className="min-w-[130px] font-medium text-foreground text-sm">{opp.make} {opp.model}</p>
                              <p className="text-[11px] text-muted-foreground">{opp.variant}</p>
                              {readOnly && (
                                <div className="mt-1 max-w-[260px] space-y-0.5 text-[10px] leading-snug text-muted-foreground">
                                  <p>Evidence: {opp.catch_comp_count ?? 0} comps · {opp.catch_floor_basis ?? 'no basis'} · {opp.catch_confidence ?? 'unknown'} confidence{opp.catch_check_this ? ' · check this' : ''}</p>
                                  <p>{opp.km != null ? `${Number(opp.km).toLocaleString()} km` : '— km'} · {opp.catch_state || '—'}</p>
                                  <p>{opp.catch_alerted_to ? `Alerted to ${opp.catch_alerted_to}${opp.catch_alerted_at ? ` ${sydClock(opp.catch_alerted_at)}` : ''}` : 'Not alerted'}{opp.catch_finder ? ` · ${opp.catch_finder}` : ''}</p>
                                  <p className="italic">Gap is before freight, prep and fees{opp.catch_state ? ` · car is in ${opp.catch_state}` : ''}</p>
                                </div>
                              )}
                            </TableCell>
                            {/* Ask */}
                            <TableCell className="text-right font-mono text-sm px-2">{readOnly && opp.catch_is_auction ? <span><span className="mr-1 text-[10px] text-muted-foreground">Bid</span>{fmt(opp.asking_price)}</span> : fmt(opp.asking_price)}</TableCell>
                            {/* Best Fit — primary dealer block */}
                            <TableCell className="px-2">
                              <div className="space-y-1">
                                <div className="flex items-center gap-1.5 flex-wrap">
                                  <span className="text-sm font-semibold text-primary">{opp.best_account_name || '-'}</span>
                                  {opp.match_lane && laneLabels[opp.match_lane] && (
                                    <Badge
                                      variant="outline"
                                      className={`text-[9px] px-1 py-0 leading-tight ${laneColors[opp.match_lane] || ''}`}
                                      title={opp.strategic_fit_reason || opp.recommended_dealer_reason || ''}
                                    >
                                      {laneLabels[opp.match_lane]}
                                    </Badge>
                                  )}
                                  {opp.assigned_to_name && opp.assigned_to_name !== opp.best_account_name && (
                                    <Badge variant="outline" className="text-[10px] px-1 py-0">overridden</Badge>
                                  )}
                                </div>
                                {opp.strategic_fit_reason && opp.match_lane !== 'sales_truth' && (
                                  <div className="text-[10px] text-muted-foreground italic line-clamp-1" title={opp.strategic_fit_reason}>
                                    {opp.strategic_fit_reason}
                                  </div>
                                )}

                                {hasAlts && (
                                  <button
                                    onClick={() => toggleAltRow(opp.id)}
                                    className="text-[11px] text-muted-foreground hover:text-foreground transition-colors flex items-center gap-0.5"
                                  >
                                    +{alts.length} other fit{alts.length > 1 ? 's' : ''}
                                    <ChevronDown className={`h-3 w-3 transition-transform ${altExpandedRows.has(opp.id) ? 'rotate-180' : ''}`} />
                                  </button>
                                )}
                                {altExpandedRows.has(opp.id) && hasAlts && (
                                  <div className="mt-1 space-y-0.5 border-l-2 border-muted pl-2">
                                    {alts.sort((a: any, b: any) => (b.under_buy || 0) - (a.under_buy || 0)).map((m: any, i: number) => (
                                      <div key={i} className="text-xs text-muted-foreground flex items-center gap-1">
                                        <span className="font-medium">{m.account_name}</span>
                                      </div>
                                    ))}
                                  </div>
                                )}
                              </div>
                            </TableCell>
                            {/* Under-Buy */}
                            <TableCell className="text-right px-2">
                              <span className={`font-mono text-sm ${(opp.best_under_buy || 0) >= 1500 ? 'text-primary' : 'text-muted-foreground'}`}>
                                {fmt(opp.best_under_buy)}
                              </span>
                            </TableCell>
                            {/* Retail Median */}
                            {readOnly ? (
                              <TableCell className="text-right px-2 font-mono text-xs">
                                {opp.catch_call?.flag === 'no_floor' ? <><span>—</span><span className="mt-1 block text-[10px] text-muted-foreground">no floor</span></> : <>
                                  <span>{fmt(returnedFloorGap(opp).dollars)}</span>{opp.catch_call?.flag === 'bid_not_price' ? <span className="ml-1 text-[10px] text-muted-foreground">vs bid</span> : null}
                                  {opp.catch_floor != null ? <span className="mt-1 block text-[10px] text-muted-foreground">Floor {fmt(opp.catch_floor)}</span> : null}
                                </>}
                              </TableCell>
                            ) : <TableCell className="text-right px-2 font-mono text-xs"><span>{fmt(returnedFloorGap(opp).dollars)}</span>{returnedFloorGap(opp).percent != null ? <span className="mt-1 block text-muted-foreground">{returnedFloorGap(opp).percent}%</span> : null}</TableCell>}
                            <TableCell className="text-right px-2">
                              {opp.retail_median ? (
                                <div>
                                  <span className="font-mono text-sm text-foreground">{fmt(opp.retail_median)}</span>
                                  <div className="flex items-center justify-end gap-1">
                                    <span className={`text-[10px] font-mono ${(opp.retail_vs_ask_pct || 0) < 0 ? 'text-emerald-600' : 'text-destructive'}`}>
                                      {(opp.retail_vs_ask_pct || 0) > 0 ? '+' : ''}{opp.retail_vs_ask_pct}%
                                    </span>
                                    <span className={`text-[9px] px-1 rounded ${
                                      opp.retail_median_confidence === 'HIGH' ? 'bg-emerald-500/15 text-emerald-700' :
                                      opp.retail_median_confidence === 'MEDIUM' ? 'bg-amber-500/15 text-amber-700' :
                                      'bg-muted text-muted-foreground'
                                    }`}>
                                      {opp.retail_median_confidence?.replace('_WIDE', '↔')} ({opp.retail_median_sample})
                                    </span>
                                  </div>
                                </div>
                              ) : (
                                <span className="text-[10px] text-muted-foreground">—</span>
                              )}
                            </TableCell>
                            {/* Auction + Reminder */}
                            <TableCell className="px-2">
                              <div className="space-y-1">
                                <AuctionCalendarBadge
                                  datetime={opp.auction_datetime}
                                  status={opp.auction_status}
                                  house={opp.auction_house}
                                  targetPrice={opp.auction_target_price}
                                />
                                {readOnly && opp.catch_is_auction && !opp.auction_datetime && <span className="text-[10px] text-muted-foreground">No end time</span>}
                                {opp.auction_datetime && !readOnly && (
                                  opp.reminder_at ? (
                                    <button
                                      onClick={() => clearReminder(opp.id)}
                                      className="flex items-center gap-1 text-[10px] text-primary hover:text-destructive transition-colors"
                                      title={`Reminder: ${format(new Date(opp.reminder_at), 'd MMM h:mm a')}`}
                                    >
                                      <Bell className="h-3 w-3 fill-current" />
                                      <span>{format(new Date(opp.reminder_at), 'h:mm a')}</span>
                                    </button>
                                  ) : (
                                    <button
                                      onClick={() => setReminder(opp.id, opp.auction_datetime, opp.listing_id)}
                                      className="flex items-center gap-1 text-[10px] text-muted-foreground hover:text-primary transition-colors"
                                    >
                                      <BellOff className="h-3 w-3" />
                                      <span>Set reminder</span>
                                    </button>
                                  )
                                )}
                              </div>
                            </TableCell>
                            {/* Source */}
                            <TableCell className="text-[11px] px-2"><span className="whitespace-nowrap font-medium">{sourceName(opp.listing_source)}</span><time dateTime={opp.created_at} className="mt-1 block whitespace-nowrap text-[10px] text-muted-foreground">{sydneyFoundTime(opp.created_at)}</time></TableCell>
                            <TableCell className="text-right font-mono text-sm px-1">{opp.year}</TableCell>
                            <TableCell className="text-right font-mono text-sm text-muted-foreground px-1">{fmtKm(opp.km)}</TableCell>
                            {/* Age */}
                            <TableCell className="text-right font-mono text-sm px-1">
                              {opp.days_listed != null ? (
                                <span className={opp.days_listed >= 20 ? 'text-amber-600 dark:text-amber-400 font-semibold' : opp.days_listed >= 10 ? 'text-muted-foreground' : 'text-muted-foreground/60'}>
                                  {opp.days_listed}d
                                </span>
                              ) : '-'}
                            </TableCell>
                            {/* Status */}
                            <TableCell className="px-2">
                              <Badge variant={opp.status === 'new' ? 'default' : 'outline'} className="text-xs">
                                {opp.assigned_to_name ? `→ ${opp.assigned_to_name}` : opp.status}
                              </Badge>
                            </TableCell>
                            {/* Actions — Assign Best + Override + Ignore + Link */}
                            <TableCell className="text-right px-2">
                              <div className="flex items-center justify-end gap-1">
                                {!isDealerMode && allYards && !readOnly && (
                                  <Button
                                    variant="outline"
                                    size="sm"
                                    className="text-xs h-7 px-2 gap-1"
                                    disabled={sendingPush.has(opp.id)}
                                    onClick={() => sendToDealer(opp)}
                                    title={`Send push to ${opp.assigned_to_name || opp.best_account_name || 'dealer'}`}
                                  >
                                    {sendingPush.has(opp.id) ? <Loader2 className="h-3 w-3 animate-spin" /> : <Send className="h-3 w-3" />}
                                    Push
                                  </Button>
                                )}
                                {opp.best_account_id && opp.status !== 'assigned' && !readOnly && (
                                  <Button
                                    variant="default"
                                    size="sm"
                                    className="text-xs h-7 px-2 gap-1"
                                    onClick={() => { if (opp.best_account_id) void updateStatus(opp.id, 'assigned', opp.best_account_id); }}
                                  >
                                    <Check className="h-3 w-3" />
                                    {isDealerMode ? 'Deal' : 'Assign'}
                                  </Button>
                                )}
                                {!isDealerMode && !readOnly && (
                                  <OverrideDealerPopover
                                    accounts={accounts}
                                    onSelect={(acctId) => updateStatus(opp.id, 'assigned', acctId)}
                                  />
                                )}
                                {!readOnly && <Button variant="ghost" size="sm" className="text-xs h-7 px-2" onClick={() => updateStatus(opp.id, 'ignored')}>✕</Button>}
                                {(() => {
                                  let linkUrl = opp.source_url;
                                  // Pickles direct lot URLs 404 — build a search URL instead
                                    if (linkUrl && linkUrl.includes('pickles.com.au') && /\/search\?q=|\/used\/search/.test(linkUrl)) {
                                      const q = [opp.year, opp.make, opp.model].filter(Boolean).join('+');
                                      linkUrl = `https://www.pickles.com.au/cars/search?q=${q}`;
                                    }
                                  return linkUrl ? (
                                    <Button variant="ghost" size="iconSm" asChild>
                                      <a href={linkUrl} target="_blank" rel="noopener noreferrer">
                                        <ExternalLink className="h-3.5 w-3.5" />
                                      </a>
                                    </Button>
                                  ) : null;
                                })()}
                              </div>
                            </TableCell>
                          </TableRow>

                          {/* Anchor Sale Collapsible Row */}
                          <CollapsibleContent asChild>
                            <TableRow className={`border-b border-border ${opp.tier === 'CODE_RED' || opp.tier === 'HIGH' ? 'bg-primary/5' : 'bg-muted/30'}`}>
                              <TableCell colSpan={16} className="py-3 px-6">
                                <div className="flex items-start gap-6">
                                  <div className="flex items-center gap-2 text-xs font-semibold text-muted-foreground uppercase tracking-wider shrink-0">
                                    <Anchor className="h-3.5 w-3.5" />
                                    Matched Sale
                                  </div>
                                  <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-4 text-sm flex-1">
                                    <div>
                                      <p className="text-xs text-muted-foreground">Bought</p>
                                      <p className="font-mono font-semibold text-foreground">{fmt(opp.anchor_sale_buy_price)}</p>
                                    </div>
                                    <div>
                                      <p className="text-xs text-muted-foreground">Sold</p>
                                      <p className="font-mono font-semibold text-foreground">{fmt(opp.anchor_sale_sell_price)}</p>
                                    </div>
                                    <div>
                                      <p className="text-xs text-muted-foreground">Profit</p>
                                      <p className="font-mono font-semibold text-primary">{fmt(opp.anchor_sale_profit)}</p>
                                    </div>
                                    <div>
                                      <p className="text-xs text-muted-foreground">Sold Date</p>
                                      <p className="font-medium text-foreground">
                                        {opp.anchor_sale_sold_at ? format(new Date(opp.anchor_sale_sold_at), 'd MMM yyyy') : '-'}
                                      </p>
                                    </div>
                                    <div>
                                      <p className="text-xs text-muted-foreground">KM at Sale</p>
                                      <p className="font-mono text-foreground">{fmtKm(opp.anchor_sale_km)}</p>
                                    </div>
                                    <div>
                                      <p className="text-xs text-muted-foreground">KM Diff</p>
                                      <p className="font-mono text-foreground">
                                        {opp.anchor_sale_km != null && opp.km != null
                                          ? `${opp.km - opp.anchor_sale_km >= 0 ? '+' : ''}${fmtKm(Math.abs(opp.km - opp.anchor_sale_km))}`
                                          : '-'}
                                      </p>
                                    </div>
                                    <div>
                                      <p className="text-xs text-muted-foreground">Trim</p>
                                      <p className="font-medium text-foreground">{opp.anchor_sale_trim_class || '-'}</p>
                                    </div>
                                    <div className={allYards ? "flex items-end" : "hidden"}>
                                      <Button
                                        variant="ghost"
                                        size="sm"
                                        className="text-destructive hover:text-destructive hover:bg-destructive/10 h-7 text-xs gap-1"
                                        onClick={() => opp.anchor_sale_id && deleteAnchor(opp.id, opp.anchor_sale_id)}
                                      >
                                        <Trash2 className="h-3 w-3" /> Delete Anchor
                                      </Button>
                                    </div>
                                  </div>
                                </div>
                              </TableCell>
                            </TableRow>
                          </CollapsibleContent>
                        </>
                      </Collapsible>
                    );
                  })}
                </TableBody>
              </Table>
            </div>
          </div>
        )}
        </>)}
      </div>
    </Layout>
  );
}
