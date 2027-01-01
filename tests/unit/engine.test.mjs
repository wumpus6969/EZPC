import assert from "node:assert/strict";
import { test } from "node:test";
import { buildCost, clean, decode, encode } from "../../js/build-state.js";
import { checkBuild, nextActions, REQUIRED } from "../../js/compat.js";
import { recommendBuild, recommendLaptops, recommendMonitors, recommendPhones, recommendTablets, upgradeOptions } from "../../js/recommend.js";
import { isVerified } from "../../js/store-core.js";
import { cleanRequest, missingInfo, RESOLUTIONS, understand, USES } from "../../js/understand.js";
import { byId, priceOf, store } from "./helpers.mjs";

const { products } = store;
const spec = (value, verified = true) => ({ value, source: verified ? "https://maker.test" : null, verifiedOn: verified ? "2026-12-30" : null, by: verified ? "maker" : null });
const part = (id, specs) => ({ id, specs: Object.fromEntries(Object.entries(specs).map(([key, value]) => [key, spec(value)])) });
const full = () => ({
  cpu: part("c", { socket: "AM5", family: "Ryzen 9000", maxPowerW: 120, basePowerW: 65, integratedGraphics: true }),
  motherboard: part("b", { socket: "AM5", supportedCpus: { c: "1.20" }, memoryType: "DDR5", dimmSlots: 4, maxMemoryGb: 128, formFactor: "ATX", sataPorts: 4, m2Slots: [{ sizes: ["2280"], interfaces: ["NVMe"] }] }),
  memory: part("m", { memoryType: "DDR5", modules: 2, capacityGb: 32, heightMm: 35 }),
  storage: part("s", { interface: "NVMe", m2Size: "2280" }),
  psu: part("p", { wattageW: 750, gpuConnectors: { "16-pin": 1 }, formFactor: "ATX" }),
  case: part("k", { motherboardFormFactors: ["ATX"], maxGpuLengthMm: 320, expansionSlots: 7, maxCoolerHeightMm: 165, psuFormFactors: ["ATX"] }),
  cooler: part("f", { type: "air", sockets: ["AM5"], ratedW: 200, heightMm: 158, maxMemoryHeightMm: 40 }),
});
const status = (parts, id) => checkBuild(parts).checks.find((check) => check.id === id)?.status;

test("a complete build with verified facts is compatible", () => assert.equal(checkBuild(full()).status, "compatible"));
for (const [name, change, id] of [
  ["wrong socket", (parts) => { parts.cpu.specs.socket = spec("AM4"); }, "cpu-socket"],
  ["processor not on the board's list", (parts) => { parts.cpu.id = "other"; }, "cpu-bios"],
  ["wrong memory", (parts) => { parts.memory.specs.memoryType = spec("DDR4"); }, "memory-type"],
  ["too many modules", (parts) => { parts.memory.specs.modules = spec(8); }, "memory-slots"],
  ["board larger than the case", (parts) => { parts.case.specs.motherboardFormFactors = spec(["Mini-ITX"]); }, "board-case"],
  ["tall cooler", (parts) => { parts.cooler.specs.heightMm = spec(170); }, "cooler-height"],
  ["weak cooler", (parts) => { parts.cooler.specs.ratedW = spec(50); }, "cooler-thermal"],
  ["small supply", (parts) => { parts.psu.specs.wattageW = spec(100); }, "psu-load"],
  ["wrong drive size", (parts) => { parts.storage.specs.m2Size = spec("22110"); }, "storage"],
  ["no graphics at all", (parts) => { parts.cpu.specs.integratedGraphics = spec(false); }, "display"],
]) test(`conflict: ${name}`, () => {
  const parts = full();
  change(parts);
  assert.equal(status(parts, id), "incompatible");
  assert.equal(checkBuild(parts).status, "incompatible");
});
test("a missing or unverified fact is never compatible", () => {
  const parts = full();
  delete parts.cooler.specs.heightMm;
  assert.equal(status(parts, "cooler-height"), "missing");
  assert.equal(checkBuild(parts).status, "not-verified");
  const other = full();
  other.cpu.specs.socket = spec("AM5", false);
  assert.equal(status(other, "cpu-socket"), "unverified");
});
test("a fact stated by a store does not count as verified", () => assert.equal(isVerified({ ...spec(1), by: "store" }), false));
test("graphics card length, connectors and supply", () => {
  const gpu = part("g", { lengthMm: 350, slots: 3, chipPowerW: 300, recommendedPsuW: 850, powerConnectors: { "8-pin": 2 } });
  const parts = { ...full(), gpu };
  for (const id of ["gpu-length", "psu-gpu-recommendation", "psu-connectors"]) assert.equal(status(parts, id), "incompatible");
});
test("at most three next steps, conflicts first", () => {
  const parts = full();
  parts.cpu.specs.socket = spec("AM4");
  const steps = nextActions(checkBuild(parts));
  assert.equal(steps[0].kind, "fix");
  assert.ok(steps.length <= 3);
  assert.ok(nextActions(checkBuild({})).length === 1);
});

const ask = (request, extra = {}) => recommendBuild(request, { products, priceOf, ...extra });
for (const use of USES) for (const resolution of use === "gaming" ? RESOLUTIONS : [undefined]) test(`recommended build for ${use} ${resolution ?? ""}: every part is on sale and nothing conflicts`, () => {
  const answer = ask({ use, resolution });
  assert.ok(answer.ok);
  for (const slot of REQUIRED) assert.ok(answer.parts[slot], slot);
  for (const product of Object.values(answer.parts).filter(Boolean)) assert.ok(priceOf(product) > 0, product.id);
  assert.notEqual(checkBuild(answer.parts).status, "incompatible");
  assert.equal(answer.known, Object.values(answer.parts).reduce((sum, product) => sum + (product ? priceOf(product) : 0), 0));
  assert.deepEqual(ask({ use, resolution }).parts, answer.parts);
});
test("a budget is respected, and a larger one never buys a weaker step", () => {
  let before = 0;
  for (const budget of [5000, 8000, 14000]) {
    const answer = ask({ use: "gaming", resolution: "1440p", budget });
    if (answer.budget === "within") assert.ok(answer.known <= budget);
    assert.ok(answer.known >= before);
    before = answer.known;
  }
  const low = ask({ use: "gaming", resolution: "4k", budget: 1000 });
  assert.equal(low.budget, "over");
  assert.ok(!low.cheaper, "the cheapest build is shown");
});
test("alternatives cost less and more than the choice", () => {
  const answer = ask({ use: "gaming", resolution: "1440p", budget: 8000 });
  assert.ok(answer.cheaper.total < answer.known && answer.stronger.total > answer.known);
});
test("without prices nothing is suggested", () => assert.equal(recommendBuild({ use: "office" }, { products }).ok, false));
test("an owned part stays in the suggestion and costs nothing", () => {
  const cpu = byId.get("amd-ryzen-7-9800x3d-8-core-am5-processor") ?? products.find((product) => /9800X3D$/.test(product.modelName));
  const answer = ask({ use: "gaming", resolution: "1440p" }, { owned: { cpu } });
  assert.equal(answer.parts.cpu.id, cpu.id);
  assert.equal(answer.known, Object.entries(answer.parts).reduce((sum, [slot, product]) => sum + (slot === "cpu" || !product ? 0 : priceOf(product)), 0));
});
test("phones and laptops follow the chosen system", () => {
  const phones = recommendPhones({ os: "Android", priority: "battery" }, { products, priceOf });
  assert.ok(phones.ok && phones.picks.every(({ product }) => product.specs.os.value === "Android"));
  assert.ok(recommendLaptops({ use: "study" }, { products, priceOf }).ok);
});
test("upgrade options respect the socket and the stated limits", () => {
  assert.ok(upgradeOptions("cpu", { socket: "AM4" }, products).same.every((product) => product.specs.socket.value === "AM4"));
  const { fits } = upgradeOptions("gpu", { psuW: 550, maxGpuLengthMm: 250 }, products);
  assert.ok(fits.every(({ product }) => (product.specs.recommendedPsuW?.value ?? 0) <= 550 && (product.specs.lengthMm?.value ?? 0) <= 250));
});

for (const [text, expected] of [
  ["יש לי תקציב של 5,000 שקל ואני רוצה מחשב לגיימינג", { type: "pc", budget: 5000, use: "gaming" }],
  ["מחשב עד 8 אלף לגיימינג ב-1440p", { type: "pc", budget: 8000, resolution: "1440p" }],
  ["מחפש אייפון עם מצלמה טובה עד 4000 ₪", { type: "phone", os: "iOS", priority: "camera", budget: 4000 }],
  ["לפטופ ללימודים", { type: "laptop", use: "study", budget: null }],
  ["I have 5,000 shekels and want a gaming PC", { type: "pc", budget: 5000, use: "gaming" }],
  ["laptop for my studies, budget 4k", { type: "laptop", budget: 4000, use: "study" }],
  ["android phone with a good camera under 3000", { type: "phone", os: "Android", priority: "camera", budget: 3000 }],
  ["computer for video editing", { type: "pc", use: "content" }],
  ["רוצה לשדרג את המעבד, יש לי Ryzen 5 3600 ו RTX 3060", { type: "upgrade", upgrade: "cpu" }],
]) test(`understands: ${text}`, () => assert.partialDeepStrictEqual(understand(text), expected));
test("asks for what is missing and drops unknown values", () => {
  assert.deepEqual(missingInfo(understand("מחשב לגיימינג")), ["resolution", "budget"]);
  assert.deepEqual(cleanRequest({ type: "<script>", budget: "-5", current: { cpu: "<img src=x>" }, os: "BeOS" }), { type: null, budget: null, use: null, resolution: null, os: null, priority: null, current: { cpu: null, gpu: null }, upgrade: null });
});

test("a build survives the address and rejects bad input", () => {
  const build = clean({ parts: { cpu: "a-1", gpu: "../x" }, owned: ["cpu", "zzz"], prices: { cpu: 900, gpu: -1 }, budget: 5000 });
  assert.deepEqual(build, { parts: { cpu: "a-1" }, owned: ["cpu"], prices: { cpu: 900 }, budget: 5000 });
  assert.deepEqual(decode(encode(build)), build);
  assert.equal(encode(build, { prices: false }).has("budget"), false);
});
test("the cost separates known, typed, owned and missing", () => {
  const cost = buildCost(clean({ parts: { cpu: "a", gpu: "b", psu: "c" }, owned: ["psu"], prices: { cpu: 900 }, budget: 500 }), { cpu: {}, gpu: {}, psu: {} }, () => null);
  assert.deepEqual([cost.known, cost.missing, cost.overBudget], [900, ["gpu"], true]);
});

test("the platform answers when the board's own list is unknown, and never as proof", () => {
  const verdict = (family, chipset) => {
    const parts = full();
    parts.cpu.specs.family = spec(family);
    parts.motherboard.specs = { ...parts.motherboard.specs, chipset: spec(chipset) };
    delete parts.motherboard.specs.supportedCpus;
    const check = checkBuild(parts).checks.find(({ id }) => id === "cpu-bios");
    return check.status;
  };
  assert.equal(verdict("Ryzen 9000", "B650"), "unverified");
  assert.equal(verdict("Ryzen 9000", "X870E"), "unverified"); // Facts from the makers themselves are still not this board's list.
  assert.equal(verdict("Intel Core 11th Gen", "H410"), "incompatible");
  assert.equal(verdict("Intel Core 9th Gen", "B250"), "incompatible");
  assert.equal(verdict("Ryzen 9000", "A999"), "missing");
  assert.equal(verdict("Something new", "B650"), "missing");
});
test("monitors and tablets: known facts, inside the budget, no double models", () => {
  for (const use of USES) for (const budget of [900, 2000, 5000]) {
    const { picks } = recommendMonitors({ use, budget }, { products, priceOf });
    assert.equal(new Set(picks.map(({ product }) => product.modelId)).size, picks.length);
    for (const { product, reasons } of picks) {
      assert.ok(priceOf(product) <= budget && product.category === "monitor" && reasons.length);
      if (use === "gaming") assert.ok(product.specs.refreshHz.value >= 144);
    }
  }
  assert.ok(recommendMonitors({ use: "gaming", resolution: "1440p" }, { products, priceOf }).picks.every(({ product }) => product.specs.resolution.value.endsWith("x1440")));
  const tablets = recommendTablets({ os: "iPadOS", budget: 5000 }, { products, priceOf }).picks;
  assert.ok(tablets.length && tablets.every(({ product }) => product.specs.os.value === "iPadOS" && priceOf(product) <= 5000));
});
test("a monitor and a tablet are understood; a graphics card is not a monitor", () => {
  assert.equal(understand("מסך לגיימינג עד 1500 שקל").type, "monitor");
  assert.equal(understand("אייפד עד 3000").os, "iPadOS");
  assert.equal(understand("I need a tablet under 1000").type, "tablet");
  assert.notEqual(understand("מחשב גיימינג עם כרטיס מסך חזק").type, "monitor");
});

test("a card whose length is unknown gets a case with room for the longest card of its chip, and stays unverified", () => {
  // The longest card of each chip keeps its length and is not for sale. Every other length is hidden.
  const cards = store.products.filter((product) => product.category === "gpu" && product.specs.chip && product.specs.lengthMm);
  const longest = new Map();
  for (const card of cards) { const chip = card.specs.chip.value; if (!(longest.get(chip)?.specs.lengthMm.value >= card.specs.lengthMm.value)) longest.set(chip, card); }
  const reference = new Set(longest.values());
  const hidden = store.products.map((product) => { if (product.category !== "gpu" || longest.get(product.specs.chip?.value) === product) return product; const { lengthMm, ...specs } = product.specs; return { ...product, specs }; });
  let seen = 0;
  for (const budget of [6000, 8000, 10000, 14000]) {
    const { ok, parts, compatibility } = recommendBuild({ use: "gaming", resolution: "1440p", budget }, { products: hidden, priceOf: (product) => (reference.has(product) ? null : priceOf(byId.get(product.id))) });
    if (!ok || parts.gpu.specs.lengthMm) continue;
    const need = longest.get(parts.gpu.specs.chip.value)?.specs.lengthMm.value ?? 0;
    seen += 1;
    assert.ok(parts.case.specs.maxGpuLengthMm.value >= need, `${parts.gpu.name} in ${parts.case.name}`);
    assert.notEqual(compatibility.status, "compatible");
  }
  assert.ok(seen > 0);
});
test("full HD in Hebrew letters is a resolution", () => assert.equal(understand("מחשב נייח למשחקים בפול אייצ' די עד 5000").resolution, "1080p"));

test("one plan answers every budget as a fresh recommendation would", async () => {
  const { planBuild } = await import("../../js/recommend.js");
  const { flatten } = await import("../../js/store-core.js");
  const { readFile } = await import("node:fs/promises");
  const files = await Promise.all(["cpu", "motherboard", "memory", "gpu", "storage", "psu", "case", "cooler"].map(async (slot) => JSON.parse(await readFile(new URL(`../../data/shop/${slot}.json`, import.meta.url), "utf8"))));
  const lowest = new Map();
  for (const { offers } of files) for (const { p, price } of offers) lowest.set(p, Math.min(lowest.get(p) ?? Infinity, price));
  const options = { products: files.flatMap(flatten), priceOf: (product) => lowest.get(product.id) ?? null };
  const plan = planBuild({ use: "gaming", resolution: "1440p" }, options);
  const brief = (answer) => [answer.known, answer.budget, ...Object.values(answer.parts).map((part) => part?.id)];
  for (const budget of [3000, 9000, 20000, 9000]) assert.deepEqual(brief(plan(budget)), brief(recommendBuild({ use: "gaming", resolution: "1440p", budget }, options)), String(budget));
});
