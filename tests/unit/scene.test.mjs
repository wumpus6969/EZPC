import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { checkBuild } from "../../js/compat.js";
import { layout } from "../../js/scene/layout.js";
import { look } from "../../js/scene/looks.js";
import { library } from "../../js/scene/models.js";
import { flatten } from "../../js/store-core.js";
import { detail } from "../../js/scene/details.js";
import { withShape } from "../../js/scene/shape.js";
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
test("in builds from the real catalogue no part runs through another one or out of the case", () => {
  const slots = ["case", "motherboard", "cpu", "memory", "gpu", "storage", "psu", "cooler"];
  const catalog = Object.fromEntries(slots.map((slot) => [slot, flatten(JSON.parse(readFileSync(new URL(`../../data/catalog/${slot}.json`, import.meta.url))))]));
  const shapes = JSON.parse(readFileSync(new URL("../../data/shapes.json", import.meta.url)));
  let seed = 7;
  const pick = (list) => list[(seed = (seed * 16807) % 2147483647) % list.length];
  // How far the drawing of one part reaches into the box of another one.
  const depth = (points, box) => points.reduce((most, { x, y, z }) => Math.max(most, Math.min(x - box.min.x, box.max.x - x, y - box.min.y, box.max.y - y, z - box.min.z, box.max.z - z)), 0);
  for (let made = 0; made < 40;) {
    const parts = Object.fromEntries(slots.map((slot) => [slot, withShape(slot, pick(catalog[slot]), shapes)]));
    if (checkBuild(parts).status === "incompatible") continue;
    made += 1;
    const plan = layout(parts);
    const { at, inside } = plan;
    const kit = library();
    const drawn = {};
    for (const slot of ["cpu", "memory", "gpu", "storage", "psu", "cooler"]) if (at[slot]) {
      const group = kit[slot](at[slot], parts[slot], plan);
      const place = at[slot].block ?? at[slot];
      group.position.set(place.x, place.y, place.z);
      group.updateMatrixWorld(true);
      const points = [];
      group.traverse(({ geometry, matrixWorld }) => { const list = geometry?.attributes.position; for (let index = 0; index < (list?.count ?? 0); index += 5) points.push(new Vector3().fromBufferAttribute(list, index).applyMatrix4(matrixWorld)); });
      drawn[slot] = { points, box: new Box3().setFromObject(group) };
    }
    const names = `${Object.values(parts).map((item) => item.name).join(" | ")}`;
    for (const [one, { points }] of Object.entries(drawn)) for (const [other, { box }] of Object.entries(drawn)) if (one !== other && other !== "cooler") assert.ok(depth(points, box) <= 6, `${one} runs into ${other}: ${names}`);
    for (const [slot, { box }] of Object.entries(drawn)) if (slot !== "cooler") assert.ok(box.max.z <= inside.width + 6 && box.min.y >= -4 && box.max.y <= inside.height + 4, `${slot} leaves the case: ${names}`);
    kit.dispose();
  }
});
test("a case that was compared with its maker's pictures is drawn in its own outer size", () => {
  const shapes = JSON.parse(readFileSync(new URL("../../data/shapes.json", import.meta.url)));
  const cases = flatten(JSON.parse(readFileSync(new URL("../../data/catalog/case.json", import.meta.url)))).map((item) => withShape("case", item, shapes)).filter((item) => item.outer && detail("case", item).seen);
  assert.ok(cases.length > 20, `${cases.length} cases`);
  for (const item of cases) {
    const kit = library();
    const drawn = size(kit.case(null, item, layout({ case: item })));
    for (const [index, axis] of ["x", "y", "z"].entries()) assert.ok(Math.abs(drawn[axis] - item.outer[index]) <= 15, `${item.name}: ${axis} is ${Math.round(drawn[axis])} mm and should be ${item.outer[index]} mm`);
    kit.dispose();
  }
});

test("an air cooler and a memory kit that were compared with pictures are drawn in the maker's size", () => {
  const read = (slot) => flatten(JSON.parse(readFileSync(new URL(`../../data/catalog/${slot}.json`, import.meta.url)))).map((item) => withShape(slot, item, {})).filter((item) => item.outer && detail(slot, item).seen && item.specs.type?.value !== "liquid");
  const [coolers, sticks] = [read("cooler"), read("memory")];
  assert.ok(coolers.length > 10 && sticks.length > 5, `${coolers.length} coolers, ${sticks.length} kits`);
  for (const item of coolers) {
    const kit = library();
    const drawn = size(kit.cooler(layout({ cooler: item }).at.cooler, item, {}));
    const wanted = [item.outer[1], item.outer[2], layout({ cooler: item }).at.cooler.height - 8];
    for (const [index, axis] of ["x", "y", "z"].entries()) assert.ok(Math.abs(drawn[axis] - wanted[index]) <= 12, `${item.name}: ${axis} is ${Math.round(drawn[axis])} mm and should be ${wanted[index]} mm`);
    kit.dispose();
  }
  for (const item of sticks) {
    const kit = library();
    const place = layout({ memory: item }).at.memory;
    const drawn = size(kit.memory({ ...place, sticks: [0] }, item));
    for (const [axis, wanted] of [["z", item.outer[0]], ["y", item.outer[1]], ["x", item.outer[2]]]) assert.ok(Math.abs(drawn[axis] - wanted) <= 2, `${item.name}: ${axis} is ${drawn[axis].toFixed(1)} mm and should be ${wanted} mm`);
    kit.dispose();
  }
});

test("a power supply that was compared with pictures is drawn in the maker's size, upright and on its side", () => {
  const supplies = flatten(JSON.parse(readFileSync(new URL("../../data/catalog/psu.json", import.meta.url)))).map((item) => withShape("psu", item, {})).filter((item) => item.outer && detail("psu", item).seen);
  assert.ok(supplies.length > 20, `${supplies.length} power supplies`);
  for (const item of supplies) {
    const kit = library();
    const place = layout({ psu: item }).at.psu;
    assert.deepEqual(place.size, item.outer);
    const [long, high, wide] = item.outer;
    const loose = ["loose", "half"].includes(detail("psu", item).sockets) ? 30 : 5; // Cables that cannot be taken off stick out at the end.
    for (const [sizes, dual] of [[[long, high, wide], false], [[long, wide, high], false], [[long, wide, high], true]]) {
      const box = new Box3().setFromObject(kit.psu({ ...place, size: sizes }, item, { dual }));
      const drawn = box.getSize(new Vector3());
      for (const [index, axis] of ["x", "y", "z"].entries()) assert.ok(Math.abs(drawn[axis] - sizes[index]) <= (index ? 4 : loose), `${item.name}: ${axis} is ${drawn[axis].toFixed(1)} mm and should be ${sizes[index]} mm`);
      assert.ok(box.min.y > -3 && box.min.z > -4, `${item.name} leaves its place`);
    }
    kit.dispose();
  }
});
