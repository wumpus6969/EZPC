import assert from "node:assert/strict";
import { test } from "node:test";
import { buildCost, clean, decode, encode } from "../../js/build-state.js";
import { checkBuild, nextActions, REQUIRED } from "../../js/compat.js";
import { recommendBuild, recommendLaptops, recommendPhones, SHARES, upgradeOptions } from "../../js/recommend.js";
import { isVerified } from "../../js/store-core.js";
import { cleanRequest, missingInfo, RESOLUTIONS, understand, USES } from "../../js/understand.js";
import { byId, store } from "./helpers.mjs";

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

for (const use of USES) for (const resolution of use === "gaming" ? RESOLUTIONS : [null]) test(`recommended build for ${use} ${resolution ?? ""} has every part and no conflict`, () => {
  const answer = recommendBuild({ use, resolution, budget: null, current: {} }, { products });
  assert.ok(answer.ok);
  for (const slot of REQUIRED) assert.ok(answer.parts[slot], slot);
  assert.notEqual(checkBuild(answer.parts).status, "incompatible");
  assert.deepEqual(recommendBuild({ use, resolution, budget: null, current: {} }, { products }).parts, answer.parts);
});
test("the budget verdict uses real prices only", () => {
  const request = { use: "office", budget: 3000, current: {} };
  assert.equal(recommendBuild(request, { products }).budget, "unverified");
  assert.equal(recommendBuild(request, { products, priceOf: () => 100 }).budget, "within");
  assert.equal(recommendBuild(request, { products, priceOf: () => 1000 }).budget, "over");
});
test("an owned part stays in the recommendation", () => {
  const cpu = byId.get("amd-ryzen-7-9800x3d-8-core-am5-processor");
  assert.equal(recommendBuild({ use: "gaming", resolution: "1440p", current: {} }, { products, owned: { cpu } }).parts.cpu.id, cpu.id);
});
test("budget shares add up", () => { for (const share of Object.values(SHARES)) assert.ok(Math.abs(Object.values(share).reduce((a, b) => a + b, 0) - 1) < 0.001); });
test("phones and laptops follow the chosen system", () => {
  const phones = recommendPhones({ os: "Android", priority: "battery" }, { products });
  assert.ok(phones.ok && phones.picks.every(({ product }) => product.specs.os.value === "Android"));
  assert.ok(recommendLaptops({ use: "study" }, { products }).ok);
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
