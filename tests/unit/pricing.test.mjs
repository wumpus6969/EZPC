import assert from "node:assert/strict";
import { readdir, readFile } from "node:fs/promises";
import { test } from "node:test";
import { convert, previousPrice, priceState, totalCost } from "../../js/pricing.js";

const now = Date.parse("2026-12-30T12:00:00Z");
const record = { offerId: "o1", price: 100, currency: "USD", shipping: { amount: 20, currency: "USD" }, vatIncluded: null, source: "fixture", fetchedAt: "2026-12-30T10:00:00Z", availability: "in-stock" };
const abroad = { region: "INTL" };
const local = { region: "IL" };
const noRules = { importVat: {}, importDuties: {}, exchangeRates: { base: "ILS", perUnit: {} } };
// Invented rates that only exercise the arithmetic.
const rules = {
  importVat: { rate: 0.1, exemptUpToUsd: 50, source: "fixture", verifiedOn: "2026-12-30" },
  importDuties: { freeUpToUsd: 500, source: "fixture", verifiedOn: "2026-12-30" },
  exchangeRates: { base: "ILS", perUnit: { USD: 4 }, source: "fixture", asOf: "2026-12-30" },
};

test("price state needs a source, a time and a positive number", () => {
  assert.equal(priceState(record, { now }).state, "fresh");
  assert.equal(priceState({ ...record, fetchedAt: "2026-12-29T11:59:00Z" }, { now }).state, "stale");
  for (const bad of [null, { ...record, price: 0 }, { ...record, price: NaN }, { ...record, price: "100" }, { ...record, source: "" }, { ...record, fetchedAt: "x" }, { ...record, fetchedAt: "2027-01-05T00:00:00Z" }]) {
    assert.equal(priceState(bad, { now }).state, "none");
  }
});

test("without verified rules the import total is incomplete, not guessed", () => {
  const total = totalCost(record, abroad, noRules);
  assert.equal(total.complete, false);
  assert.deepEqual(total.lines.map((line) => line.status), ["known", "known", "unknown", "unknown"]);
  assert.equal(total.subtotal, 120);
});

test("verified rules give an estimate", () => {
  const total = totalCost(record, abroad, rules);
  assert.equal(total.subtotal, 132);
  assert.ok(total.complete && total.estimated);
  assert.equal(totalCost({ ...record, price: 40 }, abroad, rules).subtotal, 60);
  assert.equal(totalCost({ ...record, price: 600 }, abroad, rules).complete, false);
});

test("unknown shipping and local VAT stay unknown", () => {
  assert.equal(totalCost({ ...record, shipping: null }, abroad, rules).complete, false);
  assert.equal(totalCost({ ...record, currency: "ILS", shipping: { amount: 0, currency: "ILS" } }, local, rules).complete, false);
  assert.equal(totalCost({ ...record, currency: "ILS", shipping: { amount: 0, currency: "ILS" }, vatIncluded: true }, local, rules).complete, true);
});

test("currency conversion needs a dated source", () => {
  assert.equal(convert(8, "ILS", "USD", rules.exchangeRates), 2);
  assert.equal(convert(8, "ILS", "USD", noRules.exchangeRates), null);
  assert.equal(convert(8, "EUR", "USD", rules.exchangeRates), null);
});

test("a previous price is shown only with evidence for the same offer", () => {
  const previous = { offerId: "o1", price: 130, currency: "USD", observedAt: "2026-12-01T00:00:00Z", source: "fixture", method: "same retailer page" };
  assert.ok(previousPrice({ ...record, previous }));
  for (const change of [{ offerId: "o2" }, { price: 90 }, { currency: "ILS" }, { source: "" }, { method: "" }, { observedAt: "2027-01-01T00:00:00Z" }]) {
    assert.equal(previousPrice({ ...record, previous: { ...previous, ...change } }), null);
  }
  assert.equal(previousPrice(record), null);
});

test("no invented discount or unsupported claim returns to the site", async () => {
  const root = new URL("../../", import.meta.url);
  const files = [...(await readdir(root)).filter((name) => name.endsWith(".html")), ...(await readdir(new URL("js/", root))).map((name) => `js/${name}`)];
  for (const name of files) {
    const text = await readFile(new URL(name, root), "utf8");
    assert.doesNotMatch(text, /compareAt|dealSavings|\*\s*1\.\d+\b/, name);
    assert.doesNotMatch(text, /lowest (landed |verified )?price|best price|real prices|deals? of the day|verified (retailer|models|offer|pc)/i, name);
    assert.doesNotMatch(text, /innerHTML|outerHTML|insertAdjacentHTML|document\.write|\beval\(|new Function/, name);
    if (name.endsWith(".html")) assert.doesNotMatch(text, /\son[a-z]+=|<script(?![^>]*src=)|style=/, name);
  }
});
