import test from "node:test";
import assert from "node:assert/strict";
import { join } from "node:path";
import { ROOT, buildBoard, checkFocus, loadRankers, readJson } from "../scripts/lib.mjs";

const layout = readJson(join(ROOT, "layouts", "default.json"));
const live = readJson(join(ROOT, "examples", "live.json"));
const curated = readJson(join(ROOT, "examples", "curated.json"));
const rankers = await loadRankers();
const NOW = "2026-11-30T07:00:00-06:00";

const arrange = (curatedData = curated, liveData = live, options = {}) => {
  const { report, messages } = buildBoard(layout, liveData, curatedData, { now: NOW, rankers, ...options });
  return { report, sizes: Object.fromEntries(report.map((w) => [w.id, w.size])), order: report.map((w) => w.id), messages };
};
const dry = { ...live, weather: { ...live.weather, icon: "cloudy", hourly: live.weather.hourly.map((h) => ({ ...h, icon: "cloudy", precipitation: 0 })) } };
const warning = (title) => ({ severity: "warning", title, message: "x", expiresAt: "2026-11-30T12:00:00-06:00" });

test("snow today shows the hourly forecast; a plain day keeps weather small", () => {
  assert.equal(arrange().sizes.weather, "large");
  assert.equal(arrange({ ...curated, alerts: [] }, dry).sizes.weather, "small");
});

test("a warning puts alerts first; no alerts sends them to the end", () => {
  assert.equal(arrange().order[0], "alerts");
  assert.equal(arrange({ ...curated, alerts: [] }, dry).order.at(-1), "alerts");
});

test("three or more warnings get the banner", () => {
  const { sizes } = arrange({ ...curated, alerts: [warning("A"), warning("B"), warning("C")] }, dry);
  assert.equal(sizes.alerts, "banner");
});

test("expired alerts don't count", () => {
  const old = { ...warning("Old"), expiresAt: "2026-11-30T06:00:00-06:00" };
  assert.equal(arrange({ ...curated, alerts: [old] }, dry).report.find((w) => w.id === "alerts").score, 5);
});

test("a busy day gets the large agenda", () => {
  const start = (h) => `2026-11-30T${h}:00:00-06:00`;
  const busy = { ...dry, agenda: ["09", "10", "12", "14", "16"].map((h) => ({ title: `Meeting ${h}`, start: start(h) })) };
  assert.equal(arrange({ ...curated, alerts: [] }, busy).sizes.agenda, "large");
});

test("the agent's focus hints change rank and size", () => {
  const hinted = arrange({ ...curated, focus: [{ id: "upcoming", boost: 50, size: "medium", why: "Pack tonight" }] });
  const upcoming = hinted.report.find((w) => w.id === "upcoming");
  assert.equal(upcoming.score, 80);
  assert.equal(upcoming.size, "medium");
  assert.equal(upcoming.why, "Pack tonight");
});

test("bad focus hints are rejected", () => {
  const errors = checkFocus([{ id: "nope" }, { id: "weather", boost: 99 }, { id: "alerts", size: "small" }], layout);
  assert.equal(errors.length, 3, errors.join("\n"));
});

test("a size set in the layout is pinned", () => {
  assert.equal(arrange().report.find((w) => w.id === "clock").pinned, true);
  assert.equal(arrange().sizes.clock, "small");
});

test("every widget fits, even when all of them want the most room", () => {
  const all = ["alerts", "weather", "agenda", "todos", "reminders", "upcoming"].map((id) => ({ id, size: id === "alerts" ? "banner" : id === "reminders" ? "medium" : "large" }));
  const { report } = arrange({ ...curated, focus: all });
  assert.ok(report.every((w) => w.size), JSON.stringify(report));
});

test("widgets keep their places unless a size changes", () => {
  const first = arrange().report;
  const shuffled = [...first].reverse().map(({ id, size }) => ({ id, size }));
  assert.deepEqual(arrange(curated, live, { previous: shuffled }).order, shuffled.map((w) => w.id));
  const resized = shuffled.map((w) => (w.id === "weather" ? { ...w, size: "small" } : w));
  assert.deepEqual(arrange(curated, live, { previous: resized }).order, first.map((w) => w.id));
});
