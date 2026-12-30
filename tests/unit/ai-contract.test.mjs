import assert from "node:assert/strict";
import { test } from "node:test";
import { createSpendGuard, reviewRecommendation } from "../../future/ai-contract.mjs";

const spec = (value) => ({ value, source: "catalog-text", verifiedOn: null });
const list = [
  { id: "cpu", category: "CPU", specs: { socket: spec("AM5"), tdpW: spec(65) } }, { id: "cpu4", category: "CPU", specs: { socket: spec("AM4"), tdpW: spec(65) } },
  { id: "board", category: "Motherboard", specs: { socket: spec("AM5"), memoryType: spec("DDR5") } }, { id: "mem", category: "Memory", specs: { memoryType: spec("DDR5") } },
  { id: "ssd", category: "Storage", specs: { placement: spec("internal"), interface: spec("NVMe") } }, { id: "psu", category: "PSU", specs: { wattageW: spec(650) } }, { id: "case", category: "Case", specs: {} },
];
const byId = new Map(list.map((product) => [product.id, product]));
const prices = new Map(list.map(({ id }) => [id, { price: 100, currency: "ILS" }]));
const budget = { amount: 1000, currency: "ILS" };
const parts = { CPU: "cpu", Motherboard: "board", Memory: "mem", Storage: "ssd", PSU: "psu", Case: "case" };
const review = (output, extra = {}) => reviewRecommendation(output, { byId, prices, budget, ...extra });

test("accepts catalog parts within budget and keeps the uncertainty", () => {
  const result = review({ parts });
  assert.equal(result.total, 600);
  assert.equal(result.compatibility.status, "not-verified");
});

test("refuses anything else", () => {
  for (const [output, extra] of [
    [null], ["run this"], [{ parts, price: 5 }], [{ parts: { ...parts, CPU: "made-up" } }], [{ parts: { ...parts, CPU: "board" } }], [{ parts: { ...parts, Shell: "cpu" } }],
    [{ parts: { ...parts, CPU: "cpu4" } }], [{ parts: { CPU: "cpu" } }], [{ parts }, { budget: { amount: 599, currency: "ILS" } }], [{ parts }, { prices: new Map() }],
  ]) assert.equal(review(output, extra).accepted, false, JSON.stringify(output));
});

test("spend guard stops one user and the whole day", () => {
  const reserve = createSpendGuard({ perUserDaily: 2, dailyBudget: 3 });
  const day = new Date("2026-12-30T10:00:00Z");
  assert.deepEqual(["a", "a", "a", "b", "c"].map((user) => reserve(user, 1, day)), [true, true, false, true, false]);
  assert.equal(reserve("a", 1, new Date("2026-12-31T10:00:00Z")), true);
  assert.equal(reserve("z", NaN, day), false);
});
