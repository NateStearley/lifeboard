// Writes dist/THIRD_PARTY_LICENSES.txt: the license of every runtime package
// the display can bundle. The minified build drops license comments, so this
// file carries the notices instead.
import { existsSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const lock = JSON.parse(readFileSync("package-lock.json", "utf8")).packages;
const sections = Object.entries(lock)
  .filter(([path, info]) => path && !info.dev)
  .map(([path, info]) => {
    const name = path.replace(/^.*node_modules\//, "");
    const file = readdirSync(path).find((f) => /^(licen[cs]e|copying|notice)/i.test(f));
    const text = file ? readFileSync(join(path, file), "utf8").trim() : `License: ${info.license ?? "unknown"} (no license file in the package)`;
    return `${name}@${info.version} (${info.license ?? "unknown"})\n${"-".repeat(60)}\n${text}`;
  })
  .sort();
if (!existsSync("dist")) throw new Error("Build the display first.");
writeFileSync("dist/THIRD_PARTY_LICENSES.txt", `Third-party software included in the Lifeboard display\n\n${sections.join("\n\n\n")}\n`);
console.log(`Wrote dist/THIRD_PARTY_LICENSES.txt (${sections.length} packages)`);
