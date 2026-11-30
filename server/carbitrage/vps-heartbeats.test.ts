import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { feedStates, isRetiredSource, isRetiredCron, type HeartbeatRow } from "../../src/components/operator/vpsHeartbeats.ts";

const now = Date.parse("2026-12-01T00:00:00Z");
const h = 3_600_000;
const row = (name: string, ageH: number, extra: Partial<HeartbeatRow> = {}): HeartbeatRow => ({
  cron_name: name, last_seen_at: new Date(now - ageH * h).toISOString(), last_ok: true, note: "status=ok", rows_inserted: 10, unique_urls: 10, states_failed: 0, ...extra,
});
const stateOf = (rows: HeartbeatRow[], name: string) => feedStates(rows, now).find((e) => e.name === name)!;

describe("VPS feed heartbeats", () => {
  it("lists all 8 expected feeds, waiting with no time when missing", () => {
    const e = feedStates([], now);
    assert.equal(e.length, 8);
    assert.ok(e.every((x) => x.state === "waiting" && x.lastSeenAt === null));
  });
  it("failed beats everything else", () => assert.equal(stateOf([row("vps-finder-grays", 1, { last_ok: false, rows_inserted: 0, unique_urls: 0 })], "vps-finder-grays").state, "failed"));
  it("empty by note or zero counts", () => {
    assert.equal(stateOf([row("vps-finder-grays", 1, { note: "status=empty" })], "vps-finder-grays").state, "empty");
    assert.equal(stateOf([row("vps-finder-grays", 1, { rows_inserted: 0, unique_urls: 0 })], "vps-finder-grays").state, "empty");
  });
  it("memo23 stale after 36h, finders after 12h", () => {
    assert.equal(stateOf([row("vps-memo23-carsales", 30)], "vps-memo23-carsales").state, "ok");
    assert.equal(stateOf([row("vps-memo23-carsales", 37)], "vps-memo23-carsales").state, "stale");
    assert.equal(stateOf([row("vps-finder-pickles", 11)], "vps-finder-pickles").state, "ok");
    assert.equal(stateOf([row("vps-finder-catches-push", 13)], "vps-finder-catches-push").state, "stale");
  });
  it("retired lists keep auto-auctions-ingest and unknown keys live", () => {
    assert.equal(isRetiredSource({ source_key: "auto-auctions-ingest", enabled: true }), false);
    assert.equal(isRetiredSource({ source_key: "brand-new-feed", enabled: true }), false);
    assert.equal(isRetiredSource({ source_key: "slattery", enabled: true }), true);
    assert.equal(isRetiredSource({ source_key: "anything", enabled: false }), true);
    assert.equal(isRetiredCron("run-mandates"), true);
    assert.equal(isRetiredCron("auto-auctions-ingest"), false);
  });
});
