import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { cp, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { appendHistory, matchProduct, mergePrice, newModel, problem } from "../../scripts/lib/offers.mjs";
import { openRetailer } from "../../scripts/lib/polite-fetch.mjs";
import { parseRobots, robotsRules } from "../../scripts/lib/robots.mjs";
import { toRecord as fromBestBuy } from "../../scripts/retailers/bestbuy.mjs";
import * as bug from "../../scripts/retailers/bug.mjs";
import { parseDelimited, parseXml, toRecord as fromFeed } from "../../scripts/retailers/feed.mjs";
import { readRates } from "../../scripts/update-rates.mjs";
import { hoursAgo, NOW, RATES, SHOPS } from "./helpers.mjs";

const record = (extra = {}) => ({ itemId: "7", url: "https://one.test/p/7", category: "cpu", brand: "AMD", name: "Test 1", label: null, gtin: null, mpn: null, specs: {}, price: 1000, currency: "ILS", vatIncluded: true, availability: "in-stock", condition: "new", warranty: null, importer: null, shipping: null, fetchedAt: hoursAgo(1), method: "test", ...extra });
const check = (extra) => problem(record(extra), SHOPS[0], { now: NOW, rates: RATES });

test("a record is rejected for each bad field", () => {
  assert.equal(check(), null);
  for (const bad of [{ itemId: "a b" }, { name: "<b>x" }, { category: "food" }, { url: "https://evil.test/7" }, { url: "http://one.test/7" }, { currency: "USD" }, { price: 0 }, { price: 9_999_999 }, { fetchedAt: hoursAgo(-9) }, { availability: "maybe" }, { shipping: { amount: -1, currency: "ILS" } }]) assert.ok(check(bad), JSON.stringify(bad));
});
const variant = (extra) => ({ id: "v", category: "phone", manufacturer: "Apple", name: "iPhone 17", mpn: "MG123LL/A", gtin: "4006381333931", specs: { storageGb: { value: 256 } }, offers: [], ...extra });
test("matching uses barcode or part number, never the name", () => {
  const phone = (extra) => record({ category: "phone", brand: "Apple", name: "iPhone 17", ...extra });
  assert.equal(matchProduct(phone({ gtin: "4006381333931" }), "one", [variant()]).by, "gtin");
  assert.equal(matchProduct(phone({ mpn: "mg123ll-a" }), "one", [variant()]).by, "mpn");
  assert.equal(matchProduct(phone(), "one", [variant()]), null);
  assert.equal(matchProduct(phone({ mpn: "MG123LL/A", brand: "Other" }), "one", [variant()]), null);
});
test("a storage conflict or two candidates are held", () => {
  const phone = record({ category: "phone", brand: "Apple", gtin: "4006381333931", specs: { storageGb: 512 } });
  assert.equal(matchProduct(phone, "one", [variant()]).conflict, "storageGb");
  assert.equal(matchProduct({ ...phone, specs: {} }, "one", [variant(), variant({ id: "w" })]).ambiguous.length, 2);
});
test("a new product never takes an existing id, and its facts belong to the store", () => {
  const model = newModel(record({ specs: { cores: 8 } }), "one", new Set(["test-1"]));
  assert.equal(model.id, "test-1-7");
  assert.equal(model.sources.one.kind, "store");
});
test("sudden changes and older data are held; history keeps changes only", () => {
  const before = { price: 1000, currency: "ILS", fetchedAt: hoursAgo(5) };
  assert.ok(mergePrice(before, { ...before, price: 500, fetchedAt: hoursAgo(1) }).held);
  assert.ok(mergePrice(before, { ...before, fetchedAt: hoursAgo(9) }).held);
  assert.ok(!mergePrice(before, { ...before, price: 900, fetchedAt: hoursAgo(1) }).held);
  const history = { offers: {} };
  for (const price of [10, 10, 12]) appendHistory(history, { offerId: "x", price, currency: "ILS", fetchedAt: hoursAgo(1) });
  assert.deepEqual(history.offers.x.map((point) => point.price), [10, 12]);
});

test("robots.txt: own group, longest rule, wildcards", () => {
  const rules = robotsRules(parseRobots("User-agent: *\nDisallow: /\n\nUser-agent: EZPCBot\nDisallow: /cart\nAllow: /cart/help\nDisallow: /*?sort=\nCrawl-delay: 3"), "EZPCBot");
  assert.deepEqual(["/a", "/cart/x", "/cart/help", "/a?sort=1"].map(rules.allows), [true, false, true, false]);
  assert.equal(rules.delay, 3);
});
const site = (answers) => {
  const calls = [];
  return { calls, fetchFn: async (url, options) => { calls.push([url, options.headers["user-agent"]]); const [status, body] = answers[new URL(url).pathname]; return new Response(body, { status }); }, sleep: async () => {} };
};
test("a refusal stops the scan at once, with no second try and the same name", async () => {
  for (const answer of [[403, ""], [429, ""], [200, "<html>cf-challenge</html>"]]) {
    const fake = site({ "/robots.txt": [200, "User-agent: *\nAllow: /"], "/a": answer });
    const shop = await openRetailer("one.test", fake);
    await assert.rejects(shop.page("/a"), { name: "RefusedError" });
    assert.equal(fake.calls.length, 2);
    assert.ok(fake.calls.every(([, agent]) => agent.startsWith("EZPCBot/")));
  }
});
test("a disallowed page and another site are never requested", async () => {
  const fake = site({ "/robots.txt": [200, "User-agent: *\nDisallow: /private"] });
  const shop = await openRetailer("one.test", fake);
  await assert.rejects(shop.page("/private/1"), /robots/);
  await assert.rejects(shop.page("//evil.test/"), /not a path/);
  assert.equal(fake.calls.length, 1);
});

const listing = `<main><div class="product-cube x" data-prodID="555" data-manufacturer="AOC" data-fullName="מסך מחשב AOC 24G2 24&amp;#34;"><a href="/brand/aoc/24g2">x</a><div class="price">₪ <b>799 ₪</b></div></div>`;
test("BUG: a category card gives price and address, and leaves the rest unknown", () => {
  const [card] = bug.discover(listing);
  assert.deepEqual([card.itemId, card.path, card.price], ["555", "/brand/aoc/24g2", 799]);
  const made = bug.fromCard(card, hoursAgo(1));
  assert.deepEqual([made.availability, made.condition, made.warranty, made.category], ["unknown", "unknown", null, "monitor"]);
});
test("BUG: a product page without product data is an error", () => assert.throws(() => bug.parse("<html></html>", "/x"), /no product data/));
test("a barcode needs a valid check digit", () => {
  assert.ok(bug.validGtin("4006381333931"));
  assert.ok(!bug.validGtin("4006381333932"));
});
test("feeds: Google XML and quoted CSV", () => {
  const map = { categoryMap: { Phones: "phone" }, fetchedAt: hoursAgo(1) };
  const [xml] = parseXml("<rss><item><g:id>1</g:id><title><![CDATA[A & B]]></title><g:price>1,299.00 ILS</g:price><g:product_type>Phones</g:product_type><g:availability>in stock</g:availability></item></rss>");
  assert.partialDeepStrictEqual(fromFeed(xml, map), { itemId: "1", name: "A & B", price: 1299, currency: "ILS", availability: "in-stock" });
  const [csv] = parseDelimited('id,title,price,product_type\n2,"Phone, ""big""",50 ILS,Phones\n');
  assert.partialDeepStrictEqual(fromFeed(csv, map), { itemId: "2", name: 'Phone, "big"', price: 50 });
  assert.equal(fromFeed({ product_type: "Toys" }, map), null);
});
test("Best Buy: fields from the documented answer", () => assert.partialDeepStrictEqual(fromBestBuy({ sku: 1, name: "X", manufacturer: "M", upc: "012345678905", salePrice: 9.5, url: "http://www.bestbuy.com/x?a=1", onlineAvailability: false, condition: "New" }, "cpu", hoursAgo(1)), { gtin: "012345678905", url: "https://www.bestbuy.com/x", availability: "out-of-stock", condition: "new", currency: "USD" }));
test("exchange rates must be complete and plausible", () => {
  const body = (usd) => ({ exchangeRates: [["USD", usd], ["EUR", 3.6], ["GBP", 4.2]].map(([key, rate]) => ({ key, currentExchangeRate: rate, unit: 1, lastUpdate: "2027-01-01T00:00:00Z" })) });
  assert.equal(readRates(body(3.3)).perUnit.USD, 3.3);
  assert.throws(() => readRates(body(33)), /plausible/);
  assert.throws(() => readRates(body(3.3), { perUnit: { USD: 2 } }), /15%/);
  assert.throws(() => readRates({ exchangeRates: [] }), /missing/);
});

const scan = (data, ...args) => new Promise((resolve) => execFile(process.execPath, [fileURLToPath(new URL("../../scripts/scan.mjs", import.meta.url)), ...args], { env: { ...process.env, EZPC_DATA_DIR: data } }, (error, stdout, stderr) => resolve({ code: error?.code ?? 0, output: stdout + stderr })));
test("the scan job, end to end on a copy of the data", async () => {
  const folder = await mkdtemp(join(tmpdir(), "ezpc-"));
  try {
    const data = join(folder, "data");
    await cp(new URL("../../data", import.meta.url), data, { recursive: true });
    const read = async (name) => JSON.parse(await readFile(join(data, `${name}.json`), "utf8"));
    const before = await read("prices");
    assert.equal((await scan(data)).code, 2, "nothing is enabled");

    const pages = async (html) => { await writeFile(join(folder, "list.html"), html); await writeFile(join(folder, "manifest.json"), JSON.stringify([{ type: "listing", path: "/computerscreens/", file: "list.html", fetchedAt: new Date().toISOString() }])); };
    await pages("<html>changed layout</html>");
    const empty = await scan(data, "--retailer", "bug", "--pages", folder);
    assert.equal(empty.code, 1);
    assert.equal((await read("status")).retailers.bug.result, "failed");
    assert.deepEqual(await read("prices"), before, "a failed scan changes no price");

    await pages(listing);
    assert.equal((await scan(data, "--retailer", "bug", "--pages", folder)).code, 0);
    assert.equal((await read("prices")).offers["bug-555"].price, 799);
    assert.equal((await read("price-history")).offers["bug-555"].length, 1);
    await pages(listing.replace("799", "99"));
    await scan(data, "--retailer", "bug", "--pages", folder);
    assert.equal((await read("prices")).offers["bug-555"].price, 799, "a sudden drop is held");
  } finally {
    await rm(folder, { recursive: true });
  }
});
