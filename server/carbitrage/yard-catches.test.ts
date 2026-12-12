import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { handleDesk, type DeskStore } from "../../supabase/functions/operator-desk/scope.ts";
import { catchYardAccountId as serverYard } from "../../supabase/functions/_shared/catchYard.ts";
import { catchToDeskRow, catchYardAccountId as clientYard, type LiveCatch } from "../../src/components/trading-desk/finderMerge.ts";

const MT = "d24da4ea-f500-47fd-9b66-d2c9aa2d3f51";
const AJH = "8140eae1-2c36-40b6-a358-4f5ed05bbbcf";
const SHED = "a2aec451-3b68-47f1-aaa8-ce7ef470b30d";
const ALL = [{ id: MT, display_name: "Mackay Traders" }, { id: AJH, display_name: "AJH Auto Traders" }, { id: SHED, display_name: "The Wholesale Shed" }];
const now = new Date("2026-12-12T04:00:00Z");
const ago = (d: number) => new Date(now.getTime() - d * 86400000).toISOString();
const CATCHES = [
  { catch_id: "m1", found_at: ago(1), source: "carsales", alerted_to: "Macka/Vassy", status: "live" },
  { catch_id: "m2", found_at: ago(2), source: "gumtree", alerted_to: "Macka (Carby)", status: "live" },
  { catch_id: "v1", found_at: ago(1), source: "carsales", alerted_to: "Vassy", status: "live" },
  { catch_id: "s1", found_at: ago(1), source: "pickles", alerted_to: "The Wholesale Shed", status: "live" },
  { catch_id: "u1", found_at: ago(1), source: "memo23", alerted_to: null, status: "live" },
  { catch_id: "x1", found_at: ago(1), source: "carsales", alerted_to: "someone else", status: "live" },
  { catch_id: "old", found_at: ago(9), source: "carsales", alerted_to: "Macka/Vassy", status: "live" },
];

function deps(opts: { owner?: boolean; yards?: string[]; roles?: string[] }) {
  const calls: any[] = [];
  const store = {
    isOwner: async () => !!opts.owner,
    yardAccounts: async () => opts.yards ?? [],
    accounts: async (ids: string[] | null) => (ids === null ? ALL : ALL.filter((a) => ids.includes(a.id))),
    listCatches: async (q: any) => { calls.push(q); return { rows: CATCHES.slice(q.offset, q.offset + q.limit), total: CATCHES.length }; },
  } as unknown as DeskStore;
  return {
    calls,
    d: {
      verify: async () => ({ payload: { sub: "11111111-1111-1111-1111-111111111111", exp: 9_999_999_999 } }),
      memberships: async () => (opts.roles ?? ["owner"]).map((role) => ({ dealership_id: "d1", role })),
      store, now: () => now,
    },
  };
}
const ids = (r: any) => r.rows.map((x: any) => x.catch_id).sort();

describe("operator-desk yard_catches", () => {
  it("Mackay Traders' yard owner gets only Mackay catches (Macka and Vassy tags), tagged with the yard", async () => {
    const { d, calls } = deps({ yards: [MT] });
    const r: any = await handleDesk("a.b.c", { action: "yard_catches" }, d);
    assert.deepEqual(ids(r), ["m1", "m2", "v1"]);
    assert.ok(r.rows.every((x: any) => x.yard_account_id === MT));
    assert.deepEqual(calls[0], { offset: 0, limit: 50, source: null, status: "live" });
  });
  it("another yard never sees Mackay catches, untagged catches or unknown tags", async () => {
    assert.deepEqual(ids(await handleDesk("a.b.c", { action: "yard_catches" }, deps({ yards: [SHED] }).d)), ["s1"]);
    assert.deepEqual(ids(await handleDesk("a.b.c", { action: "yard_catches" }, deps({ yards: [AJH] }).d)), []);
  });
  it("ignores any yard the browser names", async () => {
    assert.deepEqual(ids(await handleDesk("a.b.c", { action: "yard_catches", account_id: MT, yard: MT }, deps({ yards: [AJH] }).d)), []);
  });
  it("refuses logins with no linked yard, and non-owner roles", async () => {
    await assert.rejects(handleDesk("a.b.c", { action: "yard_catches" }, deps({ yards: [] }).d), (e: any) => e.status === 403);
    await assert.rejects(handleDesk("a.b.c", { action: "yard_catches" }, deps({ yards: [MT], roles: ["staff"] }).d), (e: any) => e.status === 403);
  });
  it("the owner record gets every tagged catch but still no untagged ones", async () => {
    assert.deepEqual(ids(await handleDesk("a.b.c", { action: "yard_catches" }, deps({ owner: true }).d)), ["m1", "m2", "s1", "v1"]);
  });
  it("caught_list stays owner-only", async () => {
    await assert.rejects(handleDesk("a.b.c", { action: "caught_list" }, deps({ yards: [MT] }).d), (e: any) => e.status === 403);
  });
});

describe("yard tag rule: server and desk copies agree", () => {
  it("same answer for every tag", () => {
    for (const t of ["Macka/Vassy", "Macka (Carby)", "Vassy", "mackay", "The Wholesale Shed", "AJH Auto Traders", "someone else", "", null]) {
      assert.equal(clientYard({ alerted_to: t }, ALL), serverYard({ alerted_to: t }, ALL), String(t));
    }
  });
  it("a server-set yard wins over the local match", () => {
    const c = { catch_id: "a", found_at: ago(1), source: "carsales", url: null, year: 2020, make: "Toyota", model: "Hilux", badge: null, km: 1, ask: 1, gap_dollars: null, gap_pct: null, closes_at: null, alerted_to: "Macka/Vassy", yard_account_id: SHED } as LiveCatch;
    assert.equal(catchToDeskRow(c, ALL).catch_account_id, SHED);
    assert.equal(catchToDeskRow({ ...c, yard_account_id: undefined }, ALL).catch_account_id, MT);
  });
});