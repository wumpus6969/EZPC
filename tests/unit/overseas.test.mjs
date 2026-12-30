// The overseas programmes, on answers made up here in the documented shape. No live service is contacted.
import assert from "node:assert/strict";
import { test } from "node:test";
import { bestOffer, priceState, rankOffers } from "../../js/pricing.js";
import { outLink } from "../../js/urls.js";
import { call, same, targets } from "../../scripts/lib/affiliate.mjs";
import * as amazon from "../../scripts/retailers/amazon.mjs";
import * as rakuten from "../../scripts/retailers/rakuten.mjs";
import { safeFetch } from "../../scripts/lib/safe-fetch.mjs";
import { hoursAgo, NOW, priceRecord, RULES, withOffers } from "./helpers.mjs";

const files = { ssd: { category: "storage", products: [{ manufacturer: "Maker", variants: [{ id: "a", gtin: "0012345678905", mpn: "MK-1000A/AM" }, { id: "b" }, { id: "c", mpn: "MK1" }] }] } };
const [target] = targets(files);
const listing = (value, amount, extra = {}) => ({ availability: { type: "IN_STOCK" }, condition: { value }, merchantInfo: { name: "Shop" }, price: { money: { amount, currency: "USD" } }, ...extra });
const item = (extra = {}) => ({ asin: "B000000001", detailPageURL: "https://www.amazon.com/dp/B000000001?tag=t-20", itemInfo: { title: { displayValue: "Maker SSD" }, externalIds: { upcs: { displayValues: ["012345678905"] } } }, offersV2: { listings: [listing("New", 90)] }, ...extra });
const context = (extra = {}) => ({ files, products: null, discovered: 0, retailer: { hosts: ["www.newegg.com"], rakuten: { advertiserId: "1" } }, ...extra });
const all = async (records) => { const list = []; for await (const record of records) list.push(record); return list; };

test("only products with a barcode or a full part number are asked about", () => assert.deepEqual(targets(files).map(({ id }) => id), ["a"]));
test("a different barcode wins over the same part number", () => {
  assert.equal(same(target, { gtins: ["012345678905"] }), true);
  assert.equal(same(target, { gtins: ["4006381333931"], mpn: "MK-1000A/AM" }), false);
  assert.equal(same(target, { mpn: "MK1000A/AM" }), true);
  assert.equal(same(target, { mpn: "MK-2000A/AM" }), false);
});
test("Amazon: another product, another currency or a Prime price gives no offer", () => {
  const read = (extra) => amazon.toRecord(item(extra), target, hoursAgo(1));
  assert.equal(read({ itemInfo: { externalIds: { upcs: { displayValues: ["4006381333931"] } } } }), null);
  assert.equal(read({ offersV2: { listings: [listing("New", 90, { dealDetails: { accessType: "PRIME_EXCLUSIVE" } })] } }), null);
  assert.equal(read({ offersV2: { listings: [listing("New", 90, { price: { money: { amount: 90, currency: "EUR" } } })] } }), null);
  assert.equal(read({ offersV2: undefined }), null);
});
test("Amazon: the new price leads and the used one is kept beside it", () => {
  const record = amazon.toRecord(item({ offersV2: { listings: [listing("Used", 50), listing("New", 90)] } }), target, hoursAgo(1));
  assert.partialDeepStrictEqual(record, { price: 90, condition: "new", usedFrom: { amount: 50, currency: "USD" }, seller: "Shop", shipsToIsrael: null, shipping: null });
});
test("Amazon: token, search and keys", async () => {
  const sent = [];
  const fetcher = async (url, options) => { sent.push({ url, ...options }); return url.includes("token") ? '{"access_token":"T","expires_in":3600}' : JSON.stringify({ searchResult: { items: [item()] } }); };
  const env = { AMAZON_CLIENT_ID: "id", AMAZON_CLIENT_SECRET: "hidden", AMAZON_PARTNER_TAG: "t-20" };
  const [record] = await all(amazon.records(context(), { env, fetcher, wait: async () => {} }));
  assert.equal(record.itemId, "B000000001");
  assert.deepEqual(sent.map(({ url }) => url), ["https://api.amazon.com/auth/o2/token", "https://creatorsapi.amazon/catalog/v1/searchItems"]);
  assert.partialDeepStrictEqual(sent[1].headers, { authorization: "Bearer T", "x-marketplace": "www.amazon.com" });
  assert.partialDeepStrictEqual(JSON.parse(sent[1].body), { keywords: "0012345678905", partnerTag: "t-20" });
  await assert.rejects(all(amazon.records(context(), { env: {} })), /AMAZON_CLIENT_ID, AMAZON_CLIENT_SECRET, AMAZON_PARTNER_TAG not set/);
});
test("a key never appears in an error", async () => {
  await assert.rejects(call("https://x.test/", { host: "x.test", secrets: ["hidden"], fetcher: async () => { throw new Error("bad hidden"); } }), (error) => !error.message.includes("hidden") && error.message.includes("***"));
});

const XML = `<result><TotalMatches>1</TotalMatches><item><mid>1</mid><sku>N82E1</sku><productname>Maker SSD MK-1000A/AM &amp; case</productname><category><primary>x</primary></category><price currency="USD">100.00</price><saleprice currency="USD">80.50</saleprice><upccode>012345678905</upccode><linkurl>https://click.linksynergy.com/link?id=1&amp;murl=https%3A%2F%2Fwww.newegg.com%2Fp%2FN82E1%3FItem%3DN82E1%26nm_mc%3Dx</linkurl></item></result>`;
test("Newegg: price, product address and what is not stated", async () => {
  const sent = [];
  const fetcher = async (url, options) => { sent.push({ url, ...options }); return url.endsWith("/token") ? '{"access_token":"T","expires_in":3600}' : XML; };
  const env = { RAKUTEN_CLIENT_ID: "id", RAKUTEN_CLIENT_SECRET: "s", RAKUTEN_ACCOUNT_ID: "9" };
  const [record] = await all(rakuten.records(context(), { env, fetcher, wait: async () => {} }));
  assert.partialDeepStrictEqual(record, { itemId: "N82E1", price: 80.5, currency: "USD", url: "https://www.newegg.com/p/N82E1?Item=N82E1", availability: "unknown", condition: "unknown", shipsToIsrael: null });
  assert.equal(sent[0].headers.authorization, `Bearer ${Buffer.from("id:s").toString("base64")}`);
  assert.equal(new URL(sent[1].url).searchParams.get("keyword"), "MK 1000A/AM");
  await assert.rejects(all(rakuten.records(context({ retailer: { hosts: [] } }), { env, fetcher })), /advertiserId/);
});
test("Newegg: an address on another site, or another product, gives no offer", () => {
  const read = (xml) => rakuten.toRecord(rakuten.items(xml)[0], target, { hosts: ["www.newegg.com"] }, hoursAgo(1));
  assert.equal(read(XML.replace("www.newegg.com", "evil.test")), null);
  assert.equal(read(XML.replace("012345678905", "4006381333931")), null);
  assert.equal(read(XML.replace("Maker SSD", "Refurbished Maker SSD")).condition, "refurbished");
});

const far = (extra) => priceRecord({ offerId: "far-1", retailerId: "far", url: "https://far.test/1", price: 100, currency: "USD", vatIncluded: false, shipping: null, shipsToIsrael: null, ...extra });
test("a cheaper price abroad is not the lowest while its full cost is unknown", () => {
  const product = withOffers([priceRecord(), far()]);
  assert.deepEqual(rankOffers(product.offers, RULES).map(({ offer }) => offer.retailerId), ["one", "far"]);
  assert.deepEqual([bestOffer(product, RULES).price, bestOffer(product, RULES).retailers, bestOffer(product, RULES).comparable], [1000, 1, false]);
});
test("a product sold only abroad has no price for budgets, and a page that explains it can ask", () => {
  const product = withOffers([far()]);
  assert.equal(bestOffer(product, RULES), null);
  assert.partialDeepStrictEqual(bestOffer(product, RULES, { abroad: true }), { landed: false, comparable: false });
  assert.equal(bestOffer(withOffers([far({ shipsToIsrael: false })]), RULES, { abroad: true }), null);
});
test("with delivery and taxes known, an offer from abroad is compared by its full cost", () => {
  const rules = { ...RULES, importVat: { rate: 0.18, exemptUpToUsd: 75, source: "https://x.test", verifiedOn: "2026-12-30" }, importDuties: { freeUpToUsd: 500, source: "https://x.test", verifiedOn: "2026-12-30" } };
  const row = rankOffers(withOffers([priceRecord(), far({ shipsToIsrael: true, shipping: { amount: 20, currency: "USD" } })]).offers, rules)[0];
  assert.deepEqual([row.offer.retailerId, row.cost.ils], ["far", 495.6]);
});
test("a price that may be kept for a day disappears after a day", () => assert.equal(priceState(priceRecord({ fetchedAt: hoursAgo(25) }), { now: NOW, expires: true }).state, "none"));
test("a programme's own link is used only after approval and only on its hosts", () => {
  const offer = (affiliate, trackedUrl = "https://click.test/1") => ({ url: "https://far.test/1", record: { trackedUrl }, retailer: { hosts: ["far.test"], affiliate } });
  assert.equal(outLink(offer(undefined)).href, "https://far.test/1");
  assert.deepEqual(outLink(offer({ approvedOn: "2027-01-01", hosts: ["click.test"] })), { href: "https://click.test/1", sponsored: true });
  assert.equal(outLink(offer({ approvedOn: "2027-01-01", hosts: ["click.test"] }, "https://evil.test/1")).href, "https://far.test/1");
});
test("a posted key does not follow a redirect", async () => {
  const transport = async () => ({ status: 307, headers: { location: "https://a.test/2" }, body: Buffer.alloc(0) });
  await assert.rejects(safeFetch("https://a.test/", { allowedHosts: ["a.test"], contentTypes: ["application/json"], method: "POST", body: "x", transport }), /redirect/);
});
