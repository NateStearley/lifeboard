// The user's board on disk, shared by the MCP server and the display server.
// Lives outside the repo (personal data): $LIFEBOARD_HOME, else ~/.lifeboard.
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { ROOT, buildBoard, checkFocus, checkMessages, loadRankers, parseJsonl, readJson, toJsonl } from "./lib.mjs";
import { fetchWeather } from "./weather.mjs";

export const HOME = process.env.LIFEBOARD_HOME || join(homedir(), ".lifeboard");
export const PORT = Number(process.env.LIFEBOARD_PORT || 4317);
const file = (name) => join(HOME, name);
export const BOARD_FILE = file("board.jsonl");

export const CURATED_KEYS = ["alerts", "todos", "reminders", "upcoming", "focus"];
export const LIVE_KEYS = ["agenda", "weather"];
export const LAYOUTS = ["default", "big-clock"];
const WEATHER_MAX_AGE = 30 * 60_000;

export function read(name, fallback) {
  try {
    return JSON.parse(readFileSync(file(name), "utf8"));
  } catch {
    return fallback;
  }
}

export function readText(name) {
  try {
    return readFileSync(file(name), "utf8");
  } catch {
    return "";
  }
}

// Write to a temp file, then rename, so the display never reads half a file.
export function write(name, value) {
  mkdirSync(HOME, { recursive: true });
  const text = typeof value === "string" ? value : JSON.stringify(value, null, 2) + "\n";
  writeFileSync(file(`${name}.tmp`), text);
  renameSync(file(`${name}.tmp`), file(name));
}

export const settings = () => ({ unit: "F", layout: "default", clockFace: "glass", hour12: true, ...read("settings.json", {}) });

// The layout to arrange: the user's custom one, or a shipped one with their
// settings (temperature unit, clock face, 12- or 24-hour) applied.
export function layout(config = settings()) {
  if (config.layout === "custom" && existsSync(file("layout.json"))) return read("layout.json", []);
  const name = LAYOUTS.includes(config.layout) ? config.layout : "default";
  return readJson(join(ROOT, "layouts", `${name}.json`)).map((c) => {
    if (c.component === "Weather") return { ...c, unit: config.unit };
    if (c.component === "Clock") return { ...c, hour12: config.hour12, ...(c.size === "large" && { face: config.clockFace }) };
    return c;
  });
}

function previousOrder() {
  try {
    const components = parseJsonl(readFileSync(BOARD_FILE, "utf8")).flatMap((m) => m.updateComponents?.components ?? []);
    const byId = new Map(components.map((c) => [c.id, c]));
    return byId.get("root")?.children?.map((id) => ({ id, size: byId.get(id)?.size }));
  } catch {
    return undefined;
  }
}

let rankers;

// Builds and checks the board from the given (or saved) data. Writes nothing
// unless `save` is set and the check passes. Returns { errors, report }.
export async function compose({ live = read("live.json", {}), curated = read("curated.json", {}), components = layout(), save = false, now = Date.now() } = {}) {
  rankers ??= await loadRankers();
  const { messages, report } = buildBoard(components, live, curated, { now, rankers, previous: previousOrder() });
  const errors = [...checkFocus(curated.focus, components), ...checkMessages(messages)];
  if (!errors.length && save) {
    write("live.json", live);
    write("curated.json", curated);
    write("board.jsonl", toJsonl(messages));
    write("status.json", { ...read("status.json", {}), composedAt: new Date(now).toISOString(), report });
  }
  return { errors, report };
}

// Refreshes weather if a location is set and the saved forecast is stale.
// Returns the live data (with new weather if it worked) and any problem.
export async function freshLive({ force = false } = {}) {
  const live = read("live.json", {});
  const config = settings();
  if (!config.location) return { live };
  const age = Date.now() - Date.parse(live.weather?.updatedAt ?? 0);
  if (!force && age < WEATHER_MAX_AGE) return { live };
  try {
    return { live: { ...live, weather: await fetchWeather(config.location, config.unit) } };
  } catch (error) {
    return { live, problem: `Weather not updated: ${error.message}` };
  }
}

export const reportLines = (report = []) =>
  report.map(({ id, size, score, why, pinned }) => `${id}: ${size ?? "left out"} (${score}${pinned ? ", pinned" : why ? `, ${why}` : ""})`).join("\n");
