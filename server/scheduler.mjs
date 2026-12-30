// Keeps the data current on a server, without GitHub: runs the scans as separate processes, writes to
// EZPC_DATA_DIR only, and rebuilds the files that the pages read. The scans get no secrets of the server.
import { spawn } from "node:child_process";
import { cp, mkdir, readdir } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { dataDir, readJson } from "../scripts/lib/catalog.mjs";

const root = fileURLToPath(new URL("..", import.meta.url));
const HOUR = 3_600_000;
const PASS = /^(PATH|HOME|LANG|TZ|NODE_ENV|NODE_EXTRA_CA_CERTS|NODE_USE_ENV_PROXY|HTTPS_PROXY|NO_PROXY|EZPC_DATA_DIR|FEED_\w+|BESTBUY_API_KEY|AMAZON_(CLIENT_ID|CLIENT_SECRET|PARTNER_TAG)|RAKUTEN_(CLIENT_ID|CLIENT_SECRET|ACCOUNT_ID))$/;
export const scanEnvironment = (env) => Object.fromEntries(Object.entries(env).filter(([name]) => PASS.test(name)));

// An empty volume starts from the data that came with the release.
// A volume from an earlier release keeps its data, and the files for the pages are rebuilt by this release.
export async function prepareData() {
  const folder = dataDir();
  await mkdir(folder, { recursive: true });
  if (!(await readdir(folder)).includes("retailers.json")) await cp(new URL("../data", import.meta.url), folder, { recursive: true });
  else if (await runProcess(["scripts/build-pages.mjs", "--data-only"])) throw new Error("The data on the disk could not be prepared for this release");
}

const runProcess = (args) => new Promise((resolve) => {
  const child = spawn(process.execPath, args, { cwd: root, env: scanEnvironment(process.env), stdio: ["ignore", "inherit", "inherit"] });
  child.on("error", () => resolve(1));
  child.on("exit", (code) => resolve(code ?? 1));
});

export function createScheduler({ run = runProcess, now = Date.now, onUpdate = () => {}, log = console.log } = {}) {
  const state = { lastFull: 0, lastPopular: 0, running: null, last: null };
  async function job(kind) {
    state.running = kind;
    const startedAt = new Date(now()).toISOString();
    try {
      if (kind === "full") await run(["scripts/update-rates.mjs"]);
      const scan = await run(["scripts/scan.mjs", ...(kind === "popular" ? ["--scope", "popular"] : [])]);
      const links = kind === "full" ? await run(["scripts/check-offers.mjs"]) : 0;
      // Exit code 1 means that a shop failed. The others may have new prices, so the files are always rebuilt and checked.
      const checked = await run(["scripts/check-data.mjs"]);
      const built = checked === 0 ? await run(["scripts/build-pages.mjs", "--data-only"]) : 1;
      if (built === 0) onUpdate();
      state.last = { kind, startedAt, endedAt: new Date(now()).toISOString(), scan, links, published: built === 0 };
      log(`update ${kind}: scan ${scan}, links ${links}, ${built === 0 ? "published" : "not published"}`);
    } finally {
      state[kind === "full" ? "lastFull" : "lastPopular"] = now();
      if (kind === "full") state.lastPopular = now();
      state.running = null;
    }
  }
  async function tick() {
    if (state.running) return null;
    const { popularHours, fullHours } = await readJson("update-policy");
    if (now() - state.lastFull >= fullHours * HOUR) return job("full");
    if (now() - state.lastPopular >= popularHours * HOUR) return job("popular");
    return null;
  }
  return {
    state, tick,
    next: async () => { const { popularHours, fullHours } = await readJson("update-policy"); return { full: state.lastFull + fullHours * HOUR, popular: state.lastPopular + popularHours * HOUR }; },
    // After a restart the last scan time comes from the data, so a restart does not scan the shops again.
    async start() {
      const { retailers } = await readJson("status", { retailers: {} });
      state.lastFull = Math.max(0, ...Object.values(retailers).filter((scan) => scan.mode === "live" && scan.scope !== "popular").map((scan) => Date.parse(scan.lastAttempt)));
      state.lastPopular = Math.max(state.lastFull, ...Object.values(retailers).map((scan) => Date.parse(scan.lastAttempt)));
      const timer = setInterval(() => tick().catch((error) => log(`update: ${error.name}`)), 300_000);
      tick().catch((error) => log(`update: ${error.name}`));
      return () => clearInterval(timer);
    },
  };
}
