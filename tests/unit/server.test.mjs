import assert from "node:assert/strict";
import { once } from "node:events";
import { createServer } from "node:http";
import { after, test } from "node:test";
import { createAssistant, SCHEMA } from "../../server/assistant.mjs";
import { createApp, readConfig } from "../../server/index.mjs";
import { createBudget, createRateLimit } from "../../server/limits.mjs";

const open = [];
after(() => open.forEach((server) => server.close()));
const listen = async (server) => { server.listen(0, "127.0.0.1"); await once(server, "listening"); open.push(server); return `http://127.0.0.1:${server.address().port}`; };
const ORIGIN = "https://ezpc.test";
const SETTINGS = { model: "test-model", inputUsd: 4, outputUsd: 20, fallbacks: true, perHour: 3 };
const base = { port: 0, trustProxy: false, origin: ORIGIN, adminPassword: null, ai: null };
const answer = (request, extra = {}) => ({ id: "msg_1", type: "message", role: "assistant", model: "test-model", stop_reason: "end_turn", stop_sequence: null, content: [{ type: "text", text: JSON.stringify(request) }], usage: { input_tokens: 900, output_tokens: 100 }, ...extra });
const FULL = { type: "pc", budget: 5000, use: "gaming", resolution: null, os: null, priority: null, current: { cpu: null, gpu: null }, upgrade: null };

test("settings: the assistant and the dashboard stay off, and half a setup does not start", () => {
  assert.deepEqual([readConfig({}).ai, readConfig({}).adminPassword], [null, null]);
  assert.throws(() => readConfig({ EZPC_ADMIN_PASSWORD: "short" }), /16/);
  const env = { EZPC_AI_ENABLED: "1", ANTHROPIC_API_KEY: "k", EZPC_AI_MODEL: "m", EZPC_ORIGIN: ORIGIN, EZPC_AI_DB: "x", EZPC_AI_INPUT_USD: "4", EZPC_AI_OUTPUT_USD: "20", EZPC_AI_DAILY_USD: "2" };
  assert.throws(() => readConfig(env), /privacy/);
  assert.throws(() => readConfig({ ...env, EZPC_AI_PRIVACY_APPROVED: "yes" }), /MONTHLY/);
  assert.equal(readConfig({ ...env, EZPC_AI_PRIVACY_APPROVED: "yes", EZPC_AI_MONTHLY_USD: "20" }).ai.dailyUsd, 2);
});
test("the budget is reserved before the call, settled after it, and holds under parallel requests", () => {
  const budget = createBudget({ dailyUsd: 1, monthlyUsd: 10 });
  const receipts = [0.4, 0.4, 0.4].map((usd) => budget.reserve(usd));
  assert.equal(receipts.filter(Boolean).length, 2);
  budget.settle(receipts[0], 0.01);
  assert.ok(budget.reserve(0.4));
  assert.equal(budget.usage().today.usd.toFixed(2), "0.81");
});
test("the rate limit is per visitor", () => {
  const allow = createRateLimit({ limit: 2, windowMs: 1000 });
  assert.deepEqual([allow("a"), allow("a"), allow("a"), allow("b")], [true, true, false, true]);
});

// The real SDK talking to a local stand-in for the provider. No outside request is made.
async function setup(respond, { budget = createBudget({ dailyUsd: 1, monthlyUsd: 10 }) } = {}) {
  const seen = [];
  const provider = await listen(createServer(async (request, response) => {
    let body = "";
    for await (const chunk of request) body += chunk;
    seen.push({ url: request.url, headers: request.headers, body: JSON.parse(body) });
    const [status, reply] = respond(seen.length);
    response.writeHead(status, { "content-type": "application/json" }).end(JSON.stringify(reply));
  }));
  const { default: Anthropic } = await import("../../server/node_modules/@anthropic-ai/sdk/index.mjs");
  const client = new Anthropic({ apiKey: "test-key", baseURL: provider, maxRetries: 0, timeout: 3000 });
  const lines = [];
  const site = await listen(createApp({ ...base, ai: SETTINGS }, { assistant: createAssistant({ client, budget, settings: SETTINGS }), budget, log: (line) => lines.push(line) }));
  const ask = (text, headers = {}) => fetch(`${site}/api/understand`, { method: "POST", headers: { "content-type": "application/json", origin: ORIGIN, ...headers }, body: JSON.stringify({ text }) });
  return { ask, seen, budget, lines, site };
}

test("a request goes to the provider and comes back as a checked form", async () => {
  const { ask, seen, budget, site } = await setup(() => [200, answer({ ...FULL, use: "<script>", extra: "x" })]);
  const response = await ask("מחשב לגיימינג ב-5000");
  assert.equal(response.status, 200);
  assert.deepEqual((await response.json()).request, { ...FULL, use: null });
  assert.equal(seen[0].body.model, "test-model");
  assert.deepEqual(seen[0].body.messages, [{ role: "user", content: "מחשב לגיימינג ב-5000" }]);
  assert.deepEqual(seen[0].body.output_config.format.schema, SCHEMA);
  assert.match(seen[0].headers["anthropic-beta"], /server-side-fallback/);
  assert.equal(budget.usage().today.usd.toFixed(4), "0.0056");
  assert.deepEqual(await (await fetch(`${site}/data/features.json`)).json(), { assistant: true });
});
test("bad input, other sites and too many requests never reach the provider", async () => {
  const { ask, seen, site } = await setup(() => [200, answer(FULL)]);
  assert.equal((await ask("x".repeat(501))).status, 400);
  assert.equal((await ask("x", { origin: "https://evil.test" })).status, 403);
  assert.equal((await fetch(`${site}/api/understand`)).status, 405);
  await ask(""); await ask("");
  assert.equal((await ask("ok")).status, 429);
  assert.equal(seen.length, 0);
});
test("provider failures are reported, and only unbilled ones are refunded", async () => {
  for (const [reply, status, refunded] of [[[529, { type: "error", error: { type: "overloaded_error", message: "x" } }], 502, false], [[429, { type: "error", error: { type: "rate_limit_error", message: "x" } }], 503, true], [[200, answer(FULL, { stop_reason: "refusal", content: [] })], 422, false], [[200, answer(FULL, { stop_reason: "max_tokens" })], 502, false], [[200, answer(FULL, { content: [{ type: "text", text: "{" }] })], 502, false]]) {
    const { ask, budget, lines } = await setup(() => reply);
    assert.equal((await ask("סוד פרטי")).status, status);
    assert.equal(budget.usage().today.usd === 0, refunded);
    assert.ok(!lines.join().includes("סוד"), "the visitor's text is not logged");
  }
});
test("no call is made when the budget is used up", async () => {
  const { ask, seen } = await setup(() => [200, answer(FULL)], { budget: createBudget({ dailyUsd: 0.001, monthlyUsd: 1 }) });
  assert.equal((await ask("מחשב")).status, 503);
  assert.equal(seen.length, 0);
});

test("the server: files, headers, private paths, sign-in", async () => {
  const site = await listen(createApp({ ...base, adminPassword: "correct horse battery" }));
  const home = await fetch(`${site}/`);
  assert.equal(home.status, 200);
  assert.match(home.headers.get("content-security-policy"), /frame-ancestors 'none'/);
  assert.equal((await fetch(`${site}/builder`, { redirect: "manual" })).headers.get("location"), "/builder/");
  for (const path of ["/server/index.mjs", "/package.json", "/.git/config", "/%2e%2e/etc/passwd", "/..%2f..%2fetc/passwd", "/scripts/scan.mjs", "/%", "/nope/"]) assert.equal((await fetch(site + path)).status, 404, path);
  assert.equal((await fetch(`${site}/api/understand`, { method: "POST" })).status, 404);
  assert.equal((await fetch(`${site}/admin/`)).status, 401);
  const sign = (password) => fetch(`${site}/admin/`, { headers: { authorization: `Basic ${Buffer.from(`owner:${password}`).toString("base64")}` } });
  assert.equal((await sign("wrong")).status, 401);
  assert.match(await (await sign("correct horse battery")).text(), /ניהול נתונים/);
  for (let index = 0; index < 10; index += 1) await sign("wrong");
  assert.equal((await sign("wrong")).status, 429);
  assert.equal((await sign("correct horse battery")).status, 429, "a right guess does not get through while blocked");
});
test("the dashboard does not exist without a password", async () => assert.equal((await fetch(`${await listen(createApp(base))}/admin/`)).status, 404));
