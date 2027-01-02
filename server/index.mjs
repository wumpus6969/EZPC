// Optional server: the public site with response headers, the owner's dashboard, and the assistant.
// Everything except the site itself is off until its variables are set. See docs/HOSTING.md.
import { randomBytes, scrypt, timingSafeEqual } from "node:crypto";
import { createServer } from "node:http";
import { promisify } from "node:util";
import { pathToFileURL } from "node:url";
import { adminPage } from "./admin.mjs";
import { readStore } from "../scripts/lib/catalog.mjs";
import { createAdvisor, createTools } from "./advisor.mjs";
import { AssistantError, createAssistant } from "./assistant.mjs";
import { createBudget, createRateLimit } from "./limits.mjs";
import { createScheduler, prepareData } from "./scheduler.mjs";
import { createSiteData } from "./site-data.mjs";
import { clearCache, SECURITY_HEADERS, serveFile } from "./static.mjs";

const number = (value, name) => {
  const parsed = Number(value);
  if (!(parsed > 0)) throw new Error(`${name} must be a positive number`);
  return parsed;
};

// Fails at start instead of running half-configured.
export function readConfig(env) {
  const config = { port: Number(env.PORT ?? 8080), trustProxy: env.EZPC_TRUST_PROXY === "1", origin: env.EZPC_ORIGIN ?? null, adminPassword: null, ai: null, updates: env.EZPC_UPDATES === "1", site: env.EZPC_SITE_DATA ?? null, addressHeader: env.EZPC_ADDRESS_HEADER?.toLowerCase() ?? null };
  if (config.site && !/^https:\/\/[a-z0-9.-]+$/.test(config.site)) throw new Error("EZPC_SITE_DATA must be an https address without a path");
  if (config.site && config.updates) throw new Error("A server that reads the site's data does not scan shops: set EZPC_SITE_DATA or EZPC_UPDATES");
  if (config.updates && !env.EZPC_DATA_DIR) throw new Error("EZPC_DATA_DIR is required when updates are on");
  if (env.EZPC_ADMIN_PASSWORD) {
    if (env.EZPC_ADMIN_PASSWORD.length < 16) throw new Error("EZPC_ADMIN_PASSWORD needs at least 16 characters");
    config.adminPassword = env.EZPC_ADMIN_PASSWORD;
  }
  if (env.EZPC_AI_ENABLED === "1") {
    for (const name of ["ANTHROPIC_API_KEY", "EZPC_AI_MODEL", "EZPC_ORIGIN", "EZPC_AI_DB"]) if (!env[name]) throw new Error(`${name} is required when the assistant is on`);
    if (env.EZPC_AI_PRIVACY_APPROVED !== "yes") throw new Error("Update the privacy page first, then set EZPC_AI_PRIVACY_APPROVED=yes");
    config.ai = {
      model: env.EZPC_AI_MODEL, fallbacks: env.EZPC_AI_FALLBACKS !== "off", db: env.EZPC_AI_DB,
      inputUsd: number(env.EZPC_AI_INPUT_USD, "EZPC_AI_INPUT_USD"), outputUsd: number(env.EZPC_AI_OUTPUT_USD, "EZPC_AI_OUTPUT_USD"),
      dailyUsd: number(env.EZPC_AI_DAILY_USD, "EZPC_AI_DAILY_USD"), monthlyUsd: number(env.EZPC_AI_MONTHLY_USD, "EZPC_AI_MONTHLY_USD"), perHour: number(env.EZPC_AI_PER_HOUR ?? 10, "EZPC_AI_PER_HOUR"),
    };
  }
  return config;
}

const salt = randomBytes(16);
const digest = (text) => promisify(scrypt)(text, salt, 32); // Slow on purpose. Nothing is stored.
const HSTS = { "strict-transport-security": "max-age=31536000" };
const json = (response, status, body, headers = {}) => {
  response.writeHead(status, { ...SECURITY_HEADERS, ...HSTS, "content-type": "application/json; charset=utf-8", "cache-control": "no-store", ...headers });
  response.end(JSON.stringify(body));
};
async function readBody(request, limit = 4096) {
  const chunks = [];
  let size = 0;
  for await (const chunk of request) {
    size += chunk.length;
    if (size > limit) throw new AssistantError("bad-request");
    chunks.push(chunk);
  }
  try { return JSON.parse(Buffer.concat(chunks).toString("utf8")); } catch { throw new AssistantError("bad-request"); }
}
const STATUS = { off: 503, busy: 503, unverified: 502, "bad-request": 400, budget: 503, "provider-busy": 503, provider: 502, refused: 422, incomplete: 502 };

const MAX_ACTIVE = 12;
const MAX_CHECKS = 4; // Each one costs memory and time on purpose, so only a few run at once.

export function createApp(config, { assistant = null, advisor = null, budget = null, scheduler = null, log = console.log } = {}) {
  const adminDigest = config.adminPassword && digest(config.adminPassword);
  const askLimit = createRateLimit({ limit: config.ai?.perHour ?? 1, windowMs: 3_600_000 });
  const pageLimit = createRateLimit({ limit: 600, windowMs: 3_600_000 });
  let active = 0;
  let checking = 0;
  let failures = 0;
  let pausedUntil = 0;
  const running = () => Boolean(assistant) && !budget?.stopped;
  const guesses = createRateLimit({ limit: 10, windowMs: 900_000 });
  // The last address in the header is the one our own proxy added. Earlier ones can be made up.
  // Some hosts put the visitor's address in a header of their own instead, which they overwrite.
  const addressOf = (request) => (config.addressHeader && request.headers[config.addressHeader]) || (config.trustProxy && request.headers["x-forwarded-for"]?.split(",").at(-1).trim()) || request.socket.remoteAddress;

  async function route(request, response) {
    if (!URL.canParse(request.url, "http://localhost")) return json(response, 400, { error: "bad-request" });
    const { pathname } = new URL(request.url, "http://localhost");
    // Only the site itself may read the answers from a browser.
    const cors = config.site && request.headers.origin === config.origin ? { "access-control-allow-origin": config.origin, vary: "origin", "cross-origin-resource-policy": "cross-origin" } : {};
    if (request.method === "OPTIONS" && pathname.startsWith("/api/")) {
      response.writeHead(204, { ...SECURITY_HEADERS, ...cors, ...(cors.vary ? { "access-control-allow-methods": "POST", "access-control-allow-headers": "content-type", "access-control-max-age": "86400" } : {}) });
      return response.end();
    }
    if (pathname === "/healthz") return json(response, 200, { ok: true, assistant: running(), ...(running() && budget?.spent ? { spent: true } : {}) }, cors);
    if (pathname === "/data/features.json") return json(response, 200, { assistant: running() });
    if (pathname === "/admin" || pathname === "/admin/") {
      if (!config.adminPassword) return serveFile({ method: "GET", url: "/admin-off", headers: request.headers }, response);
      if (guesses.reached(addressOf(request))) return json(response, 429, { error: "too-many" });
      // Without a password there is nothing to compare, and the slow digest is not spent on it.
      const given = request.headers.authorization && Buffer.from(request.headers.authorization.replace(/^Basic /, ""), "base64").toString("utf8").replace(/^[^:]*:/, "");
      const refuse = () => json(response, 401, { error: "sign-in" }, { "www-authenticate": 'Basic realm="EZPC", charset="UTF-8"' });
      if (!given) return refuse();
      if (checking >= MAX_CHECKS) return json(response, 503, { error: "busy" }, { "retry-after": "2" });
      // Counted before the slow part, so that many guesses sent together cannot all pass the check above.
      if (!guesses(addressOf(request))) return json(response, 429, { error: "too-many" });
      checking += 1;
      let right;
      try { right = timingSafeEqual(await digest(given), await adminDigest); } finally { checking -= 1; }
      if (!right) return refuse();
      guesses.undo(addressOf(request));
      if (request.method === "POST") {
        // The browser sends the password by itself, so another site must not be able to press this button.
        if (request.headers["sec-fetch-site"] !== "same-origin" || !budget) return json(response, 403, { error: "origin" });
        const action = new URL(request.url, "http://localhost").searchParams.get("assistant");
        if (!["on", "off"].includes(action)) return json(response, 400, { error: "bad-request" });
        budget.stopped = action === "off";
        log(`assistant: turned ${action} by the owner`);
        response.writeHead(303, { ...SECURITY_HEADERS, location: "/admin/" });
        return response.end();
      }
      response.writeHead(200, { ...SECURITY_HEADERS, "content-type": "text/html; charset=utf-8", "cache-control": "no-store", "x-robots-tag": "noindex" });
      return response.end(await adminPage({ usage: budget && { ...budget.usage(), stopped: budget.stopped }, only: Boolean(config.site), updates: scheduler && { ...scheduler.state, next: await scheduler.next() } }));
    }
    const ask = { "/api/understand": assistant && (async (body) => ({ request: await assistant(body.text) })), "/api/advise": advisor }[pathname];
    if (ask !== undefined) {
      if (!ask) return json(response, 404, { error: "off" });
      if (!running()) return json(response, STATUS.off, { error: "off" }, cors);
      if (request.method !== "POST" || !/^application\/json\b/.test(request.headers["content-type"] ?? "")) return json(response, 405, { error: "method" }, cors);
      if (request.headers.origin !== config.origin) return json(response, 403, { error: "origin" });
      if (!askLimit(addressOf(request))) return json(response, 429, { error: "too-many" }, { "retry-after": "3600", ...cors });
      // Many questions at once wait at the provider and hold memory. After repeated failures it gets a rest.
      if (active >= MAX_ACTIVE || Date.now() < pausedUntil) { budget?.note(pathname.slice(5), "busy"); return json(response, STATUS.busy, { error: "busy" }, { "retry-after": "60", ...cors }); }
      // A body that arrives slowly holds no place: twelve of them would stop the assistant for everyone.
      let body;
      try { body = await readBody(request, pathname === "/api/advise" ? 40_000 : 4096); } catch { budget?.note(pathname.slice(5), "bad-request"); return json(response, STATUS["bad-request"], { error: "bad-request" }, { connection: "close", ...cors }); }
      if (active >= MAX_ACTIVE) { budget?.note(pathname.slice(5), "busy"); return json(response, STATUS.busy, { error: "busy" }, { "retry-after": "60", ...cors }); }
      active += 1;
      const startedAt = Date.now();
      try {
        const answer = await ask(body);
        failures = 0;
        budget?.note(pathname.slice(5), "ok", Date.now() - startedAt);
        return json(response, 200, answer, cors);
      } catch (error) {
        const code = error instanceof AssistantError ? error.code : "provider";
        budget?.note(pathname.slice(5), code);
        if (["provider", "provider-busy"].includes(code)) { failures += 1; if (failures >= 5) { pausedUntil = Date.now() + 60_000; failures = 0; } }
        log(`assistant: ${code}`); // Never the visitor's text.
        return json(response, STATUS[code], { error: code }, cors);
      } finally { active -= 1; }
    }
    if (pathname.startsWith("/api/")) return json(response, 404, { error: "unknown" });
    // Next to the site this server shows no pages of its own: only the look of the dashboard.
    if (config.site && !/^\/(assets|js)\//.test(pathname)) return json(response, 404, { error: "unknown" });
    if (config.site && !pageLimit(addressOf(request))) return json(response, 429, { error: "too-many" });
    return serveFile(request, response, HSTS);
  }
  const server = createServer((request, response) => route(request, response).catch((error) => {
    log(`server: ${error.name}`);
    if (response.headersSent) response.end(); else json(response, 500, { error: "server" });
  }));
  server.requestTimeout = 15_000; // To receive a request, not to answer it.
  server.headersTimeout = 10_000;
  return server;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const config = readConfig(process.env);
  let assistant = null;
  let budget = null;
  let advisor = null;
  let tools = null;
  let scheduler = null;
  if (process.env.EZPC_DATA_DIR) await prepareData();
  if (config.updates) {
    scheduler = createScheduler({ onUpdate: () => { clearCache(); tools = null; } });
  }
  if (config.ai) {
    const { default: Anthropic } = await import("@anthropic-ai/sdk");
    budget = createBudget({ path: config.ai.db, dailyUsd: config.ai.dailyUsd, monthlyUsd: config.ai.monthlyUsd });
    // No automatic retry: each try can cost money and is reserved separately.
    const client = new Anthropic({ maxRetries: 0, timeout: 30_000 });
    assistant = createAssistant({ client, budget, settings: config.ai });
    // Read again after each update, and every ten minutes because prices change and expire.
    const load = config.site ? createSiteData({ site: config.site }) : readStore;
    const getTools = () => {
      if (!tools || Date.now() - tools.at > 600_000) {
        const old = tools;
        tools = { at: Date.now(), ready: load().then(createTools).catch((error) => { tools = null; if (old) return old.ready; throw error; }) };
      }
      return tools.ready;
    };
    getTools().catch((error) => console.log(`catalogue: ${error.name}`)); // So that the first visitor does not wait for it.
    advisor = createAdvisor({ client, budget, settings: config.ai, getTools });
  }
  const server = createApp(config, { assistant, advisor, budget, scheduler });
  const stopUpdates = scheduler && (await scheduler.start());
  server.listen(config.port, () => console.log(`EZPC on port ${config.port}; dashboard ${config.adminPassword ? "on" : "off"}; assistant ${assistant ? "on" : "off"}; updates ${scheduler ? "on" : "off"}`));
  for (const signal of ["SIGTERM", "SIGINT"]) process.once(signal, () => { stopUpdates?.(); server.close(() => { budget?.close(); process.exit(0); }); });
}
