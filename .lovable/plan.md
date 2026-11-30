# Trading Desk: merge live finder catches + status-aware charts

Front-end only. Nothing under supabase/, drizzle/ or db/ changes. No migrations, RLS, cron, secrets or paid services. Both changes fit inside these limits.

## Files touched
- `src/components/trading-desk/finderMerge.ts` (new, pure): catch → desk-row mapping, URL normalising, dedupe, 7-day cut-off, caught_list paging loop.
- `src/pages/operator/deskData.ts`: add `loadLiveCatches()` for the direct path and the gateway path (both reuse finderMerge).
- `src/pages/operator/TradingDeskPage.tsx`: load catches after the normal list, merge, hide write actions on finder rows, "Caught" badge, chart input.
- `src/components/trading-desk/DeskOverview.tsx`: only if a prop name/type needs widening; chart logic itself unchanged.
- `server/carbitrage/desk-finder-merge.test.ts` (new test beside the existing desk tests): mapping, dedupe, paging stop rules.

## When catches load
- Dealer mode / yard owners: never.
- Gateway (portal): only when the `list` response says `owner: true`.
- Direct (/auth admins): always in operator mode; RLS already limits to admins.
- Runs after the normal list is set, so a failure never blocks or toasts; it logs to console and the desk stays as today. Re-runs with each `fetchData`.

## Paging caught_list (gateway)
```text
page = 0
loop while page < 20:
  res = gw.call('caught_list', { page, status: 'live', source: 'all' })
  keep rows with found_at >= now - 7d
  stop if res.rows.length < 50
  stop if last row's found_at < now - 7d
  page++
```
Direct path: `finder_catches` `.eq('status','live').gte('found_at', 7dAgo).order('found_at',{ascending:false}).limit(1000)`; on error return [].

## Mapping (read-only row)
id `catch:<catch_id>`, listing_source=source, source_url=url, year/make/model, variant=badge, km, asking_price=ask, created_at=found_at, auction_datetime=closes_at, floor_gap=gap_dollars, floor_gap_pct=gap_pct, status 'new', tier 'CAUGHT', is_starred false, origin 'finder'. Every margin, anchor, score and dealer-match field null; alt_matches empty. Catches are not passed through the expiry/stale-anchor filter beyond their own live status and 7-day window.

## Dedupe
normalise(url): trim → parse URL → lowercase host → drop query and hash → strip trailing slash(es) on the path → `host + path`. Unparseable or empty URL → no key (row kept, never matched).
1. Build a set of normalised operator_opportunities source_urls; drop any catch whose key is in it.
2. Walk catches newest first; keep the first per key, drop later duplicates.
No matching on make/model/price or anything else.

## Filters and UI
- `matchesFilters` unchanged; finder rows pass through it like any row. Specific dealer selected → no best/alt match → they drop out; "all" → shown. Max KM, source, fresh, tier work as today (tier 'CAUGHT' appears only in "all").
- Live sources chips: computed from the merged list, so each finder source gets its own chip and count.
- Finder rows: status select, star, reminder, assign, send-to-dealer, hunt, delete-anchor and expand-anchor are hidden (guarded by `origin === 'finder'`). External ad link stays. Small "Caught" badge in the row.
- KPI counters (BUY/WATCH/auction/starred/new/latest scan) keep counting operator_opportunities only, so existing behaviour is untouched.

## Charts ("New finds by day" and "Finds by source")
Feed `DeskCharts` with `baseFiltered` (merged) further limited by the current status filter, using the same three status checks as `matchesFilters` (Active = new/assigned/reviewed, starred, all, or a specific status). Old starred ignored/passed/expired rows stop counting under Active; merged finder rows count.

## Verification
Run the new test file plus existing desk tests; build log; Playwright on the desk as an admin to confirm finder chips/rows appear, actions hidden, and charts change with the status filter.
