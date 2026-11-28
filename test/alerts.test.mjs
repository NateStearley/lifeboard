import test from "node:test";
import assert from "node:assert/strict";
import { msUntilNextPage, visibleAlerts } from "../display/alerts.mjs";

const alert = (title, expiresAt) => ({ severity: "info", title, ...(expiresAt && { expiresAt }) });
const three = [alert("A"), alert("B"), alert("C")];
const titles = (result) => result.alerts.map((a) => a.title);

test("medium shows one alert at a time and cycles in order", () => {
  const at = (seconds) => titles(visibleAlerts(three, { now: seconds * 1000 }));
  assert.deepEqual([at(0), at(9), at(10), at(25), at(30)], [["A"], ["A"], ["B"], ["C"], ["A"]]);
  assert.equal(visibleAlerts(three, { now: 0 }).pages, 3);
});

test("banner shows pairs", () => {
  const at = (seconds) => titles(visibleAlerts(three, { size: "banner", cycleSeconds: 20, now: seconds * 1000 }));
  assert.deepEqual([at(0), at(20), at(40)], [["A", "B"], ["C"], ["A", "B"]]);
});

test("one alert, or none, does not cycle", () => {
  assert.deepEqual(visibleAlerts([alert("A")], { now: 12_345_000 }), { alerts: [alert("A")], groups: [[alert("A")]], page: 0, pages: 1 });
  assert.deepEqual(visibleAlerts([], { now: 5 }), { alerts: [], groups: [], page: 0, pages: 1 });
});

test("expired alerts drop out of the cycle", () => {
  const now = Date.parse("2026-11-30T10:00:00-06:00");
  const result = visibleAlerts([alert("Old", "2026-11-30T09:45:00-06:00"), alert("New")], { now });
  assert.deepEqual(titles(result), ["New"]);
  assert.equal(result.pages, 1);
});

test("next page timing", () => {
  assert.equal(msUntilNextPage(10, 23_500), 6_500);
  assert.equal(msUntilNextPage(10, 30_000), 10_000);
});
