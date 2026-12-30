import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { test } from "node:test";
import { hasTrackingId, safeHttpsUrl } from "../../js/urls.js";
import { runUpdate } from "../../scripts/lib/update.mjs";
import { checkPriceRecord, indexOffers, mergePrices, validateCatalog } from "../../scripts/lib/validate.mjs";

const read = async (name) => JSON.parse(await readFile(new URL(`../../data/${name}.json`, import.meta.url), "utf8"));
const catalog = await read("catalog");
const { retailers } = await read("retailers");
const offers = indexOffers(catalog);
const now = Date.parse("2026-12-30T12:00:00Z");
const { offer, product } = [...offers.values()].find(({ offer, product }) => offer.retailerId === "bh" && product.category === "GPU");
const good = { offerId: offer.id, productId: product.id, retailerItemId: offer.retailerItemId, price: 700, currency: "USD", availability: "in-stock", shipping: null, vatIncluded: null, source: "fixture", fetchedAt: "2026-12-30T11:00:00Z" };
const context = { offers, retailers, now };
const empty = { schemaVersion: 1, updatedAt: null, offers: {} };

test("catalog passes validation", () => assert.deepEqual(validateCatalog(catalog, retailers), []));

test("catalog validation catches the defects found in the old data", () => {
  const broken = (change) => {
    const copy = structuredClone(catalog);
    change(copy.products[0], copy.products[1]);
    return validateCatalog(copy, retailers).join("\n");
  };
  assert.match(broken((a) => (a.offers[0].url = "https://www.bestbuy.com/x")), /does not belong/);
  assert.match(broken((a) => (a.offers[0].url = `https://${retailers.find((r) => r.id === a.offers[0].retailerId).hosts[0]}/x?tag=someone-20`)), /tracking/);
  assert.match(broken((a, b) => (b.name = a.name)), /duplicate name/);
  assert.match(broken((a, b) => b.offers.push(structuredClone(a.offers[0]))), /also used by/);
  assert.match(broken((a) => (a.offers[0].was = 500)), /prices\.json/);
  assert.match(broken((a) => (a.specs.socket.value = null)), /empty spec/);
  assert.match(broken((a) => (a.specs.socket.verifiedOn = "2026-12-30")), /without a source URL/);
  assert.match(broken((a) => (a.name = "<img src=x>")), /invalid name/);
});

test("valid price records are accepted", () => assert.deepEqual(checkPriceRecord(good, context), []));

for (const [name, change] of Object.entries({
  "one dollar": { price: 1 }, zero: { price: 0 }, negative: { price: -5 }, infinite: { price: Infinity }, text: { price: "700" }, huge: { price: 99999 },
  "wrong product": { productId: "other" }, "unknown offer": { offerId: "bh-0" }, "wrong item": { retailerItemId: "1" }, currency: { currency: "ILS" },
  availability: { availability: "yes" }, source: { source: "" }, future: { fetchedAt: "2026-12-31T12:00:00Z" }, old: { fetchedAt: "2026-12-20T12:00:00Z" },
  shipping: { shipping: { amount: -1, currency: "USD" } }, extra: { html: "<b>" }, "previous price": { previous: { price: 900 } },
})) {
  test(`quarantined: ${name}`, () => {
    const result = mergePrices(empty, [{ ...good, ...change }], context);
    assert.equal(result.accepted, 0);
    assert.equal(result.quarantine.length, 1);
    assert.deepEqual(result.next, empty);
  });
}

test("a jump keeps the last valid record", () => {
  const current = { ...empty, offers: { [offer.id]: good } };
  const result = mergePrices(current, [{ ...good, price: 300 }], context);
  assert.equal(result.next.offers[offer.id].price, 700);
  assert.match(result.quarantine[0].reasons.join(), /35%/);
});

test("duplicates and malformed records are quarantined", () => {
  assert.equal(mergePrices(empty, [good, { ...good, price: 710 }], context).accepted, 0);
  assert.equal(mergePrices(empty, [null, 5], context).quarantine.length, 2);
});

const approved = retailers.map((retailer) => (retailer.id === "bh" ? { ...retailer, authorization: { status: "approved", evidence: "fixture" }, adapter: "fixture" } : retailer));
const run = (adapter, list = approved) => runUpdate({ catalog, retailers: list, current: empty, adapters: { fixture: adapter }, now });

test("an accepted price reaches exactly the right offer", async () => {
  const result = await run(async () => [good]);
  assert.equal(result.status, "ok");
  assert.deepEqual(Object.keys(result.next.offers), [offer.id]);
});

test("the update never reports success when nothing was published", async () => {
  assert.equal((await run(async () => [good], retailers)).status, "disabled");
  assert.equal((await run(async () => [])).status, "failed");
  assert.equal((await run(async () => { throw new Error("down"); })).status, "failed");
  assert.equal((await run(async () => [{ ...good, price: 1 }])).status, "failed");
  assert.equal((await run(async () => [good, { ...good, offerId: "bh-0" }])).status, "partial");
});

test("no real source is enabled without recorded permission", () => {
  for (const retailer of retailers) assert.ok(retailer.authorization.status !== "approved" || retailer.authorization.evidence, retailer.id);
});

test("URL rules", () => {
  const hosts = ["shop.example"];
  assert.equal(safeHttpsUrl("https://shop.example/a?b=1", hosts), "https://shop.example/a?b=1");
  for (const bad of [
    "http://shop.example/", "javascript:alert(1)", "data:text/html,x", "//shop.example", "https://evil.example/", "https://shop.example.evil.example/", "https://user:pw@shop.example/",
    "https://shop.example:8443/", 'https://shop.example/a.png" onerror="alert(1)', "https://shop.example/a'b", "https://shop.example/<b>", "https://shop.example/a\nb", "", null, 5, {},
  ]) assert.equal(safeHttpsUrl(bad, hosts), null, String(bad));
  assert.ok(hasTrackingId("https://a.example/?campid=1") && hasTrackingId("https://a.example/?utm_source=x"));
  assert.ok(!hasTrackingId("https://a.example/?id=5"));
});
