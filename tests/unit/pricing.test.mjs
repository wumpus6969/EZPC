import assert from "node:assert/strict";
import { test } from "node:test";
import { bestOffer, convert, previousPrice, priceState, rankOffers, seenOffer, totalCost } from "../../js/pricing.js";
import { hoursAgo, NOW, priceRecord, RATES, RULES, SHOPS, withOffers } from "./helpers.mjs";

const two = (extra) => priceRecord({ offerId: "two-1", retailerId: "two", url: "https://two.test/1", ...extra });

test("a price is current for 24 hours, then only seen, then hidden", () => {
  assert.equal(priceState(priceRecord(), { now: NOW }).state, "fresh");
  assert.equal(priceState(priceRecord({ fetchedAt: hoursAgo(25) }), { now: NOW }).state, "stale");
  const old = withOffers([priceRecord({ fetchedAt: hoursAgo(25) })]);
  assert.equal(bestOffer(old, RULES), null);
  assert.equal(seenOffer(old, NOW).price.price, 1000);
  assert.equal(seenOffer(withOffers([priceRecord({ fetchedAt: hoursAgo(24 * 15) })]), NOW), null);
});
test("no price without a source, from the future, or for a missing product", () => {
  for (const bad of [{ source: null }, { fetchedAt: hoursAgo(-5) }, { fetchedAt: "x" }, { price: 0 }, { price: NaN }, { missingSince: hoursAgo(1) }]) assert.equal(priceState(priceRecord(bad), { now: NOW }).state, "none");
});
test("one shop is never called the lowest", () => {
  assert.equal(bestOffer(withOffers([priceRecord()]), RULES).comparable, false);
  const best = bestOffer(withOffers([priceRecord(), two({ price: 900 })]), RULES);
  assert.deepEqual([best.offer.retailerId, best.comparable, best.retailers], ["two", true, 2]);
});
test("with an unknown delivery cost the prices before delivery are compared, and the totals are not claimed", () => {
  const product = withOffers([priceRecord(), two({ price: 900, shipping: null })]);
  const best = bestOffer(product, RULES);
  assert.deepEqual([best.offer.retailerId, best.price, best.comparable, best.totals], ["two", 900, true, false]);
  assert.equal(rankOffers(product.offers, RULES)[0].offer.retailerId, "two");
});
test("a used offer is never compared with new ones", () => {
  assert.equal(bestOffer(withOffers([priceRecord(), two({ price: 900, condition: "used" })]), RULES).comparable, false);
});
test("a boxed processor is not compared with a bare one", () => {
  const product = { ...withOffers([priceRecord({ variant: "Box" }), two({ price: 900, variant: "Tray" })]), category: "cpu" };
  assert.deepEqual([bestOffer(product, RULES).price, bestOffer(product, RULES).retailers, bestOffer(product, RULES).comparable], [900, 1, false]);
});
test("a sold-out offer is not the best offer", () => assert.equal(bestOffer(withOffers([priceRecord({ availability: "out-of-stock" })]), RULES), null));
test("costs from abroad stay unknown without a verified tax rule", () => {
  const cost = totalCost(priceRecord({ price: 200, currency: "USD", vatIncluded: false, shipping: { amount: 20, currency: "USD" } }), SHOPS[2], RULES);
  assert.equal(cost.complete, false);
  assert.deepEqual(cost.lines.filter((line) => line.status === "unknown").map((line) => line.key), ["cost.importVat", "cost.duties"]);
  assert.equal(cost.ils, 770);
});
test("conversion needs a dated rate", () => {
  assert.equal(convert(10, "USD", "ILS", RATES), 35);
  assert.equal(convert(10, "USD", "ILS", { ...RATES, asOf: null }), null);
  assert.equal(convert(10, "JPY", "ILS", RATES), null);
});
test("a previous price needs a higher dated observation of the same offer", () => {
  const history = { offers: { "one-1": [{ at: hoursAgo(50), price: 1200, currency: "ILS" }, { at: hoursAgo(1), price: 1000, currency: "ILS" }] } };
  assert.equal(previousPrice(priceRecord(), history).price, 1200);
  assert.equal(previousPrice(priceRecord({ offerId: "one-2" }), history), null);
  assert.equal(previousPrice(priceRecord({ price: 1300 }), history), null);
});
