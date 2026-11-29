#!/usr/bin/env node
// Display server: serves the built display and the user's board, pushes a
// reload when the board changes, and refreshes the weather every 30 minutes
// (re-arranging the board then, at no model cost). Runs until stopped.
//
//   node scripts/serve.mjs            http://localhost:4317 (LIFEBOARD_PORT)
//
// Listens on this computer only. Set LIFEBOARD_HOST=0.0.0.0 to let a TV on
// your network reach it; anyone on that network can then see the board.
import { createServer } from "node:http";
import { existsSync, mkdirSync, readFileSync, watch } from "node:fs";
import { extname, join, normalize } from "node:path";
import { ROOT } from "./lib.mjs";
import { BOARD_FILE, HOME, PORT, compose, freshLive, read } from "./store.mjs";

const DIST = join(ROOT, "display", "dist");
const HOST = process.env.LIFEBOARD_HOST || "127.0.0.1";
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".svg": "image/svg+xml", ".png": "image/png", ".json": "application/json" };
const clients = new Set();

const server = createServer((req, res) => {
  const path = decodeURIComponent(new URL(req.url, "http://x").pathname);
  if (path === "/health") return res.end("ok");
  if (path === "/board.jsonl") {
    if (!existsSync(BOARD_FILE)) return res.writeHead(404).end();
    res.writeHead(200, { "content-type": "application/jsonl", "cache-control": "no-store" });
    return res.end(readFileSync(BOARD_FILE));
  }
  if (path === "/events") {
    res.writeHead(200, { "content-type": "text/event-stream", "cache-control": "no-store", connection: "keep-alive" });
    res.write("retry: 5000\n\n");
    clients.add(res);
    req.on("close", () => clients.delete(res));
    return;
  }
  const file = normalize(join(DIST, path === "/" ? "index.html" : path));
  if (!file.startsWith(DIST) || !existsSync(file)) return res.writeHead(404).end("Not found");
  res.writeHead(200, { "content-type": TYPES[extname(file)] ?? "application/octet-stream" });
  res.end(readFileSync(file));
});

// Tell open displays to reload the board when board.jsonl is replaced.
mkdirSync(HOME, { recursive: true });
let timer;
watch(HOME, (_, name) => {
  if (name !== "board.jsonl") return;
  clearTimeout(timer);
  timer = setTimeout(() => clients.forEach((res) => res.write("event: board\ndata: {}\n\n")), 200);
});
setInterval(() => clients.forEach((res) => res.write(": keep-alive\n\n")), 25_000);

// Fresh weather, and a re-arranged board, every 30 minutes.
async function refresh() {
  if (!read("settings.json", {}).location) return;
  const { live, problem } = await freshLive();
  if (problem) console.error(problem);
  const { errors } = await compose({ live, save: true });
  if (errors.length) console.error(errors.join("\n"));
}
setInterval(refresh, 30 * 60_000);

server.on("error", (error) => {
  console.error(error.code === "EADDRINUSE" ? `Port ${PORT} is in use; is the display already running?` : error.message);
  process.exit(1);
});
server.listen(PORT, HOST, () => {
  console.log(`Lifeboard display: http://localhost:${PORT} (board in ${HOME})`);
  refresh();
});
