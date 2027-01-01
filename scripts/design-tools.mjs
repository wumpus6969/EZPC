// Installs the shared design tools of .claude-plugin/marketplace.json for the person who runs it.
// node scripts/design-tools.mjs          installs what is missing, moves the rest to the pinned version, lists the result
// node scripts/design-tools.mjs --check  only lists; exits 1 when a tool is missing
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("..", import.meta.url));
const { name: marketplace, plugins } = JSON.parse(readFileSync(new URL("../.claude-plugin/marketplace.json", import.meta.url), "utf8"));
const claude = (...args) => execFileSync("claude", args, { cwd: root, encoding: "utf8", shell: process.platform === "win32", stdio: ["ignore", "pipe", "inherit"] });
const installed = () => new Map(JSON.parse(claude("plugin", "list", "--json")).map((plugin) => [plugin.id, plugin]));

let found = installed();
if (!process.argv.includes("--check")) {
  // The folder is the marketplace, so a new pin in the repository is what the next run installs.
  claude("plugin", "marketplace", "add", "./");
  for (const { name } of plugins) {
    const id = `${name}@${marketplace}`;
    try { claude("plugin", found.has(id) ? "update" : "install", id, "--scope", "user"); } catch { console.error(`${name}: failed`); }
  }
  found = installed();
}

let missing = 0;
for (const { name } of plugins) {
  const plugin = found.get(`${name}@${marketplace}`);
  if (!plugin?.enabled) missing += 1;
  console.log(`${name.padEnd(24)}${plugin ? `${plugin.version}${plugin.enabled ? "" : " (off)"}\t${plugin.installPath}` : "missing"}`);
}
process.exit(missing ? 1 : 0);
