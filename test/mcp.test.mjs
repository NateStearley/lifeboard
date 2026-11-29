import test from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createInterface } from "node:readline";
import { ROOT, readJson } from "../scripts/lib.mjs";

// Talks to the real server over stdio, with the board in a temp folder and no
// location set, so nothing goes to the network.
function startServer() {
  const home = mkdtempSync(join(tmpdir(), "lifeboard-"));
  const child = spawn(process.execPath, [join(ROOT, "mcp", "server.mjs")], { env: { ...process.env, LIFEBOARD_HOME: home, LIFEBOARD_PORT: "1" } });
  const waiting = new Map();
  createInterface({ input: child.stdout }).on("line", (line) => {
    const message = JSON.parse(line);
    waiting.get(message.id)?.(message);
  });
  let next = 1;
  const request = (method, params) => new Promise((resolve) => {
    const id = next++;
    waiting.set(id, resolve);
    child.stdin.write(JSON.stringify({ jsonrpc: "2.0", id, method, params }) + "\n");
  });
  const call = async (name, args = {}) => (await request("tools/call", { name, arguments: args })).result;
  const stop = () => { child.kill(); rmSync(home, { recursive: true, force: true }); };
  return { home, request, call, stop };
}

test("MCP server lists the board tools", async () => {
  const server = startServer();
  try {
    const init = await server.request("initialize", { protocolVersion: "2025-06-18", capabilities: {}, clientInfo: { name: "test", version: "0" } });
    assert.equal(init.result.serverInfo.name, "lifeboard");
    const { result } = await server.request("tools/list");
    assert.deepEqual(result.tools.map((t) => t.name), ["get_board", "update_board", "set_preferences", "configure", "open_display"]);
  } finally {
    server.stop();
  }
});

test("update_board saves a checked board and reports the ranking", async () => {
  const server = startServer();
  try {
    const live = readJson(join(ROOT, "examples", "live.json"));
    const curated = readJson(join(ROOT, "examples", "curated.json"));
    const result = await server.call("update_board", { ...curated, agenda: live.agenda, weather: live.weather });
    assert.ok(!result.isError, result.content[0].text);
    assert.match(result.content[0].text, /weather: (large|medium|small)/);
    const board = readFileSync(join(server.home, "board.jsonl"), "utf8");
    assert.match(board, /"Send rent"/);

    const status = (await server.call("get_board")).content[0].text;
    assert.match(status, /todos: 2 items/);
    assert.match(status, /Ranking now:/);
  } finally {
    server.stop();
  }
});

test("update_board saves nothing when the data is wrong", async () => {
  const server = startServer();
  try {
    const result = await server.call("update_board", { todos: [{ label: "x", done: false }], focus: [{ id: "nope" }] });
    assert.equal(result.isError, true);
    assert.match(result.content[0].text, /Nothing saved/);
    assert.throws(() => readFileSync(join(server.home, "curated.json")));
  } finally {
    server.stop();
  }
});

test("preferences are kept short", async () => {
  const server = startServer();
  try {
    assert.ok(!(await server.call("set_preferences", { text: "Weather only when it's bad\nTodos big" })).isError);
    assert.equal((await server.call("set_preferences", { text: Array(16).fill("x").join("\n") })).isError, true);
    assert.match((await server.call("get_board")).content[0].text, /Weather only when it's bad/);
  } finally {
    server.stop();
  }
});
