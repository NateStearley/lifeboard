import { mkdirSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import { CATALOG_PATH, buildCatalog } from "./lib.mjs";

const catalog = buildCatalog();
mkdirSync(dirname(CATALOG_PATH), { recursive: true });
writeFileSync(CATALOG_PATH, JSON.stringify(catalog, null, 2) + "\n");
console.log(`Wrote ${Object.keys(catalog.components).length} components to catalog/catalog.json`);
