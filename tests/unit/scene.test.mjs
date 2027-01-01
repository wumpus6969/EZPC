import assert from "node:assert/strict";
import { test } from "node:test";
import { layout } from "../../js/scene/layout.js";
import { look } from "../../js/scene/looks.js";
import { library } from "../../js/scene/models.js";
import { Box3, Vector3 } from "../../js/vendor/three.js";

const part = (specs) => ({ specs: Object.fromEntries(Object.entries(specs).map(([key, value]) => [key, { value }])) });
const full = {
  cpu: part({}), motherboard: part({ formFactor: "ATX", dimmSlots: 4 }), memory: part({ modules: 2, heightMm: 44 }), gpu: part({ lengthMm: 304, slots: 3, heightMm: 137 }), storage: part({ placement: "M.2" }),
  psu: part({ formFactor: "ATX" }), case: part({ motherboardFormFactors: ["ATX", "Micro-ATX"], maxGpuLengthMm: 360, maxCoolerHeightMm: 170 }), cooler: part({ type: "air", heightMm: 158 }),
};
const size = (object) => new Box3().setFromObject(object).getSize(new Vector3());

test("a stated size is used as it is, and a missing one is marked as typical", () => {
  const plan = layout(full);
  assert.deepEqual(plan.sizes.gpu.lengthMm, { value: 304, known: true });
  assert.deepEqual(plan.at.gpu.size, [304, 3 * 20.32, 137]);
  assert.equal(layout({ ...full, gpu: part({}) }).sizes.gpu.lengthMm.known, false);
});
test("every part of a common build stands inside the case, and parts do not run into each other", () => {
  for (const board of ["ATX", "Micro-ATX", "Mini-ITX"]) for (const cooler of [part({ type: "air", heightMm: 158 }), part({ type: "liquid", radiatorMm: 240 }), part({ type: "liquid", radiatorMm: 360 })]) {
    const plan = layout({ ...full, motherboard: part({ formFactor: board }), cooler });
    const { inside, at } = plan;
    for (const [slot, place] of Object.entries(at)) if (place.size && slot !== "cpu") {
      const [x, y, z] = place.kind === "air" ? [place.size[0] / 2, place.size[1] / 2, place.height] : place.size;
      assert.ok(place.x + x <= inside.depth && place.y + y <= inside.height && place.z + z <= inside.width + 12 && place.y >= 0, `${board} ${slot} ${JSON.stringify(place)} in ${JSON.stringify(inside)}`);
    }
    assert.ok(at.gpu.y > plan.floor - 4, `${board}: the card stays above the power supply`);
    assert.ok(at.gpu.y + at.gpu.size[1] < at.cpu.y, `${board}: the card stays below the processor`);
  }
});
test("a card longer than the case allows sticks out by the difference", () => assert.equal(layout({ ...full, gpu: part({ lengthMm: 380 }) }).at.gpu.over, 20));
test("the drawings have the measurements they were given", () => {
  const kit = library();
  const plan = layout(full);
  const gpu = size(kit.gpu(plan.at.gpu, full.gpu, plan));
  assert.ok(Math.abs(gpu.x - 304) < 1 && Math.abs(gpu.y - 3 * 20.32) < 3, JSON.stringify(gpu));
  const memory = size(kit.memory(plan.at.memory, full.memory, plan));
  assert.ok(Math.abs(memory.z - 44) < 1 && Math.abs(memory.y - 133.35) < 1, JSON.stringify(memory));
  const cooler = size(kit.cooler(plan.at.cooler, full.cooler, plan));
  assert.ok(Math.abs(cooler.z - 150) < 2, JSON.stringify(cooler));
  assert.ok(Math.abs(size(kit.motherboard(plan.at.motherboard, full.motherboard, plan)).y - 305) < 2);
});
test("a product is drawn in the look of its own line, and an unknown one in a plain look", () => {
  const named = (manufacturer, name, specs = {}) => ({ manufacturer, name, ...part(specs) });
  const kit = library();
  const triangles = (object) => {
    let sum = 0;
    object.traverse((node) => { if (node.geometry) sum += (node.geometry.index ?? node.geometry.attributes.position).count / 3; });
    return sum;
  };
  const cards = [named("ASUS", "ASUS ROG Astral GeForce RTX 5090"), named("Sapphire", "Sapphire NITRO+ Radeon RX 9070 XT"), named("Nobody", "Nobody Card 1")].map((gpu) => look("gpu", gpu));
  assert.equal(new Set(cards.map((card) => JSON.stringify(card))).size, 3);
  // A whole build stays light enough for a phone, and no corner of it is missing a place.
  const build = { ...full, gpu: named("ASUS", "ASUS ROG Astral GeForce RTX 5090", { lengthMm: 357, slots: 3.8, heightMm: 149 }), case: named("Lian Li", "Lian Li O11 Vision", { maxGpuLengthMm: 455 }), cooler: named("NZXT", "NZXT Kraken Elite 360", { type: "liquid", radiatorMm: 360 }) };
  const plan = layout(build);
  let sum = 0;
  for (const [slot, place] of Object.entries(plan.at)) if (kit[slot] && build[slot]) {
    const model = kit[slot](place, build[slot], plan);
    const { x, y, z } = size(model);
    assert.ok([x, y, z].every((value) => Number.isFinite(value) && value > 0), slot);
    sum += triangles(model);
  }
  assert.ok(sum > 20_000 && sum < 400_000, `${sum} triangles`);
  const { x, long } = plan.at.cooler;
  assert.ok(x + long <= plan.inside.depth, `the radiator stays inside the case: ${x} + ${long} in ${plan.inside.depth}`);
});
