// Shared helpers. No dependencies, so the scaffold runs on a bare Node install.
import { readFileSync, readdirSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

export const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
export const CATALOG_ID = "https://github.com/NateStearley/lifeboard/catalog/v1";
export const CATALOG_PATH = join(ROOT, "catalog", "catalog.json");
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

// A quick structural check, NOT full A2UI or JSON Schema validation: message
// envelope, component names, required and unknown properties, root and child IDs.
export function checkMessages(messages, catalog = buildCatalog()) {
  const errors = [];
  const ids = new Set();
  const refs = [];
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
    }
    for (const component of body?.components ?? []) {
      const label = `${at}, component "${component.id}"`;
      if (!component.id) errors.push(`${at}: a component has no id`);
      ids.add(component.id);
      if (!Object.hasOwn(catalog.components, component.component)) {
        errors.push(`${label}: unknown component ${component.component}`);
        continue;
      }
      const schema = catalog.components[component.component];
      for (const key of schema.required) {
        if (!(key in component)) errors.push(`${label}: missing ${key}`);
      }
      for (const key of Object.keys(component)) {
        if (key !== "id" && !key.startsWith("@") && !Object.hasOwn(schema.properties, key)) {
          errors.push(`${label}: unknown property ${key}`);
        }
      }
      if (Array.isArray(component.children)) refs.push(...component.children);
      else if (component.children?.componentId) refs.push(component.children.componentId);
    }
  });
  if (created) {
    if (!ids.has("root")) errors.push('no component has the id "root"');
    for (const ref of refs) if (!ids.has(ref)) errors.push(`child "${ref}" is not defined`);
  }
  return errors;
}

export function parseJsonl(text) {
  return text.split("\n").filter((line) => line.trim()).map((line) => JSON.parse(line));
}
