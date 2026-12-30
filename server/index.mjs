// Optional server: the public site with response headers, the owner's dashboard, and the assistant.
// Everything except the site itself is off until its variables are set. See docs/HOSTING.md.
import { randomBytes, scrypt, timingSafeEqual } from "node:crypto";
import { createServer } from "node:http";
import { promisify } from "node:util";
import { pathToFileURL } from "node:url";
import { adminPage } from "./admin.mjs";
import { AssistantError, createAssistant } from "./assistant.mjs";
import { createBudget, createRateLimit } from "./limits.mjs";
import { SECURITY_HEADERS, serveFile } from "./static.mjs";

const number = (value, name) => {
  const parsed = Number(value);
  if (!(parsed > 0)) throw new Error(`${name} must be a positive number`);
  return parsed;
};

// Fails at start instead of running half-configured.
export function readConfig(env) {
  const config = { port: Number(env.PORT ?? 8080), trustProxy: env.EZPC_TRUST_PROXY === "1", origin: env.EZPC_ORIGIN ?? null, adminPassword: null, ai: null };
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
const json = (response, status, body, headers = {}) => {
  response.writeHead(status, { ...SECURITY_HEADERS, "content-type": "application/json; charset=utf-8", "cache-control": "no-store", ...headers });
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
const STATUS = { "bad-request": 400, budget: 503, "provider-busy": 503, provider: 502, refused: 422, incomplete: 502 };

export function createApp(config, { assistant = null, budget = null, log = console.log } = {}) {
  const adminDigest = config.adminPassword && digest(config.adminPassword);
  const askLimit = createRateLimit({ limit: config.ai?.perHour ?? 1, windowMs: 3_600_000 });
  const loginLimit = createRateLimit({ limit: 10, windowMs: 900_000 });
  // The last address in the header is the one our own proxy added. Earlier ones can be made up.
  const addressOf = (request) => (config.trustProxy && request.headers["x-forwarded-for"]?.split(",").at(-1).trim()) || request.socket.remoteAddress;

  async function route(request, response) {
    const { pathname } = new URL(request.url, "http://localhost");
    if (pathname === "/healthz") return json(response, 200, { ok: true, assistant: Boolean(assistant) });
    if (pathname === "/data/features.json") return json(response, 200, { assistant: Boolean(assistant) });
    if (pathname === "/admin" || pathname === "/admin/") {
      if (!config.adminPassword) return serveFile({ method: "GET", url: "/admin-off", headers: request.headers }, response);
      if (loginLimit.reached(addressOf(request))) return json(response, 429, { error: "too-many" });
      const given = Buffer.from(request.headers.authorization?.replace(/^Basic /, "") ?? "", "base64").toString("utf8").replace(/^[^:]*:/, "");
      if (!timingSafeEqual(await digest(given), await adminDigest)) {
        if (request.headers.authorization) loginLimit(addressOf(request));
        return json(response, 401, { error: "sign-in" }, { "www-authenticate": 'Basic realm="EZPC", charset="UTF-8"' });
      }
      response.writeHead(200, { ...SECURITY_HEADERS, "content-type": "text/html; charset=utf-8", "cache-control": "no-store", "x-robots-tag": "noindex" });
      return response.end(await adminPage({ usage: budget?.usage() }));
    }
    if (pathname === "/api/understand") {
      if (!assistant) return json(response, 404, { error: "off" });
      if (request.method !== "POST" || !/^application\/json\b/.test(request.headers["content-type"] ?? "")) return json(response, 405, { error: "method" });
      if (request.headers.origin !== config.origin) return json(response, 403, { error: "origin" });
      if (!askLimit(addressOf(request))) return json(response, 429, { error: "too-many" }, { "retry-after": "3600" });
      try {
        return json(response, 200, { request: await assistant((await readBody(request)).text) });
      } catch (error) {
        const code = error instanceof AssistantError ? error.code : "provider";
        log(`assistant: ${code}`); // Never the visitor's text.
        return json(response, STATUS[code], { error: code });
      }
    }
    if (pathname.startsWith("/api/")) return json(response, 404, { error: "unknown" });
    return serveFile(request, response, { "strict-transport-security": "max-age=31536000" });
  }
  const server = createServer((request, response) => route(request, response).catch((error) => {
    log(`server: ${error.name}`);
    if (response.headersSent) response.end(); else json(response, 500, { error: "server" });
  }));
  server.requestTimeout = 15_000;
  server.headersTimeout = 10_000;
  return server;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const config = readConfig(process.env);
  let assistant = null;
  let budget = null;
  if (config.ai) {
    const { default: Anthropic } = await import("@anthropic-ai/sdk");
    budget = createBudget({ path: config.ai.db, dailyUsd: config.ai.dailyUsd, monthlyUsd: config.ai.monthlyUsd });
    // No automatic retry: each try can cost money and is reserved separately.
    assistant = createAssistant({ client: new Anthropic({ maxRetries: 0, timeout: 15_000 }), budget, settings: config.ai });
  }
  const server = createApp(config, { assistant, budget });
  server.listen(config.port, () => console.log(`EZPC on port ${config.port}; dashboard ${config.adminPassword ? "on" : "off"}; assistant ${assistant ? "on" : "off"}`));
  for (const signal of ["SIGTERM", "SIGINT"]) process.once(signal, () => server.close(() => { budget?.close(); process.exit(0); }));
}
