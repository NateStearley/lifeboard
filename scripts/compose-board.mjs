// Builds board/board.jsonl from a layout plus data files, then checks it.
// Code ranks the widgets and picks their sizes and order; the agent writes only
// board/curated.json (data plus optional focus hints), which keeps its output
// small. Prints one line per widget saying what it got and why.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { parseArgs } from "node:util";
import { ROOT, buildBoard, checkFocus, checkMessages, loadRankers, parseJsonl, toJsonl } from "./lib.mjs";

const { values: options } = parseArgs({
  options: {
    layout: { type: "string" },
    live: { type: "string", default: "board/live.json" },
    curated: { type: "string", default: "board/curated.json" },
    out: { type: "string", default: "board/board.jsonl" },
    now: { type: "string" },
  },
});
const layoutPath = options.layout ?? (existsSync("board/layout.json") ? "board/layout.json" : join(ROOT, "layouts", "default.json"));

function load(path, fallback) {
  if (!existsSync(path)) return fallback;
  try {
    return JSON.parse(readFileSync(path, "utf8"));
  } catch (error) {
    console.error(`${path}: ${error.message}`);
    process.exit(1);
  }
}

// The board this replaces, so widgets keep their places unless a size changed.
function previousOrder(path) {
  try {
    const components = parseJsonl(readFileSync(path, "utf8")).flatMap((m) => m.updateComponents?.components ?? []);
    const byId = new Map(components.map((c) => [c.id, c]));
    return byId.get("root")?.children?.map((id) => ({ id, size: byId.get(id)?.size }));
  } catch {
    return undefined;
  }
}

const layout = load(layoutPath, []);
const curated = load(options.curated, {});
const { messages, report } = buildBoard(layout, load(options.live, {}), curated, {
  now: options.now ?? Date.now(),
  rankers: await loadRankers(),
  previous: previousOrder(options.out),
});
const errors = [...checkFocus(curated.focus, layout), ...checkMessages(messages)];
if (errors.length) {
  console.error(errors.join("\n"));
  process.exit(1);
}
mkdirSync(dirname(options.out), { recursive: true });
writeFileSync(options.out, toJsonl(messages));
for (const { id, size, score, why, pinned } of report) {
  console.log(`${id.padEnd(12)} ${(size ?? "left out").padEnd(9)} ${String(score).padStart(3)}  ${pinned ? "pinned" : why ?? ""}`);
}
console.log(`OK: wrote ${options.out}`);
