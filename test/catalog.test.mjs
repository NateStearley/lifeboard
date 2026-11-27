import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { CATALOG_ID, CATALOG_PATH, ROOT, buildCatalog, checkMessages, componentNames, parseJsonl, readJson } from "../scripts/lib.mjs";

const create = (components) => [
  { version: "1.0", createSurface: { surfaceId: "t", catalogId: CATALOG_ID, components } },
];

test("committed catalog matches the component folders", () => {
  assert.deepEqual(readJson(CATALOG_PATH), buildCatalog(), "run: npm run build");
});

test("every component example passes the check", () => {
  for (const name of componentNames()) {
    const example = readJson(join(ROOT, "components", name, "example.json"));
    const children = (example.children ?? []).map((id) => ({ id, component: "Clock" }));
    const messages = create([{ ...example, id: "root" }, ...children]);
    assert.deepEqual(checkMessages(messages), [], name);
  }
});

test("example board passes the check", () => {
  const text = readFileSync(join(ROOT, "examples", "morning.jsonl"), "utf8");
  assert.deepEqual(checkMessages(parseJsonl(text)), []);
});

test("check rejects unknown components, bad properties and dangling children", () => {
  const errors = checkMessages(create([
    { id: "root", component: "Board", children: ["a", "missing"] },
    { id: "a", component: "Clock", colour: "red" },
    { id: "b", component: "Nope" },
  ]));
  assert.equal(errors.length, 3, errors.join("\n"));
});
