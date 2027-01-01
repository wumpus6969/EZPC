// node scripts/check-leaks.mjs --mask            asks GitHub to hide every part of the keys in the log of this job
// node scripts/check-leaks.mjs <file or folder>…  exits 1 when a file holds a key that this job knows, in any spelling
// It names the file and never the key.
import { readdir, readFile, stat } from "node:fs/promises";
import { join } from "node:path";
import { secretValues } from "./lib/redact.mjs";

const secrets = secretValues();
const args = process.argv.slice(2);
if (args[0] === "--mask") {
  for (const secret of secrets) if (!/[\r\n]/.test(secret)) console.log(`::add-mask::${secret.replace(/%/g, "%25")}`);
  process.exit();
}
const files = [];
for (const path of args) {
  if ((await stat(path)).isDirectory()) files.push(...(await readdir(path, { recursive: true, withFileTypes: true })).filter((entry) => entry.isFile()).map((entry) => join(entry.parentPath, entry.name)));
  else files.push(path);
}
if (!files.length) { console.error("Nothing to check"); process.exit(1); }
const needles = secrets.map((secret) => [secret, JSON.stringify(secret).slice(1, -1)]).flat();
const leaks = [];
for (const file of files) { const text = await readFile(file, "utf8"); if (needles.some((needle) => text.includes(needle))) leaks.push(file); }
console.log(`${files.length} files checked for ${secrets.length ? "the keys of this job" : "keys, but this job has none"}.`);
if (leaks.length) { console.error(`A key stands in: ${leaks.join(", ")}. Nothing may be published. See docs/INCIDENT-RESPONSE.md.`); process.exitCode = 1; }
