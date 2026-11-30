import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { catchCall, catchToDeskRow, mergeCatches, normaliseAdUrl, pageLiveCatches, type LiveCatch } from "../../src/components/trading-desk/finderMerge.ts";

const now = Date.parse("2026-11-30T10:00:00Z");
const day = 86_400_000;
const c = (id: string, url: string | null, ageDays: number, extra: Partial<LiveCatch> = {}): LiveCatch => ({
  catch_id: id, found_at: new Date(now - ageDays * day).toISOString(), source: "pickles", url, year: 2021, make: "Toyota", model: "Hilux",
  badge: "SR5", km: 80000, ask: 30000, gap_dollars: 2400, gap_pct: 8.1, closes_at: "2026-12-01T09:00:00Z", status: "live", ...extra,
});

describe("finder catches on the Trading Desk", () => {
  it("normalises host case, query, hash and trailing slash", () => {
    assert.equal(normaliseAdUrl("  https://WWW.Pickles.com.au/lot/123/?utm=x#a "), "www.pickles.com.au/lot/123");
    assert.equal(normaliseAdUrl("not a url"), null);
    assert.equal(normaliseAdUrl(""), null);
  });
  it("maps a catch to a neutral read-only row without inventing scores", () => {
    const r = catchToDeskRow(c("a", "https://x.com/1", 1));
    assert.equal(r.id, "catch:a"); assert.equal(r.tier, "CAUGHT"); assert.equal(r.status, "new"); assert.equal(r.origin, "finder");
    assert.equal(r.variant, "SR5"); assert.equal(r.asking_price, 30000); assert.equal(r.floor_gap, 2400); assert.equal(r.floor_gap_pct, 8.1);
    assert.equal(r.auction_datetime, "2026-12-01T09:00:00Z"); assert.equal(r.is_starred, false);
    assert.equal(r.best_account_id, null); assert.equal(r.best_under_buy, null); assert.equal(r.anchor_sale_id, null);
  });
  it("drops catches already on the desk and repeat catches by normalised url", () => {
    const desk = [{ source_url: "https://x.com/1/" }];
    const rows = mergeCatches(desk, [c("a", "https://X.com/1?q=1", 1), c("b", "https://x.com/2", 2), c("c", "https://x.com/2/", 1), c("d", null, 1), c("e", null, 1)]);
    assert.deepEqual(rows.map((r) => r.id), ["catch:c", "catch:d", "catch:e"]);
  });
  it("stops paging on a short page", async () => {
    const calls: number[] = [];
    const rows = await pageLiveCatches(async (p) => { calls.push(p); return { rows: p === 0 ? Array.from({ length: 50 }, (_, i) => c(`p0-${i}`, null, 1)) : [c("last", null, 1)] }; }, now);
    assert.deepEqual(calls, [0, 1]); assert.equal(rows.length, 51);
  });
  it("stops when a page ends older than 7 days and drops the old rows", async () => {
    const calls: number[] = [];
    const rows = await pageLiveCatches(async (p) => { calls.push(p); return { rows: Array.from({ length: 50 }, (_, i) => c(`${i}`, null, i < 10 ? 1 : 8)) }; }, now);
    assert.deepEqual(calls, [0]); assert.equal(rows.length, 10);
  });
  it("stops at 20 pages", async () => {
    let n = 0;
    await pageLiveCatches(async () => { n++; return { rows: Array.from({ length: 50 }, (_, i) => c(`${i}`, null, 1)) }; }, now);
    assert.equal(n, 20);
  });
});

describe("catchCall", () => {
  const k = (extra: Partial<LiveCatch>) => c("k", "https://x.com/k", 1, { comp_count: 10, engine_confidence: "high", check_this: false, floor_basis: "exact_year", ...extra });
  it("$9 Grays bid -> PASS, bid not price", () => assert.deepEqual([catchCall(k({ source: "grays", ask: 9, floor: 11190 })).decision, catchCall(k({ source: "grays", ask: 9, floor: 11190 })).flag], ["PASS", "bid_not_price"]));
  it("Slattery cheap bid -> WATCH, never BUY", () => { const r = catchCall(k({ source: "slattery", ask: 19200, floor: 28990, comp_count: 256 })); assert.equal(r.decision, "WATCH"); assert.equal(r.flag, "bid_not_price"); });
  it("memo23 dealer without floor -> no_floor", () => { const r = catchCall(k({ source: "memo23", seller_type: "dealer", floor: null, floor_basis: "no_floor", ask: 20000 })); assert.equal(r.decision, null); assert.equal(r.flag, "no_floor"); });
  it("Carsales dealer solid evidence -> BUY", () => assert.equal(catchCall(k({ source: "carsales", seller_type: "dealer", ask: 20888, floor: 25000 })).decision, "BUY"));
  it("same with check_this -> WATCH", () => assert.equal(catchCall(k({ source: "carsales", seller_type: "dealer", ask: 20888, floor: 25000, check_this: true })).decision, "WATCH"));
  it("Pickles Ranger small gap -> PASS", () => assert.equal(catchCall(k({ source: "pickles", ask: 23651, floor: 24950 })).decision, "PASS"));
  it("retail under $10k -> PASS", () => assert.equal(catchCall(k({ source: "carsales", seller_type: "private", ask: 9500, floor: 15000 })).decision, "PASS"));
  it("floor 90k ask 86k -> PASS (needs $7.2k)", () => assert.equal(catchCall(k({ source: "carsales", seller_type: "dealer", ask: 86000, floor: 90000 })).decision, "PASS"));
  it("missing ask -> No price", () => { const r = catchCall(k({ source: "carsales", seller_type: "dealer", ask: null, floor: 25000 })); assert.equal(r.decision, null); assert.equal(r.reason, "No price"); });
  it("desk row carries floor, comps, state and alert", () => {
    const r = catchToDeskRow(k({ floor: 25000, state: "VIC", alerted_to: "mackay" }));
    assert.equal(r.catch_floor, 25000); assert.equal(r.catch_comp_count, 10); assert.equal(r.catch_state, "VIC"); assert.equal(r.catch_alerted_to, "mackay");
    assert.equal(r.tier, "CAUGHT"); assert.equal(r.best_expected_margin, null);
  });
});
