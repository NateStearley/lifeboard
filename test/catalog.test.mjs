import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import {
  CATALOG_ID, CATALOG_PATH, ROOT, SUMMARY_PATH, buildCatalog, catalogSummary,
  buildBoard, checkMessages, componentNames, composeBoard, loadRankers, parseJsonl, placeBoard, readJson, toJsonl, weatherAlerts,
} from "../scripts/lib.mjs";

const create = (components) => [
  { version: "1.0", createSurface: { surfaceId: "t", catalogId: CATALOG_ID, components } },
];
const layout = readJson(join(ROOT, "layouts", "default.json"));
const live = readJson(join(ROOT, "examples", "live.json"));
const curated = readJson(join(ROOT, "examples", "curated.json"));
const rankers = await loadRankers();
const NOW = "2026-11-30T07:00:00-06:00";
const board = (components, liveData = live, curatedData = curated, now = NOW) =>
  buildBoard(components, liveData, curatedData, { now, rankers }).messages;

test("committed catalog and summary match the component folders", () => {
  assert.deepEqual(readJson(CATALOG_PATH), buildCatalog(), "run: npm run build");
  assert.equal(readFileSync(SUMMARY_PATH, "utf8"), catalogSummary(), "run: npm run build");
});

test("every component example passes the check", () => {
  for (const name of componentNames()) {
    const example = readJson(join(ROOT, "components", name, "example.json"));
    const children = (example.children ?? []).map((id) => ({ id, component: "Clock" }));
    assert.deepEqual(checkMessages(create([{ ...example, id: "root" }, ...children])), [], name);
  }
});

test("example boards are the layouts plus the example data", () => {
  const cases = [
    ["morning.jsonl", layout, live, curated, NOW],
    ["big-clock.jsonl", readJson(join(ROOT, "layouts", "big-clock.json")), live, curated, NOW],
    ["quiet.jsonl", layout, readJson(join(ROOT, "examples", "quiet", "live.json")), readJson(join(ROOT, "examples", "quiet", "curated.json")), "2026-12-05T08:00:00-06:00"],
  ];
  for (const [file, components, liveData, curatedData, now] of cases) {
    const committed = readFileSync(join(ROOT, "examples", file), "utf8");
    assert.equal(committed, toJsonl(board(components, liveData, curatedData, now)), `${file}: run npm run example`);
    assert.deepEqual(checkMessages(parseJsonl(committed)), [], file);
  }
});

test("check rejects unknown components, bad properties and dangling children", () => {
  const errors = checkMessages(create([
    { id: "root", component: "Board", children: ["a", "missing"] },
    { id: "a", component: "Clock", colour: "red" },
    { id: "b", component: "Nope" },
  ]));
  assert.equal(errors.length, 3, errors.join("\n"));
});

test("check rejects badly shaped data reached through bindings", () => {
  const bad = {
    alerts: [{ severity: "loud", title: "x" }, { severity: "info", title: "y" }, { severity: "info", title: "z" }],
    todos: [{ done: false }],
    reminders: "soon",
  };
  const errors = checkMessages(board(layout, live, bad));
  assert.equal(errors.length, 3, errors.join("\n"));
  assert.ok(errors.some((error) => error.startsWith("/curated/todos")), errors.join("\n"));
});

test("check rejects a size the component does not support", () => {
  const errors = checkMessages(create([
    { id: "root", component: "Board", children: ["c"] },
    { id: "c", component: "Clock", size: "banner" },
  ]));
  assert.deepEqual(errors, ['component "c".size: must be one of small, medium, large']);
});

test("every layout fits the screen and passes the check with the example data", () => {
  for (const name of readdirSync(join(ROOT, "layouts"))) {
    const components = readJson(join(ROOT, "layouts", name));
    assert.deepEqual(checkMessages(board(components)), [], name);
  }
});

test("check rejects an unknown weather icon, inline or bound", () => {
  const bad = { ...live, weather: { ...live.weather, icon: "sunny", hourly: [{ ...live.weather.hourly[0], icon: "tornado" }] } };
  const errors = checkMessages(board(layout, bad, curated));
  assert.equal(errors.length, 2, errors.join("\n"));
});

test("arranged default layout fills the screen exactly", () => {
  const components = board(layout).at(-1).updateComponents.components;
  const byId = new Map(components.map((component) => [component.id, component]));
  const { placed, overflow } = placeBoard(components[0].children.map((id) => byId.get(id)));
  assert.deepEqual(overflow, []);
  assert.equal(placed.reduce((cells, widget) => cells + widget.width * widget.height, 0), 12);
});

test("check rejects a board that does not fit on one screen", () => {
  const errors = checkMessages(create([
    { id: "root", component: "Board", children: ["a", "b", "c"] },
    { id: "a", component: "Agenda", size: "large", events: [] },
    { id: "b", component: "TodoList", size: "large", items: [] },
    { id: "c", component: "UpcomingEvents", size: "large", events: [] },
  ]));
  assert.equal(errors.length, 1, errors.join("\n"));
  assert.match(errors[0], /"c" does not fit/);
});

test("rain or snow later today becomes an alert, most severe kind first", () => {
  const hour = (time, icon, precipitation) => ({ time: `2026-11-30T${time}:00:00-06:00`, temperature: 30, icon, precipitation });
  assert.deepEqual(weatherAlerts({ hourly: [hour("09", "cloudy", 10), hour("10", "clear", 0)] }), []);
  assert.deepEqual(weatherAlerts({ hourly: [hour("09", "rain", 20)] }), [], "low chance is ignored");
  const [alert] = weatherAlerts({ hourly: [hour("15", "rain", 50), hour("16", "snow", 80), hour("17", "cloudy", 10)] });
  assert.equal(alert.title, "Snow today");
  assert.equal(alert.severity, "warning");
  assert.equal(alert.message, "From 3 pm to 5 pm, up to 80% chance.");
  const tomorrow = weatherAlerts({ hourly: [hour("23", "clear", 0), { ...hour("23", "snow", 90), time: "2026-12-01T01:00:00-06:00" }] });
  assert.deepEqual(tomorrow, [], "only today counts");
});

test("example board shows the agent's alert and the snow alert", () => {
  const [, data] = board(layout);
  assert.deepEqual(data.updateDataModel.value.alerts.map((alert) => alert.title), ["Standup moved", "Snow today"]);
});
