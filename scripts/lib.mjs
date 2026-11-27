// Shared helpers. No dependencies, so the scaffold runs on a bare Node install.
import { readFileSync, readdirSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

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
    .map(([key, value]) => `${key}${required.has(key) ? "*" : ""}: ${describe(value)}`)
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

export function composeBoard(components, live = {}, curated = {}) {
  const message = (body) => ({ version: "1.0", ...body });
  return [
    message({ createSurface: { surfaceId: SURFACE_ID, catalogId: CATALOG_ID } }),
    message({ updateDataModel: { surfaceId: SURFACE_ID, value: { live, curated } } }),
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
  if (schema.enum && !schema.enum.includes(value)) return errors.push(`${label}: must be one of ${schema.enum.join(", ")}`);
  const ref = schema.$ref?.split("/").pop();
  const expected = { DynamicString: "string", DynamicNumber: "number", DynamicBoolean: "boolean" }[ref];
  if (expected && typeof value !== expected) errors.push(`${label}: must be a ${expected}`);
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
  return errors;
}
