import assert from "node:assert/strict";
import test from "node:test";
import { DESK_POLL_MS, deskExamplesAllowed, deskLanding, mergeDeskEvents, safeDeskCarUrl } from "../../src/portal/desk-model.ts";

test("activity polls every 60 seconds", () => assert.equal(DESK_POLL_MS, 60_000));
test("examples never appear on live domains, even in development mode", () => {
  for (const host of ["carbitrage.com.au", "www.carbitrage.com.au", "ooglemate-auction-edge.lovable.app"]) assert.equal(deskExamplesAllowed(host, true), false);
});
test("examples require both a known preview host and preview mode", () => {
  assert.equal(deskExamplesAllowed("localhost", true), true);
  assert.equal(deskExamplesAllowed("localhost", false), false);
  assert.equal(deskExamplesAllowed("id-preview-1--92b962ba-8cbd-4e77-b734-dd01c5a9be50.lovable.app", true), true);
  assert.equal(deskExamplesAllowed("unknown.example", true), false);
});
test("only the default dealer landing changes; buyer and explicit links are unchanged", () => {
  assert.equal(deskLanding("/portal/login", "/portal/wholesale/start", null), true);
  assert.equal(deskLanding("/portal/login", "/portal/buyer-view", null), false);
  assert.equal(deskLanding("/portal/login", "/portal/wholesale/start", "/portal/wholesale/start"), false);
  assert.equal(deskLanding("/portal/desk", "/portal/wholesale/start", null), false);
});
test("incremental activity is deduplicated and newest first", () => {
  const old = { id: "old", at: "2026-11-21T01:00:00Z", text: "Old" };
  const fresh = { id: "new", at: "2026-11-21T02:00:00Z", text: "New" };
  assert.deepEqual(mergeDeskEvents([old], [old, fresh]), [fresh, old]);
});
test("car links reject executable protocols", () => {
  assert.equal(safeDeskCarUrl("javascript:alert(1)"), null);
  assert.equal(safeDeskCarUrl("/portal/finds/car-123"), "/portal/finds/car-123");
  assert.equal(safeDeskCarUrl("https://example.com/car"), "https://example.com/car");
});