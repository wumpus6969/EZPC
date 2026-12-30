import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { test } from "node:test";
import { checkBuild } from "../../js/compat.js";

const SOURCE = "https://manufacturer.example/spec";
const part = (id, specs, verified = true) => ({
  id,
  specs: Object.fromEntries(Object.entries(specs).map(([key, value]) => [key, { value, source: verified ? SOURCE : "catalog-text", verifiedOn: verified ? "2026-12-30" : null }])),
});
// Invented fixture parts, not real products.
const build = (over = {}) => ({
  CPU: part("cpu-a", { socket: "AM5", tdpW: 120 }),
  Motherboard: part("board-a", { socket: "AM5", memoryType: "DDR5", formFactor: "ATX", supportedCpus: { "cpu-a": "F1" }, dimmSlots: 4, maxMemoryGb: 192, sataPorts: 4, m2Slots: [{ sizes: ["2280"], interfaces: ["NVMe"] }] }),
  Memory: part("mem-a", { memoryType: "DDR5", modules: 2, capacityGb: 32, heightMm: 40 }),
  GPU: part("gpu-a", { powerW: 250, lengthMm: 300, heightMm: 130, slots: 2.5, recommendedPsuW: 650, powerConnectors: { "12V-2x6": 1 } }),
  Storage: part("ssd-a", { placement: "internal", interface: "NVMe", m2Size: "2280" }),
  PSU: part("psu-a", { wattageW: 750, formFactor: "ATX", gpuConnectors: { "12V-2x6": 1 } }),
  Case: part("case-a", { motherboardFormFactors: ["ATX", "Micro-ATX"], maxGpuLengthMm: 360, maxGpuHeightMm: 160, expansionSlots: 7, maxCoolerHeightMm: 170, radiatorSizesMm: [240, 360], psuFormFactors: ["ATX"] }),
  Cooler: part("cooler-a", { type: "air", sockets: ["AM5"], ratedW: 200, heightMm: 158, maxMemoryHeightMm: 45 }),
  ...over,
});
const statusOf = (parts, id) => checkBuild(parts).checks.find((check) => check.id === id)?.status;

test("a fully verified matching build is compatible", () => {
  const result = checkBuild(build());
  assert.deepEqual(result.checks.filter((check) => check.status !== "compatible"), []);
  assert.equal(result.status, "compatible");
});

for (const [name, over, id] of [
  ["socket", { CPU: part("cpu-a", { socket: "AM4", tdpW: 65 }) }, "cpu-socket"],
  ["CPU not on the support list", { CPU: part("cpu-b", { socket: "AM5", tdpW: 65 }) }, "cpu-bios"],
  ["DDR4 kit in a DDR5 board", { Memory: part("m", { memoryType: "DDR4", modules: 2, capacityGb: 32, heightMm: 40 }) }, "memory-type"],
  ["too many modules", { Memory: part("m", { memoryType: "DDR5", modules: 8, capacityGb: 32, heightMm: 40 }) }, "memory-slots"],
  ["too much memory", { Memory: part("m", { memoryType: "DDR5", modules: 4, capacityGb: 256, heightMm: 40 }) }, "memory-capacity"],
  ["long card", { GPU: part("g", { powerW: 250, lengthMm: 361 }) }, "gpu-length"],
  ["small power supply", { PSU: part("p", { wattageW: 300 }) }, "psu-load"],
  ["below the card maker's recommendation", { PSU: part("p", { wattageW: 600 }) }, "psu-gpu-recommendation"],
  ["missing power connector", { PSU: part("p", { wattageW: 750, gpuConnectors: { "8-pin": 3 } }) }, "psu-connectors"],
  ["power supply shape", { PSU: part("p", { wattageW: 750, formFactor: "SFX" }) }, "psu-case"],
  ["ATX board in a Micro-ATX case", { Case: part("c", { motherboardFormFactors: ["Micro-ATX", "Mini-ITX"] }) }, "board-case"],
  ["M.2 size", { Storage: part("s", { placement: "internal", interface: "NVMe", m2Size: "2230" }) }, "storage-m2"],
  ["external drive", { Storage: part("s", { placement: "external", interface: "USB" }) }, "storage"],
  ["cooler socket", { Cooler: part("k", { type: "air", sockets: ["AM4"] }) }, "cooler-socket"],
  ["cooler capacity", { Cooler: part("k", { type: "air", sockets: ["AM5"], ratedW: 95 }) }, "cooler-thermal"],
  ["tall cooler", { Cooler: part("k", { type: "air", heightMm: 171 }) }, "cooler-height"],
  ["radiator", { Cooler: part("k", { type: "liquid", radiatorMm: 420 }) }, "cooler-radiator"],
]) {
  test(`incompatible: ${name}`, () => {
    assert.equal(statusOf(build(over), id), "incompatible");
    assert.equal(checkBuild(build(over)).status, "incompatible");
  });
}

test("matching but unverified facts are never called compatible", () => {
  const parts = build({ CPU: part("cpu-a", { socket: "AM5", tdpW: 120 }, false) });
  assert.equal(statusOf(parts, "cpu-socket"), "unverified");
  assert.equal(checkBuild(parts).status, "not-verified");
});

test("a verification date without a source URL does not count", () => {
  const parts = build();
  parts.CPU.specs.socket.source = "someone said so";
  assert.equal(statusOf(parts, "cpu-socket"), "unverified");
});

test("missing facts are reported, never approved and never shown as undefined", () => {
  const empty = Object.fromEntries(Object.keys(build()).map((key) => [key, part(key, {})]));
  const result = checkBuild(empty);
  assert.equal(result.status, "not-verified");
  assert.ok(result.checks.every((check) => check.status === "missing"));
  assert.doesNotMatch(JSON.stringify(result), /undefined|null|NaN/);
});

test("three unrelated parts are an incomplete build, not a compatible one", () => {
  const { GPU, PSU, Case } = build();
  assert.equal(checkBuild({ GPU, PSU, Case }).status, "incomplete");
});

test("thin power margin and shared lanes need confirmation", () => {
  assert.equal(statusOf(build({ PSU: part("p", { wattageW: 400 }) }), "psu-load"), "unverified");
  const board = build().Motherboard;
  board.specs.m2Slots.value = [{ sizes: ["2280"], interfaces: ["NVMe"], sharesLanesWith: "SATA ports 5-6" }];
  assert.equal(statusOf(build({ Motherboard: board }), "storage-m2"), "unverified");
});

test("without a cooler the result stays unverified", () => {
  assert.equal(checkBuild(build({ Cooler: undefined })).status, "not-verified");
});

test("real catalog: every CPU and motherboard pair is judged by its sockets", async () => {
  const { products } = JSON.parse(await readFile(new URL("../../data/catalog.json", import.meta.url), "utf8"));
  const pick = (category) => products.filter((product) => product.category === category);
  let pairs = 0;
  for (const CPU of pick("CPU")) {
    for (const Motherboard of pick("Motherboard")) {
      const nameSocket = (product) => /\b(AM4|AM5|LGA1700|LGA1851)\b/.exec(product.name)[1];
      const expected = nameSocket(CPU) === nameSocket(Motherboard) ? "unverified" : "incompatible";
      assert.equal(statusOf({ CPU, Motherboard }, "cpu-socket"), expected, `${CPU.name} + ${Motherboard.name}`);
      pairs += 1;
    }
  }
  assert.ok(pairs > 700);
});
