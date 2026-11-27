import { mkdirSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import { CATALOG_PATH, SUMMARY_PATH, buildCatalog, catalogSummary } from "./lib.mjs";

const catalog = buildCatalog();
mkdirSync(dirname(CATALOG_PATH), { recursive: true });
writeFileSync(CATALOG_PATH, JSON.stringify(catalog, null, 2) + "\n");
writeFileSync(SUMMARY_PATH, catalogSummary(catalog));
console.log(`Wrote ${Object.keys(catalog.components).length} components to catalog/catalog.json and catalog/summary.md`);
