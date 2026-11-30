# Trading Desk / health screens — Phase 2 (front end only)

All four fixes stay in the browser code. Nothing under supabase/functions, no migrations, no new tables/views/RPCs, no cron changes, no database writes. The heartbeat block only reads the existing cron_heartbeat table. Nothing here needs a schema or function change.

## 1. Catches on the Trading Desk get a call and their evidence

Files: `src/components/trading-desk/finderMerge.ts`, `src/pages/operator/TradingDeskPage.tsx`, `server/carbitrage/desk-finder-merge.test.ts`

- Add the listed finder_catches columns to `LiveCatch`, all optional and nullable.
- Add `catchCall(c)` using exactly the rule you gave:
  - Auction seller type or an auction source means the ask is a bid. With a floor, the call can only be WATCH or PASS, flagged `bid_not_price`.
  - No floor gives null and `no_floor`.
  - A missing ask gives null with the reason "No price".
  - Retail follows these checks in order: under $10k, at or over the floor, misses the cheap rule, then BUY or WATCH (thin comps, low confidence or check this).
- `catchToDeskRow` copies these into read-only `catch_*` fields, `catch_call` included. The tier stays CAUGHT and every margin, anchor and dealer field stays null, so the counters don't change.

How catch rows will look (still no action buttons):

```text
Tier      [WATCH] (bid, not price)        tooltip = reason
Ask       Bid $19,200                     (retail: $20,888)
Gap       +$9,790 vs bid / Floor $28,990  (no floor: — / no floor)
Vehicle   2019 Toyota Hilux SR5
          Evidence: 256 comps · exact_year · high confidence · check this
          84,000 km · VIC · Alerted to Mackay 3:42 pm · grays-finder
          Gap is before freight, prep and fees · car is in VIC
Auction   Ends Tue 2:00 pm  (or "No end time" on auction rows)
```

- The BUY, WATCH and PASS badges use the same colours as the desk's own badges.
- A flagged row can never show BUY. This is enforced in `catchCall` and checked again when the row is drawn.
- On mobile no columns are added. The extra lines go in the vehicle cell and wrap.
- Tests: the 8 catchCall cases you listed, plus a check that catchToDeskRow carries floor, comps, state and alerted_to.

## 2. Source Health: live VPS feeds first, old jobs marked retired

New files:
- `src/components/operator/vpsHeartbeats.ts`: a pure module with the 8 expected names and labels. It turns rows and the current time into states in this order: waiting, failed, empty, stale (memo23 after 36h, finders and push after 12h), ok. It also holds the retired-name lists. Covered by node tests in `server/carbitrage/vps-heartbeats.test.ts`.
- `src/components/operator/VpsFeedHeartbeats.tsx`: the "VPS feeds (live)" block.
  - It reads cron_heartbeat with your exact select and `.in(...)`, refreshing every 60s.
  - Each feed shows its last beat as "x ago" plus Sydney time, then records, failures and a shortened note.
  - A feed with no row says "Waiting for first heartbeat" with no time. A failed read says "Heartbeats unavailable".

Edits:
- `IngestionHealthContent.tsx` (Health tab) and `IngestionAuditPage.tsx` (Audit tab): put the VPS block at the top.
- `IngestionSourceHealthGrid.tsx`:
  - Retired source keys and already-disabled ones move into a collapsed, muted "Retired Lovable jobs (not live feeds)" section. Each shows "retired · last ran <date>" or "never ran".
  - They don't count toward the healthy or alert badges.
  - auto-auctions-ingest and any unknown keys stay live.
- `IngestionAuditPage.tsx`:
  - The listed names come out of Pipeline Heartbeats and Other Pipeline Heartbeats. They go into a collapsed retired table with a neutral "Retired" badge.
  - vps-* rows are left out of the old tables.
  - Source Breakdown gets the caption "Site database tables only - the VPS feeds above are the live source".
- CronAuditPage, Jobs, Apify and the other tabs don't change.

## 3. "Updated" shows when the data is from

- `src/hooks/useListingStats.ts`:
  - Add optional, nullable `retail_pool_built_at`.
  - Add `listingDataTime(data)`, which returns `retail_pool_built_at ?? last_updated`.
  - Use it in `DeskOverview.tsx` (MarketTicker) and `src/pages/ListingsPage.tsx`.
- `TradingDeskPage.tsx`:
  - Work out the newest time across loaded opportunities (`last_scan_at ?? created_at`) and catches (the later of `found_at` and `received_at`).
  - Show "Newest data <relative> · <Sydney time>", or "—" when there's nothing.
  - Drop the request-time label.
- `src/portal/desk/useDeskActivity.ts`: `updatedAt` becomes the newest activity row time (`latest`), and stays null on failure.

## 4. Submit a find

`src/pages/operator/ManualIntakePage.tsx`:
- Remove "Autograb" from SOURCES.
- Change the placeholder to "e.g., Found on Carsales, looks like a strong Prado candidate".

The AutoGrab code on the server stays as it is.

## Other

- `AGENTS.md` gets one line on catchCall (a flagged catch never shows BUY) and one on the VPS heartbeat names and stale limits.
- Then check that the build passes and the tests pass, and look at the desk and the Health and Audit tabs in the browser.

## Technical details

Files changed: `finderMerge.ts`, `TradingDeskPage.tsx`, `DeskOverview.tsx`, `useListingStats.ts`, `ListingsPage.tsx`, `useDeskActivity.ts`, `IngestionHealthContent.tsx`, `IngestionSourceHealthGrid.tsx`, `IngestionAuditPage.tsx`, `ManualIntakePage.tsx`, `AGENTS.md`.

New files: `vpsHeartbeats.ts`, `VpsFeedHeartbeats.tsx`, `server/carbitrage/vps-heartbeats.test.ts`.

Extended: `server/carbitrage/desk-finder-merge.test.ts`.

Nothing changes under supabase/, drizzle/ or db/.
