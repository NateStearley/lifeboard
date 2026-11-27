import { readFileSync } from "node:fs";
import { checkMessages, parseJsonl } from "./lib.mjs";

const file = process.argv[2];
if (!file) {
  console.error("Usage: node scripts/check-board.mjs <board.jsonl>");
  process.exit(2);
}
let errors;
try {
  errors = checkMessages(parseJsonl(readFileSync(file, "utf8")));
} catch (error) {
  errors = [error.message];
}
if (errors.length) {
  console.error(errors.join("\n"));
  process.exit(1);
}
console.log("Board passes the structural check.");
