// Builds board/board.jsonl from a fixed layout plus data files, then checks it.
// The agent writes only board/curated.json, which keeps its output small.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { parseArgs } from "node:util";
import { ROOT, checkMessages, composeBoard, toJsonl } from "./lib.mjs";

const { values: options } = parseArgs({
  options: {
    layout: { type: "string" },
    live: { type: "string", default: "board/live.json" },
    curated: { type: "string", default: "board/curated.json" },
    out: { type: "string", default: "board/board.jsonl" },
  },
});
const layout = options.layout ?? (existsSync("board/layout.json") ? "board/layout.json" : join(ROOT, "layouts", "default.json"));

function load(path, fallback) {
  if (!existsSync(path)) return fallback;
  try {
    return JSON.parse(readFileSync(path, "utf8"));
  } catch (error) {
    console.error(`${path}: ${error.message}`);
    process.exit(1);
  }
}

const messages = composeBoard(load(layout, []), load(options.live, {}), load(options.curated, {}));
const errors = checkMessages(messages);
if (errors.length) {
  console.error(errors.join("\n"));
  process.exit(1);
}
mkdirSync(dirname(options.out), { recursive: true });
writeFileSync(options.out, toJsonl(messages));
console.log(`OK: wrote ${options.out}`);
