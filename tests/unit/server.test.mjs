import assert from "node:assert/strict";
import { once } from "node:events";
import { createServer } from "node:http";
import { after, test } from "node:test";
import { createAssistant, SCHEMA } from "../../server/assistant.mjs";
import { createApp, readConfig } from "../../server/index.mjs";
import { createAdvisor, createTools, modelNames, showNames, unknownAmount } from "../../server/advisor.mjs";
import { createScheduler, scanEnvironment } from "../../server/scheduler.mjs";
import { alerts, adminData } from "../../server/admin.mjs";
import { store, priceOf } from "./helpers.mjs";
import { createBudget, createRateLimit } from "../../server/limits.mjs";

const tools = createTools(store);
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
  const site = await listen(createApp({ ...base, ai: SETTINGS }, { assistant: createAssistant({ client, budget, settings: SETTINGS }), advisor: createAdvisor({ client, budget, settings: SETTINGS, getTools: () => tools }), budget, log: (line) => lines.push(line) }));
  const ask = (text, headers = {}) => fetch(`${site}/api/understand`, { method: "POST", headers: { "content-type": "application/json", origin: ORIGIN, ...headers }, body: JSON.stringify({ text }) });
  const advise = (body) => fetch(`${site}/api/advise`, { method: "POST", headers: { "content-type": "application/json", origin: ORIGIN }, body: JSON.stringify({ lang: "he", products: [], ...body }) });
  return { advise, ask, seen, budget, lines, site };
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

const reply = (content, stop_reason = "end_turn") => [200, answer({}, { stop_reason, content })];
const say = (text) => reply([{ type: "text", text }]);
const use = (name, input) => reply([{ type: "tool_use", id: "tu_1", name, input }], "tool_use");
const cpu = store.products.find((product) => product.category === "cpu" && /9800X3D$/.test(product.name) && priceOf(product));
test("a question: the model searches the catalogue, and the answer links to a real product", async () => {
  const { advise, seen, budget } = await setup((n) => (n === 1 ? use("search_products", { query: "9800x3d", category: "cpu" }) : say(`המעבד הזה [[${cpu.id}]] עולה ₪${priceOf(cpu)}.`)));
  const response = await advise({ question: "כמה עולה 9800X3D?" });
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), { answer: `המעבד הזה ${cpu.name} עולה ₪${priceOf(cpu)}.`, products: [{ id: cpu.id, name: cpu.name }] });
  assert.ok(seen[1].body.messages[2].content[0].content.includes(cpu.id), "the tool result came from the catalogue");
  assert.deepEqual(seen[0].body.tools.map((tool) => tool.name), ["search_products", "product_details", "check_build", "suggest_build"]);
  assert.equal(budget.usage().today.calls, 2, "every call is paid from the budget");
  assert.deepEqual(budget.usage().outcomes.map(({ kind, code, n }) => [kind, code, n]), [["advise", "ok", 1]]);
});
test("an invented price or product is not shown", async () => {
  for (const text of ["הוא עולה ₪123,456.", `[[${cpu.id}]] מתאים.`, "[[made-up-product]] is good."]) assert.equal((await (await setup(() => say(text))).advise({ question: "מה כדאי?" })).status, 502, text);
  assert.equal(unknownAmount("₪300 more, 1,300 ₪ in total", new Set([1000, 1300])), null);
  assert.equal(unknownAmount("₪301.5", new Set([1000, 1300])), 301.5);
});
test("bad questions never reach the provider, and a loop of tool calls ends", async () => {
  const { advise, seen } = await setup(() => use("no_such_tool", {}));
  for (const bad of [{ question: "" }, { question: "x".repeat(501) }]) assert.equal((await advise(bad)).status, 400);
  assert.equal(seen.length, 0);
  assert.equal((await advise({ question: "hi", lang: "en", turns: [{ question: "a", answer: "b" }] })).status, 502);
  assert.equal(seen.length, 6);
  assert.match(seen[0].body.messages[0].content, /earlier_questions/);
});
test("the tools: only products on sale, honest compatibility, no surprise input", () => {
  const { products } = tools.run("search_products", { query: "", category: "gpu", max_price: 3000 });
  assert.ok(products.length && products.every((row) => row.price_ils > 0 && row.price_ils <= 3000));
  const { parts } = tools.run("suggest_build", { use: "gaming", resolution: "1440p", budget: 8000 });
  assert.notEqual(tools.run("check_build", { ids: parts.map((part) => part.id) }).status, "incompatible");
  for (const [name, input] of [["constructor", {}], ["search_products", { query: "x", category: "__proto__" }], ["check_build", { ids: "x" }], ["suggest_build", { use: "x", budget: 1 }], ["search_products", null]]) assert.ok(tools.run(name, input).error, name);
});

test("scheduled updates: full and popular in turn, never two at once, no server secrets in the scan", async () => {
  let clock = Date.parse("2027-01-01T00:00:00Z");
  const runs = [];
  let updates = 0;
  const codes = {};
  const scheduler = createScheduler({ now: () => clock, log: () => {}, onUpdate: () => { updates += 1; }, run: async ([script, ...args]) => { runs.push([script.replace("scripts/", ""), ...args].join(" ")); return codes[script] ?? 0; } });
  await Promise.all([scheduler.tick(), scheduler.tick()]);
  assert.deepEqual(runs, ["update-rates.mjs", "scan.mjs", "check-offers.mjs", "check-data.mjs", "build-pages.mjs --data-only"]);
  await scheduler.tick();
  assert.equal(runs.length, 5, "nothing is due");
  clock += 7 * 3_600_000;
  codes["scripts/check-data.mjs"] = 1;
  await scheduler.tick();
  assert.deepEqual(runs.slice(5), ["scan.mjs --scope popular", "check-data.mjs"]);
  assert.equal(updates, 1, "data that fails the check is not published");
  assert.deepEqual(scanEnvironment({ PATH: "p", ANTHROPIC_API_KEY: "k", EZPC_ADMIN_PASSWORD: "x", FEED_KSP: "f" }), { PATH: "p", FEED_KSP: "f" });
});
test("the dashboard says what needs a person", async () => {
  const data = await adminData();
  const [first] = data.retailers;
  const failed = { ...data, retailers: [{ ...first, retailer: { ...first.retailer, enabled: true }, scan: { result: "refused", error: "HTTP 403", lastSuccess: "2026-01-01T00:00:00Z" } }], links: { broken: [[]] } };
  assert.equal(alerts(failed, { last: { published: false } }).length, 4);
});
test("scan reports and other owner files are not public", async () => {
  const site = await listen(createApp(base));
  for (const name of ["status", "prices", "quarantine", "price-history", "update-policy", "archive", "quality", "quality-decisions", "../server/index"]) assert.equal((await fetch(`${site}/data/${name}.json`)).status, 404, name);
  for (const name of ["shop/cpu", "home", "retailers", "search-index", "cost-rules", "features"]) assert.equal((await fetch(`${site}/data/${name}.json`)).status, 200, name);
  const { headers } = await fetch(`${site}/data/home.json`);
  assert.equal((await fetch(`${site}/data/home.json`, { headers: { "if-none-match": headers.get("etag") } })).status, 304, "an unchanged file is not sent again");
});

test("an answer never has a hole where a product's name belongs", () => {
  const names = { "iphone-13": "Apple iPhone 13 128GB", cpu: "AMD Ryzen 7 9800X3D", board: "MSI PRO A620AM-B EVO", ssd: 'MAXSUN SSD X8 1TB 2.5" SATA III' };
  const show = (text) => showNames(text, (id) => names[id]);
  assert.equal(show("המחיר של [[iphone-13]] ב-TechTalk הוא ₪1889."), "המחיר של Apple iPhone 13 128GB ב-TechTalk הוא ₪1889.");
  assert.equal(show("[[cpu]] הוא בתושבת AM5, ואילו [[board]] לא."), "AMD Ryzen 7 9800X3D הוא בתושבת AM5, ואילו MSI PRO A620AM-B EVO לא.");
  assert.equal(show("מתאים ל[[board]]."), "מתאים ל-MSI PRO A620AM-B EVO.");
  assert.equal(show("ה-Ryzen 7 9800X3D [[cpu]] עולה"), "ה-Ryzen 7 9800X3D עולה");
  assert.equal(show("AMD Ryzen 7 9800X3D ([[cpu]]), fast"), "AMD Ryzen 7 9800X3D, fast");
  assert.equal(show('The MAXSUN SSD X8 1TB 2.5" ([[ssd]]) costs'), 'The MAXSUN SSD X8 1TB 2.5" costs');
  assert.equal(show("**[[cpu]]** or [[board]]"), "**AMD Ryzen 7 9800X3D** or MSI PRO A620AM-B EVO");
  assert.equal(show("(הזול הוא [[cpu]])"), "(הזול הוא AMD Ryzen 7 9800X3D)");
});
test("an answer that fails a check is written again once, and the second one is checked too", async () => {
  const priced = (price) => `AMD Ryzen 7 9800X3D [[${cpu.id}]] costs ₪${price}`;
  const run = (second) => setup((n) => (n === 1 ? use("search_products", { query: "9800x3d", category: "cpu" }) : say(n === 2 ? priced(77777) : second)));
  const good = await run(priced(priceOf(cpu)));
  assert.equal((await (await good.advise({ question: "9800X3D?", lang: "en" })).json()).answer, `AMD Ryzen 7 9800X3D costs ₪${priceOf(cpu)}`);
  assert.equal(good.seen.length, 3);
  assert.match(good.seen[2].body.messages.at(-1).content, /77777/);
  const bad = await run(priced(88888));
  assert.equal((await bad.advise({ question: "9800X3D?", lang: "en" })).status, 502);
  assert.equal(bad.seen.length, 3, "only one correction");
});
test("a part that the answer left out of a build is still in the verdict and in the sum", async () => {
  const wanted = { use: "gaming", resolution: "1440p", budget: 8000 };
  const { parts, total_ils: total } = tools.run("suggest_build", wanted);
  const text = `${parts.slice(0, 3).map((part) => `${part.name} [[${part.id}]]`).join(", ")}. ₪${total}`;
  const body = await (await (await setup((n) => (n === 1 ? use("suggest_build", wanted) : say(text)))).advise({ question: "מחשב לגיימינג ב־8000 ₪" })).json();
  assert.equal(Object.keys(body.build.parts).length, parts.length);
  assert.ok(Math.abs(body.build.total - total) < 1);
  assert.equal(body.products.length, parts.length);
});
test("model names in a text", () => {
  assert.deepEqual(modelNames("ה-RTX 5070 Ti ו־i5-14600KF, Ryzen 7 9800X3D, Core Ultra 7 265K, RX9070 GRE, 7800XT"), ["5070ti", "14600kf", "9800x3d", "265k", "9070gre", "7800xt"]);
  assert.deepEqual(modelNames("DDR5 6000 MHz, 1440p, PCIe 5.0, LGA1700, 750W, ₪8,000, RTX 5070 GAMING"), ["5070"]);
});
test("a build from the assistant: catalogue parts only, judged by the site's own engines", async () => {
  const wanted = { use: "gaming", resolution: "1440p", budget: 8000 };
  const { parts, total_ils: total } = tools.run("suggest_build", wanted);
  const text = `${parts.map((part) => `${part.name} [[${part.id}]]`).join(", ")}. ₪${total}`;
  const body = await (await (await setup((n) => (n === 1 ? use("suggest_build", wanted) : say(text)))).advise({ question: "מחשב לגיימינג ב־8000 ₪" })).json();
  assert.ok(Math.abs(body.build.total - total) < 1);
  assert.notEqual(body.build.status, "incompatible");
  assert.deepEqual(Object.values(body.build.parts).sort(), parts.map((part) => part.id).sort());
  for (const id of Object.values(body.build.parts)) assert.ok(store.products.some((product) => product.id === id && priceOf(product)), id);

  // A real-looking card that the tools did not return never reaches the visitor, with or without an id.
  const invented = await (await setup((n) => (n === 1 ? use("suggest_build", wanted) : say(`${text} או RTX 6095 Ti.`)))).advise({ question: "מחשב לגיימינג" });
  assert.equal(invented.status, 502);

  // The model says that two parts fit. The engine says that they do not, and its verdict is what the page gets.
  const socket = (product) => product.specs.socket?.value;
  const am5 = store.products.find((product) => product.category === "cpu" && socket(product) === "AM5" && priceOf(product));
  const intel = store.products.find((product) => product.category === "motherboard" && socket(product) === "LGA1700" && priceOf(product));
  const wrong = await (await (await setup((n) => (n === 1 ? use("product_details", { ids: [am5.id, intel.id] }) : say(`הם מתאימים [[${am5.id}]] [[${intel.id}]].`)))).advise({ question: "מתאים?" })).json();
  assert.equal(wrong.build.status, "incompatible");
});
