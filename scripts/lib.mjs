// Shared helpers. No dependencies, so the scaffold runs on a bare Node install.
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

export const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
export const CATALOG_ID = "https://github.com/NateStearley/lifeboard/catalog/v1";
export const CATALOG_PATH = join(ROOT, "catalog", "catalog.json");
export const SUMMARY_PATH = join(ROOT, "catalog", "summary.md");
export const SURFACE_ID = "lifeboard";
const PAYLOADS = ["createSurface", "updateComponents", "updateDataModel", "deleteSurface"];
const NAME = /^[\p{ID_Start}_][\p{ID_Continue}]*$/u;

export const readJson = (path) => JSON.parse(readFileSync(path, "utf8"));

export function componentNames() {
  return readdirSync(join(ROOT, "components"), { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name)
    .sort();
}

export function buildCatalog() {
  const components = {};
  for (const name of componentNames()) {
    const schema = readJson(join(ROOT, "components", name, "schema.json"));
    if (!NAME.test(name) || name === "Surface") throw new Error(`${name}: invalid component name`);
    if (schema.properties?.component?.const !== name) {
      throw new Error(`${name}: properties.component.const must equal the folder name`);
    }
    if (!schema.required?.includes("component")) throw new Error(`${name}: "component" must be required`);
    components[name] = schema;
  }
  return {
    $schema: "https://json-schema.org/draft/2020-12/schema",
    $id: CATALOG_ID,
    catalogId: CATALOG_ID,
    protocolVersion: "1.0",
    title: "Lifeboard catalog",
    description: "Components for a glanceable personal dashboard.",
    components,
    $defs: {
      anyComponent: {
        oneOf: Object.keys(components).map((name) => ({ $ref: `#/components/${name}` })),
        discriminator: { propertyName: "component" },
      },
      anyFunction: { not: {} },
    },
  };
}

// --- Compact summary: what the agent reads instead of the full JSON Schema ---

const REF_NAMES = { DynamicString: "text", DynamicNumber: "number", DynamicBoolean: "bool", ChildList: "ids", Child: "id" };

function describe(schema) {
  if (schema.$ref) {
    const name = schema.$ref.split("/").pop();
    return name === "DataBinding" ? null : REF_NAMES[name] ?? name;
  }
  if (schema.enum) return schema.enum.join("|") + (schema.default !== undefined ? ` (default ${schema.default})` : "");
  if (schema.oneOf) return schema.oneOf.map(describe).filter(Boolean).join(" or ");
  if (schema.type === "array") return `[${describe(schema.items)}]`;
  if (schema.type === "object") return `{${fields(schema)}}`;
  if (schema.format) return schema.format;
  return { boolean: "bool", integer: "int", string: "text" }[schema.type] ?? schema.type;
}

function fields(schema) {
  const required = new Set(schema.required ?? []);
  return Object.entries(schema.properties ?? {})
    .filter(([key]) => key !== "component")
    .map(([key, value]) => {
      const fallback = value.default !== undefined && !value.enum ? ` (default ${value.default})` : "";
      return `${key}${required.has(key) ? "*" : ""}: ${describe(value)}${fallback}`;
    })
    .join(", ");
}

export function catalogSummary(catalog = buildCatalog()) {
  const lines = [
    "# Lifeboard components",
    "",
    'Generated from catalog.json. `*` = required. Text, number and list values may instead be a binding: `{"@path": "/curated/..."}`.',
    "",
    ...Object.entries(catalog.components).map(([name, schema]) => `- **${name}**(${fields(schema)}): ${schema.description}`),
  ];
  return lines.join("\n") + "\n";
}

// --- Board composition: fixed layout + data, so the agent only writes data ---

// --- Alerts worked out by code, so they cost no agent tokens ---

const WET = {
  thunderstorm: ["warning", "Storms today"],
  sleet: ["warning", "Sleet today"],
  snow: ["warning", "Snow today"],
  "heavy-rain": ["warning", "Heavy rain today"],
  rain: ["info", "Rain today"],
  drizzle: ["info", "Drizzle today"],
};
const MIN_CHANCE = 40;
const hourLabel = (hour) => `${hour % 12 || 12} ${hour % 24 < 12 ? "am" : "pm"}`;

// Rain, snow or storms in the rest of today's hourly forecast. Hours with a
// known chance below MIN_CHANCE percent are ignored.
export function weatherAlerts(weather) {
  const hourly = Array.isArray(weather?.hourly) ? weather.hourly : [];
  const today = hourly[0]?.time?.slice(0, 10);
  const wet = hourly.filter((hour) => hour.time?.startsWith(today) && WET[hour.icon] && (hour.precipitation ?? 100) >= MIN_CHANCE);
  if (!wet.length) return [];
  const worst = Object.keys(WET).find((icon) => wet.some((hour) => hour.icon === icon));
  const [severity, title] = WET[worst];
  const start = Number(wet[0].time.slice(11, 13));
  const end = Number(wet.at(-1).time.slice(11, 13)) + 1;
  const span = end - start === 1 ? `Around ${hourLabel(start)}` : `From ${hourLabel(start)} to ${hourLabel(end)}`;
  const chances = wet.map((hour) => hour.precipitation).filter((chance) => chance !== undefined);
  return [{
    severity,
    title,
    message: chances.length ? `${span}, up to ${Math.max(...chances)}% chance.` : `${span}.`,
    expiresAt: new Date(Date.parse(wet.at(-1).time) + 3_600_000).toISOString(),
  }];
}

const RANK = { urgent: 0, warning: 1, info: 2 };

// Agent alerts and code alerts in one list, most severe first (stable, so the
// agent's come first on a tie). The display shows as many as fit.
export function mergeAlerts(...lists) {
  return lists.flat().sort((a, b) => (RANK[a?.severity] ?? 3) - (RANK[b?.severity] ?? 3));
}

export function composeBoard(components, live = {}, curated = {}) {
  const message = (body) => ({ version: "1.0", ...body });
  const alerts = mergeAlerts(curated.alerts ?? [], weatherAlerts(live.weather));
  return [
    message({ createSurface: { surfaceId: SURFACE_ID, catalogId: CATALOG_ID } }),
    message({ updateDataModel: { surfaceId: SURFACE_ID, value: { live, curated, alerts } } }),
    message({ updateComponents: { surfaceId: SURFACE_ID, components } }),
  ];
}

export const toJsonl = (messages) => messages.map((message) => JSON.stringify(message)).join("\n") + "\n";

export function parseJsonl(text) {
  return text.split("\n").filter((line) => line.trim()).map((line) => JSON.parse(line));
}

// --- Checking ---

const unescape = (part) => part.replaceAll("~1", "/").replaceAll("~0", "~");
const pointerParts = (path) => (!path || path === "/" ? [] : path.split("/").slice(1).map(unescape));

function getAt(model, path) {
  return pointerParts(path).reduce((node, key) => (node == null ? undefined : node[key]), model);
}

function setAt(model, path, value) {
  const parts = pointerParts(path);
  if (!parts.length) return value;
  let node = model;
  for (const key of parts.slice(0, -1)) node = node[key] ??= {};
  node[parts.at(-1)] = value;
  return model;
}

function checkItem(item, schema, label, errors) {
  if (item === null || typeof item !== "object" || Array.isArray(item)) return errors.push(`${label}: must be an object`);
  for (const key of schema.required ?? []) if (!(key in item)) errors.push(`${label}: missing ${key}`);
  for (const [key, value] of Object.entries(item)) {
    const field = schema.properties[key];
    if (!field) errors.push(`${label}: unknown field ${key}`);
    else if (field.enum && !field.enum.includes(value)) errors.push(`${label}.${key}: must be one of ${field.enum.join(", ")}`);
    else if (field.type && typeof value !== (field.type === "integer" ? "number" : field.type)) {
      errors.push(`${label}.${key}: must be a ${field.type}`);
    }
  }
}

// Shape of one property's value, whether written inline or reached via a binding.
function checkValue(value, schema, label, errors) {
  const list = schema.oneOf?.find((option) => option.type === "array");
  if (list) {
    if (!Array.isArray(value)) return errors.push(`${label}: must be a list`);
    if (list.maxItems && value.length > list.maxItems) errors.push(`${label}: at most ${list.maxItems} items`);
    value.forEach((item, index) => checkItem(item, list.items, `${label}[${index}]`, errors));
    return;
  }
  const allowed = schema.enum ?? schema.oneOf?.find((option) => option.enum)?.enum;
  if (allowed && !allowed.includes(value)) return errors.push(`${label}: must be one of ${allowed.join(", ")}`);
  const ref = schema.$ref?.split("/").pop();
  const expected = { DynamicString: "string", DynamicNumber: "number", DynamicBoolean: "boolean" }[ref];
  if (expected && typeof value !== expected) errors.push(`${label}: must be a ${expected}`);
}

// --- Screen layout: one screen, no scrolling ---

export const GRID = { columns: 4, rows: 3 };
export const SIZE_CELLS = { small: [1, 1], medium: [2, 1], large: [2, 2], banner: [4, 1] };

// Places widgets the way the display will (CSS grid, dense auto-flow): each one
// goes in the first free spot, reading row by row. Returns what didn't fit.
export function placeBoard(widgets, catalog = buildCatalog()) {
  const used = Array.from({ length: GRID.rows }, () => Array(GRID.columns).fill(false));
  const free = (row, col, width, height) =>
    used.slice(row, row + height).every((cells) => cells.slice(col, col + width).every((cell) => !cell));
  const placed = [];
  const overflow = [];
  for (const widget of widgets) {
    const size = widget.size ?? catalog.components[widget.component]?.properties?.size?.default ?? "small";
    const [width, height] = SIZE_CELLS[size] ?? SIZE_CELLS.small;
    let spot;
    for (let row = 0; !spot && row + height <= GRID.rows; row++) {
      for (let col = 0; !spot && col + width <= GRID.columns; col++) {
        if (free(row, col, width, height)) spot = { row, col };
      }
    }
    if (!spot) {
      overflow.push(widget.id);
      continue;
    }
    for (let row = spot.row; row < spot.row + height; row++) used[row].fill(true, spot.col, spot.col + width);
    placed.push({ id: widget.id, size, ...spot, width, height });
  }
  return { placed, overflow };
}

// --- Arranging: code ranks the widgets, the agent only adds hints ---

const SIZE_ORDER = ["small", "medium", "large", "banner"];
const allowedSizes = (catalog, component) =>
  SIZE_ORDER.filter((size) => catalog.components[component]?.properties?.size?.enum?.includes(size));

// Each component folder may have rank.mjs, whose default export scores the
// widget from its data: { score: 0-100, size, why }.
export async function loadRankers() {
  const rankers = {};
  for (const name of componentNames()) {
    const path = join(ROOT, "components", name, "rank.mjs");
    if (existsSync(path)) rankers[name] = (await import(pathToFileURL(path))).default;
  }
  return rankers;
}

const resolve = (props, model) =>
  Object.fromEntries(Object.entries(props).map(([key, value]) => [key, value?.["@path"] ? getAt(model, value["@path"]) : value]));

// The agent's hints in curated.focus: [{id, boost (-50 to 50), size, why}].
export function checkFocus(focus, layout, catalog = buildCatalog()) {
  if (focus === undefined) return [];
  if (!Array.isArray(focus)) return ["/curated/focus: must be a list"];
  const byId = new Map(layout.map((c) => [c.id, c]));
  return focus.flatMap((hint, index) => {
    const label = `/curated/focus[${index}]`;
    const widget = byId.get(hint?.id);
    if (!widget || widget.id === "root") return [`${label}: no widget "${hint?.id}" in the layout`];
    const errors = [];
    for (const key of Object.keys(hint)) if (!["id", "boost", "size", "why"].includes(key)) errors.push(`${label}: unknown field ${key}`);
    if (hint.boost !== undefined && !(Number.isInteger(hint.boost) && Math.abs(hint.boost) <= 50)) errors.push(`${label}.boost: a whole number from -50 to 50`);
    const sizes = allowedSizes(catalog, widget.component);
    if (hint.size !== undefined && !sizes.includes(hint.size)) errors.push(`${label}.size: must be one of ${sizes.join(", ")}`);
    return errors;
  });
}

// Picks each widget's size and order. Widgets are taken by score, highest
// first; each gets the biggest size up to the one it asked for that still
// leaves room for the rest at their smallest. Leftover cells go to the
// highest-scored widgets that can grow. A widget whose layout sets `size` is
// pinned to it. If the sizes come out the same as `previous` (a list of
// {id, size} in board order), the previous order is kept, so widgets only move
// when something changed enough to resize one.
export function arrangeBoard(layout, context, { rankers = {}, previous, catalog = buildCatalog() } = {}) {
  const root = layout.find((c) => c.id === "root");
  const byId = new Map(layout.map((c) => [c.id, c]));
  const model = { live: context.live, curated: context.curated, alerts: context.alerts };
  const focus = new Map((context.curated?.focus ?? []).map((hint) => [hint.id, hint]));
  const widgets = (root?.children ?? []).map((id, index) => {
    const component = byId.get(id);
    const sizes = allowedSizes(catalog, component.component);
    const fallback = catalog.components[component.component]?.properties?.size?.default ?? sizes[0];
    const ranked = rankers[component.component]?.({ ...context, data: resolve(component, model) }) ?? { score: 30, size: fallback };
    const hint = focus.get(id) ?? {};
    const pinned = component.size;
    return {
      id, index, sizes, pinned: Boolean(pinned),
      score: Math.max(0, Math.min(100, ranked.score + (hint.boost ?? 0))),
      wants: pinned ?? hint.size ?? (sizes.includes(ranked.size) ? ranked.size : fallback),
      why: hint.why ?? ranked.why,
      component,
    };
  });
  widgets.sort((a, b) => b.score - a.score || a.index - b.index);

  const fits = (list) => placeBoard(list.map((w) => ({ id: w.id, component: w.component.component, size: w.size })), catalog).overflow.length === 0;
  const chosen = [];
  const dropped = [];
  widgets.forEach((widget, i) => {
    const rest = widgets.slice(i + 1).map((w) => ({ ...w, size: w.pinned ? w.wants : w.sizes[0] }));
    const options = widget.pinned ? [widget.wants] : widget.sizes.slice(0, widget.sizes.indexOf(widget.wants) + 1).reverse();
    const size = options.find((option) => fits([...chosen, { ...widget, size: option }, ...rest]));
    if (size) chosen.push({ ...widget, size });
    else dropped.push(widget);
  });
  for (let grew = true; grew; ) {
    grew = false;
    for (const widget of chosen) {
      const bigger = widget.pinned ? undefined : widget.sizes[widget.sizes.indexOf(widget.size) + 1];
      if (!bigger) continue;
      const before = widget.size;
      widget.size = bigger;
      if (fits(chosen)) { grew = true; break; }
      widget.size = before;
    }
  }

  let order = chosen;
  if (previous?.length === chosen.length) {
    const sizes = new Map(chosen.map((w) => [w.id, w]));
    if (previous.every((p) => sizes.get(p.id)?.size === p.size)) order = previous.map((p) => sizes.get(p.id));
  }
  const keep = new Set(order.map((w) => w.id));
  const components = [
    { ...root, children: order.map((w) => w.id) },
    ...order.map(({ component, size }) => ({ ...component, size })),
    ...layout.filter((c) => c.id !== "root" && !keep.has(c.id) && !(root?.children ?? []).includes(c.id)),
  ];
  const report = [
    ...order.map(({ id, size, score, why, pinned }) => ({ id, size, score, why, pinned })),
    ...dropped.map(({ id, score, why }) => ({ id, size: null, score, why: why ?? "no room" })),
  ];
  return { components, report };
}

// Layout + data -> A2UI messages, with code choosing sizes and order.
export function buildBoard(layout, live = {}, curated = {}, { now = Date.now(), today, rankers, previous, catalog } = {}) {
  const weather = weatherAlerts(live.weather);
  const alerts = mergeAlerts(curated.alerts ?? [], weather);
  const at = typeof now === "string" ? Date.parse(now) : now;
  const day = today ?? (typeof now === "string" ? now.slice(0, 10) : new Date(at).toLocaleDateString("en-CA"));
  const { components, report } = arrangeBoard(layout, { live, curated, alerts, weatherAlerts: weather, now: at, today: day }, { rankers, previous, catalog });
  return { messages: composeBoard(components, live, curated), report };
}

// A quick check, NOT full A2UI or JSON Schema validation: envelope, component
// names, required and unknown properties, root and child IDs, and data shapes.
export function checkMessages(messages, catalog = buildCatalog()) {
  const errors = [];
  const components = [];
  let model = {};
  let created = false;
  messages.forEach((message, index) => {
    const at = `message ${index + 1}`;
    if (message === null || typeof message !== "object") return errors.push(`${at}: not an object`);
    if (message.version !== "1.0") errors.push(`${at}: version must be "1.0"`);
    const keys = Object.keys(message).filter((key) => key !== "version");
    if (keys.length !== 1 || !PAYLOADS.includes(keys[0])) {
      return errors.push(`${at}: expected exactly one of ${PAYLOADS.join(", ")}`);
    }
    const [kind] = keys;
    const body = message[kind];
    if (!body?.surfaceId) errors.push(`${at}: ${kind}.surfaceId is required`);
    if (kind === "createSurface") {
      created = true;
      if (body?.catalogId !== catalog.catalogId) errors.push(`${at}: catalogId must be ${catalog.catalogId}`);
      if (body?.dataModel) model = body.dataModel;
    }
    if (kind === "updateDataModel") model = setAt(model, body?.path, body?.value);
    for (const component of body?.components ?? []) components.push({ at, component });
  });

  const ids = new Set(components.map(({ component }) => component.id));
  for (const { at, component } of components) {
    const label = `component "${component.id}"`;
    if (!component.id) errors.push(`${at}: a component has no id`);
    const schema = catalog.components[component.component];
    if (!Object.hasOwn(catalog.components, component.component)) {
      errors.push(`${label}: unknown component ${component.component}`);
      continue;
    }
    for (const key of schema.required) if (!(key in component)) errors.push(`${label}: missing ${key}`);
    for (const [key, value] of Object.entries(component)) {
      if (key === "id" || key === "component" || key.startsWith("@")) continue;
      if (!Object.hasOwn(schema.properties, key)) {
        errors.push(`${label}: unknown property ${key}`);
        continue;
      }
      const path = value?.["@path"];
      const data = path === undefined ? value : getAt(model, path);
      // An unset binding is allowed: the display shows the widget as empty.
      if (data !== undefined) checkValue(data, schema.properties[key], path ? `${path} (${label}.${key})` : `${label}.${key}`, errors);
    }
    const children = component.children;
    for (const ref of Array.isArray(children) ? children : children?.componentId ? [children.componentId] : []) {
      if (created && !ids.has(ref)) errors.push(`${label}: child "${ref}" is not defined`);
    }
  }
  if (created && !ids.has("root")) errors.push('no component has the id "root"');
  const root = components.find(({ component }) => component.id === "root")?.component;
  if (root?.component === "Board" && Array.isArray(root.children)) {
    const byId = new Map(components.map(({ component }) => [component.id, component]));
    const widgets = root.children.map((id) => byId.get(id)).filter(Boolean);
    for (const id of placeBoard(widgets, catalog).overflow) {
      errors.push(`board is full: "${id}" does not fit. The screen holds ${GRID.columns} by ${GRID.rows} cells; make a widget smaller or remove one.`);
    }
  }
  return errors;
}
