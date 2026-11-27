import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import {
  CATALOG_ID, CATALOG_PATH, ROOT, SUMMARY_PATH, buildCatalog, catalogSummary,
  checkMessages, componentNames, composeBoard, parseJsonl, readJson, toJsonl,
} from "../scripts/lib.mjs";

const create = (components) => [
  { version: "1.0", createSurface: { surfaceId: "t", catalogId: CATALOG_ID, components } },
];
const layout = readJson(join(ROOT, "layouts", "default.json"));
const live = readJson(join(ROOT, "examples", "live.json"));
const curated = readJson(join(ROOT, "examples", "curated.json"));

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

test("example board is the default layout plus the example data", () => {
  const committed = readFileSync(join(ROOT, "examples", "morning.jsonl"), "utf8");
  assert.equal(committed, toJsonl(composeBoard(layout, live, curated)), "run: npm run example");
  assert.deepEqual(checkMessages(parseJsonl(committed)), []);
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
  const errors = checkMessages(composeBoard(layout, live, bad));
  assert.equal(errors.length, 4, errors.join("\n"));
  assert.ok(errors.some((error) => error.startsWith("/curated/todos")), errors.join("\n"));
});

test("check rejects a size the component does not support", () => {
  const errors = checkMessages(create([
    { id: "root", component: "Board", children: ["c"] },
    { id: "c", component: "Clock", size: "large" },
  ]));
  assert.deepEqual(errors, ['component "c".size: must be one of small, medium']);
});
