import { shopWide } from "../../scripts/lib/offers.mjs";
import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { cp, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { appendHistory, createMatcher, mergePrice, problem } from "../../scripts/lib/offers.mjs";
import { openRetailer } from "../../scripts/lib/polite-fetch.mjs";
import { parseRobots, robotsRules } from "../../scripts/lib/robots.mjs";
import { toRecord as fromBestBuy } from "../../scripts/retailers/bestbuy.mjs";
import * as bug from "../../scripts/retailers/bug.mjs";
import * as onepc from "../../scripts/retailers/onepc.mjs";
import { canonicalName, titleSpecs } from "../../scripts/lib/product-text.mjs";
import { parseDelimited, parseXml, toRecord as fromFeed } from "../../scripts/retailers/feed.mjs";
import { readRates } from "../../scripts/update-rates.mjs";
import { hoursAgo, NOW, RATES, SHOPS } from "./helpers.mjs";

const record = (extra = {}) => ({ itemId: "7", url: "https://one.test/p/7", category: "cpu", brand: "AMD", name: "Test 1", label: null, gtin: null, mpn: null, specs: {}, price: 1000, currency: "ILS", vatIncluded: true, availability: "in-stock", condition: "new", warranty: null, importer: null, shipping: null, fetchedAt: hoursAgo(1), method: "test", ...extra });
const check = (extra) => problem(record(extra), SHOPS[0], { now: NOW, rates: RATES });

test("a record is rejected for each bad field", () => {
  assert.equal(check(), null);
  for (const bad of [{ itemId: "a b" }, { name: "<b>x" }, { category: "food" }, { url: "https://evil.test/7" }, { url: "http://one.test/7" }, { currency: "USD" }, { price: 0 }, { price: 9_999_999 }, { fetchedAt: hoursAgo(-9) }, { availability: "maybe" }, { shipping: { amount: -1, currency: "ILS" } }]) assert.ok(check(bad), JSON.stringify(bad));
});
// One phone with a barcode and a part number, in the shape of a catalogue file.
const phoneFile = (variants) => ({ phone: { category: "phone", products: [{ id: "iphone-17", manufacturer: "Apple", name: "iPhone 17", sources: { m: { url: "https://maker.test", checkedOn: "2026-12-30" } }, specs: {}, variants: variants ?? [{ id: "v", mpn: "MG123LL/A", gtin: "4006381333931", specs: { storageGb: [256, "m"] }, offers: [] }] }] }, cpu: { category: "cpu", products: [] }, laptop: { category: "laptop", products: [] } });
const phone = (extra) => record({ category: "phone", brand: "Apple", name: "Apple iPhone 17", ...extra });
test("matching: barcode, then part number, then the exact model with the same memory", () => {
  const find = (extra) => createMatcher(phoneFile()).find(phone(extra), "one");
  assert.equal(find({ gtin: "4006381333931" }).by, "gtin");
  assert.equal(find({ mpn: "mg123ll-a" }).by, "mpn");
  assert.equal(find({ specs: { storageGb: 256 } }).by, "model and memory");
  assert.equal(find({}), null, "a name without the memory is not enough");
  assert.equal(find({ name: "Apple iPhone 17 Pro", specs: { storageGb: 256 } }), null, "a similar name is another product");
  assert.equal(find({ mpn: "MG123LL/A", brand: "Other" }), null);
});
test("a storage conflict or two candidates are held", () => {
  assert.equal(createMatcher(phoneFile()).find(phone({ gtin: "4006381333931", specs: { storageGb: 512 } }), "one").conflict, "storageGb");
  const twins = phoneFile(["v", "w"].map((id) => ({ id, gtin: "4006381333931", specs: {}, offers: [] })));
  assert.equal(createMatcher(twins).find(phone({ gtin: "4006381333931" }), "one").ambiguous.length, 2);
});
test("a new product gets its own id, its facts belong to the store, and colours share a model", () => {
  const files = phoneFile();
  const matcher = createMatcher(files);
  const first = matcher.add(record({ category: "laptop", brand: "Lenovo", name: "Lenovo ThinkPad P16s (Intel)", mpn: "AAA111", specs: { ramGb: 16 } }), "one");
  assert.deepEqual(first.model.sources[Object.keys(first.model.sources)[0]].kind, "store");
  const second = matcher.add(record({ itemId: "8", category: "laptop", brand: "Lenovo", name: "Lenovo ThinkPad P16s (Intel)", mpn: "BBB222", specs: { ramGb: 32 } }), "one");
  const third = matcher.add(record({ itemId: "9", category: "laptop", brand: "Lenovo", name: "Lenovo ThinkPad P16s (AMD)", mpn: "CCC333", specs: {} }), "one");
  assert.equal(first.model, second.model);
  assert.notEqual(first.model, third.model, "Intel and AMD versions are different models");
  assert.equal(new Set([first, second, third].map((entry) => entry.variant.id)).size, 3);
});
test("shop names become clean names and facts", () => {
  assert.equal(titleSpecs("storage", "Verbatim Vi7000G NVMe M.2 SSD 1TB").capacityGb, 1000, "a speed is not a size");
  assert.equal(titleSpecs("keyboards", "Logitech MX Keys S").kind, "keyboard");
  assert.equal(titleSpecs("psu", "Corsair RM850x 850W 80 PLUS Gold").color, undefined, "a grade is not a colour");
  assert.equal(canonicalName("cpu", "מעבד AMD Ryzen 7 9800X3D AM5 Box", "AMD", "100-100001084WOF"), "AMD Ryzen 7 9800X3D");
});

const cardHtml = (id, price = 1000, sku = "AB-1") => `<article class="pcard x" data-product-id="${id}" data-analytics-item="${JSON.stringify({ item_name: "כרטיס מסך MSI GeForce RTX 5070 Ventus 12GB", sku, item_brand: "MSI", price }).replace(/"/g, "&quot;")}"><span class="pcard-stock is-wh"></span></article>`;
const itemHtml = (id) => `<script type="application/ld+json">${JSON.stringify({ "@type": "Product", url: `https://1pc.co.il/web/item/${id}`, additionalProperty: [{ name: "אחריות", value: "3 שנים" }], offers: { itemCondition: "https://schema.org/NewCondition" } })}</script><p>משלוח עד הבית: ₪35</p>`;
test("1PC: card, product page and link identity", () => {
  const [card] = onepc.cards(cardHtml(77));
  const made = onepc.toRecord(card, 192, onepc.details(itemHtml(77)), hoursAgo(1));
  assert.partialDeepStrictEqual(made, { itemId: "77", category: "gpu", brand: "MSI", mpn: "AB-1", price: 1000, availability: "in-stock", condition: "new", shipping: { amount: 35, currency: "ILS" }, warranty: { months: 36 } });
  assert.equal(made.specs.chip, "RTX 5070");
  assert.equal(onepc.toRecord(card, 192, null, hoursAgo(1)).shipping, null, "unknown delivery is not zero");
  assert.equal(onepc.toRecord(onepc.cards(cardHtml(77, 2000))[0], 192, null, hoursAgo(1)).shipping.amount, 0);
  assert.equal(onepc.identify(itemHtml(77)), "77");
});
test("1PC: a live scan reads every category page and stops at a refusal", async () => {
  const pages = { "/robots.txt": [200, "User-agent: *\nAllow: /web/"], "/web/cat/192": [200, cardHtml(1) + '<a href="?page=2">'], "/web/cat/192?page=2": [200, cardHtml(2, 1500, "AB-2")], "/web/item/1": [200, itemHtml(1)], "/web/item/2": [404, ""] };
  const fetchFn = async (url) => { const { pathname, search } = new URL(url); const [status, body] = pages[pathname + search]; return new Response(body, { status }); };
  const context = { discovered: 0, failed: [], categories: ["gpu"], fetchOptions: { fetchFn, sleep: async () => {} } };
  const made = await Array.fromAsync(onepc.records(context));
  assert.deepEqual(made.map((item) => [item.itemId, item.method]), [["1", "product-page"], ["2", "category-page"]]);
  assert.equal(context.failed.length, 1, "the missing page is reported");
  pages["/web/cat/192"] = [403, ""];
  await assert.rejects(Array.fromAsync(onepc.records({ ...context, failed: [] })), { name: "RefusedError" });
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
  for (const answer of [[403, ""], [429, ""], [200, "<html>cf-challenge</html>"], [200, "<title>רק רגע, בבקשה…</title>"], [200, "<html><!-- Bot Gate Check --></html>"]]) {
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
const bugPage = ({ heading = "", price = 799, currency = "ILS" } = {}) => `<script type="application/ld+json">${JSON.stringify({ "@type": "Product", name: "מסך מחשב AOC 24G2 24", brand: { name: "AOC" }, offers: { price, priceCurrency: currency, availability: "https://schema.org/InStock", itemCondition: "https://schema.org/NewCondition" } })}</script><div class='p-manufacturer'>AOC</div><div>${heading || "מסך מחשב AOC 24G2 24"}</div><span id="barcode-container">4006381333931</span><div id="warranty-container">אחריות: שנה ע"י היבואן הרשמי</div>`;
test("BUG: the product page gives the price, and the card gives the name that the page leaves out", () => {
  const [card] = bug.discover(listing);
  const options = { brands: { monitor: ["AOC"] }, adds: ["monitor"] };
  const read = (page) => bug.fromPage(card, bug.parse(bugPage(page), card.path), hoursAgo(0), options);
  assert.partialDeepStrictEqual(read({ price: 750 }), { itemId: "555", category: "monitor", price: 750, currency: "ILS", gtin: "4006381333931", availability: "in-stock", method: "product-page", url: "https://www.bug.co.il/brand/aoc/24g2" });
  assert.match(read({ heading: "מסך" }).name, /24G2/);
  assert.throws(() => read({ currency: "USD" }), /no price in shekels/);
  assert.throws(() => read({ price: 0 }), /no price in shekels/);
});
test("BUG: all pages of a category are read, each product once, and a page that fails is reported", async () => {
  const calls = [];
  const other = listing.replaceAll("555", "556").replace("/brand/aoc/24g2", "/brand/aoc/broken");
  const fetchFn = async (address) => {
    const { pathname, search } = new URL(address);
    calls.push(pathname + search);
    if (pathname === "/robots.txt") return new Response("User-agent: *\nAllow: /");
    if (pathname === "/computerscreens/") return new Response(search === "?page=2" ? listing + other : `${listing}<a href="?page=2">2</a>`);
    if (pathname === "/brand/aoc/24g2") return new Response(bugPage());
    return new Response("<html></html>");
  };
  const context = { retailer: { source: { adds: ["monitor"] } }, brands: { monitor: ["AOC"] }, fetchOptions: { fetchFn, sleep: async () => {} }, discovered: 0, failed: [] };
  const made = [];
  for await (const record of bug.records(context)) made.push(record);
  assert.deepEqual(made.map((record) => record.itemId), ["555"]);
  assert.equal(calls.filter((path) => path === "/brand/aoc/24g2").length, 1);
  assert.ok(calls.includes("/computerscreens/?page=2"));
  assert.ok(context.failed.some(({ itemId }) => itemId === "556"));
  assert.ok(context.failed.some(({ itemId }) => itemId === "page /laptops/ 1"));
});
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
    // The test never reads a real shop: every retailer is switched off in the copy.
    const shops = await read("retailers");
    await writeFile(join(data, "retailers.json"), JSON.stringify({ ...shops, retailers: shops.retailers.map((shop) => ({ ...shop, enabled: false })) }));
    assert.equal((await scan(data)).code, 2, "nothing is enabled");
    assert.equal((await scan(data, "--retailer", "onepc")).code, 2, "a retailer that is off is not read");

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

test("the type of headphones is stated only when the shop states it", () => {
  assert.equal(titleSpecs("headphones", "אוזניות JBL Endurance Peak 4").kind, undefined);
  assert.equal(titleSpecs("headphones", "אוזניות JBL Tune Beam 2 TWS").kind, "in-ear");
  assert.equal(titleSpecs("headphones", "אוזניות קשת JBL Tune 770NC").kind, "over-ear");
});

test("a case accessory says what it is, and one that cannot be identified is not listed", () => {
  const name = 'מסנן אבק קדמי Lian-Li Lancool 207 בצבע לבן';
  assert.equal(titleSpecs("accessories", name).kind, "dust-filter");
  assert.equal(canonicalName("accessories", name, "Lian Li", null), "Lian Li Lancool 207 (dust filter)");
  const card = { itemId: "1", name: "Lian-Li B4-mATX Vertical AeroDeck אביזר למארז לבן", brand: "LIAN-LI", mpn: "B4-1W", price: 170, stock: "in-stock" };
  assert.equal(onepc.toRecord(card, 493, null, "2026-12-30T12:00:00.000Z"), null);
});

test("a whole shop that looks broken at once hides nothing", () => {
  assert.equal(shopWide({ open: 0, bad: 46 }), true);
  assert.equal(shopWide({ open: 100, bad: 4 }), false);
  assert.equal(shopWide({ open: 1, bad: 3 }), false);
});

test("the health report: totals, the next run and a stop when too many offers disappear", async () => {
  const { loss, nextRun, report } = await import("../../scripts/health.mjs");
  const offers = (count, missing = 0) => ({ offers: Object.fromEntries(Array.from({ length: count }, (_, index) => [index, index < missing ? { missingSince: "x" } : {}])) });
  assert.equal(loss(offers(100), offers(100, 25)).tooMuch, false);
  assert.equal(loss(offers(100), offers(100, 26)).tooMuch, true);
  assert.equal(loss(offers(0), offers(0)).tooMuch, true, "an empty catalogue is never published");
  const crons = ["23 4,10,16,22 * * *", "47 1 * * *"];
  assert.equal(nextRun(crons, Date.parse("2026-12-30T22:30:00Z")), "2026-12-31T01:47:00.000Z");
  assert.equal(nextRun(crons, Date.parse("2026-12-30T05:00:00Z")), "2026-12-30T10:23:00.000Z");
  assert.equal(nextRun(["9,29,49 * * * *"], Date.parse("2026-12-30T05:30:00Z")), "2026-12-30T05:49:00.000Z");
  const text = report({ retailers: [{ retailer: { id: "a", enabled: true }, scan: { result: "refused", error: "HTTP 403 | x\n", failed: [] }, fresh: 0, stale: 2 }], totals: { selling: 4, shared: 1, fresh: 5, stale: 2, missing: 0 }, links: { broken: [] } }, { problems: [{ id: "a", reason: "refused: HTTP 403 | x" }] });
  assert.match(text, /Shops that need attention \| 1 /);
  assert.match(text, /25\.0%/);
  assert.match(text, /HTTP 403   x/);
});

test("each shop is watched by itself", async () => {
  const { shopProblem } = await import("../../scripts/lib/shop-health.mjs");
  const { shopProblems } = await import("../../scripts/health.mjs");
  const now = Date.parse("2026-12-30T12:00:00Z");
  const scan = { result: "ok", failed: [], read: 100, lastSuccess: "2026-12-30T10:00:00Z" };
  const reason = (change, counts = { fresh: 40 }) => shopProblem({ scan: { ...scan, ...change }, ...counts }, { now });
  assert.equal(reason({}), null);
  assert.equal(shopProblem({ scan: undefined }, { now }), "it was never read");
  assert.match(reason({ result: "refused", error: "HTTP 403" }), /refused: HTTP 403/);
  assert.match(reason({ result: "failed" }), /failed/);
  assert.match(reason({ lastSuccess: "2026-12-29T11:00:00Z" }), /24 hours/);
  assert.match(reason({}, { fresh: 0 }), /no current offer/);
  assert.match(reason({ failed: [{ itemId: "catalogue", reason: "30 of 40 offers were not seen" }] }), /not seen/);
  assert.match(reason({ failed: Array.from({ length: 30 }, () => ({ itemId: "x" })) }), /30 pages/);
  assert.match(reason({}, { fresh: 40, was: 60, is: 40 }), /60 offers became 40/);
  assert.equal(reason({}, { fresh: 48, was: 60, is: 48 }), null);
  // A shop of 23 offers that vanishes next to one of 4,600 is less than 1% of the total, and is still reported.
  const offers = (small) => ({ offers: Object.fromEntries(Array.from({ length: 4600 + small }, (_, index) => [index, { retailerId: index < 4600 ? "large" : "small" }])) });
  const rows = [["large", 4600], ["small", 2]].map(([id, fresh]) => ({ retailer: { id, enabled: true }, scan, fresh }));
  assert.deepEqual(shopProblems({ retailers: rows, freshnessHours: 24 }, { before: offers(23), after: offers(2), now }).map(({ id }) => id), ["small"]);
});
test("the home page counts the same products as the report", async () => {
  const [{ categories }, { totals }] = [JSON.parse(await readFile(new URL("../../data/home.json", import.meta.url), "utf8")), await (await import("../../server/admin.mjs")).adminData(Date.parse(JSON.parse(await readFile(new URL("../../data/home.json", import.meta.url), "utf8")).newest))];
  assert.equal(Object.values(categories).reduce((sum, { versions }) => sum + versions, 0), totals.selling);
});
test("a product whose only price has expired is not counted on the home page", async () => {
  const { shopFiles } = await import("../../scripts/lib/shop.mjs");
  const model = (id) => ({ id, manufacturer: "Maker", name: id, lifecycle: { status: "on-sale" }, sources: {}, specs: {}, variants: [{ id, offers: [] }] });
  const offer = (id, retailerId, fetchedAt) => ({ offerId: `${retailerId}-${id}`, productId: id, retailerId, itemId: id, url: `https://${retailerId}.test/${id}`, price: 100, currency: "ILS", vatIncluded: true, availability: "in-stock", condition: "new", shipping: null, warranty: null, importer: null, variant: null, fetchedAt, source: { retailerId, method: "store-api" } });
  const offers = [offer("a", "one", "2026-12-31T16:00:00Z"), offer("b", "two", "2026-12-30T12:00:00Z")];
  const { home } = shopFiles({ files: { cpu: { category: "cpu", products: [model("a"), model("b")] } }, retailers: ["one", "two"].map((id) => ({ id, name: id, hosts: [`${id}.test`] })), prices: { offers: Object.fromEntries(offers.map((item) => [item.offerId, item])) }, history: { offers: {} }, rules: { freshnessHours: 24, exchangeRates: {} } });
  assert.deepEqual(home.categories.cpu, { products: 1, versions: 1, offers: 1 });
  assert.deepEqual(home.shops, ["one"]);
});
test("a board size that contradicts the model name is not stored", async () => {
  const { complete } = await import("../../scripts/lib/product-text.mjs");
  const size = (name, formFactor) => complete("motherboard", { chipset: "B760", formFactor }, name).formFactor;
  assert.equal(size("Maker B760M Gaming", "ATX"), undefined);
  assert.equal(size("Maker H810M-K WIFI", "Mini-ITX"), undefined);
  assert.equal(size("Maker B760M Gaming", "Micro-ATX"), "Micro-ATX");
  assert.equal(size("Maker B760M-ITX/D4", "Mini-ITX"), "Mini-ITX");
  assert.equal(size("Maker B760 Gaming", "ATX"), "ATX");
});
test("a late or missing run does not change what is read next", async () => {
  const { nextScope } = await import("../../scripts/next-scope.mjs");
  const now = Date.parse("2026-12-31T12:00:00Z");
  const policy = { fullHours: 24, popularHours: 6 };
  const scope = (hours) => nextScope({ scans: Object.fromEntries(Object.entries(hours).map(([name, age]) => [name, new Date(now - age * 3_600_000).toISOString()])) }, policy, now);
  assert.equal(nextScope({}, policy, now), "full");
  assert.equal(scope({ popular: 1 }), "full");
  assert.equal(scope({ full: 23, known: 1 }), "full");
  assert.equal(scope({ full: 11, popular: 1 }), "known");
  assert.equal(scope({ full: 18, known: 6 }), "popular");
  assert.equal(scope({ full: 6 }), "popular");
  assert.equal(scope({ full: 9, popular: 2 }), "skip");
  assert.equal(scope({ full: 2 }), "skip");
});
test("runs that come up to six hours late keep every price under 24 hours old", async () => {
  const { nextScope } = await import("../../scripts/next-scope.mjs");
  const hour = 3_600_000;
  const status = { scans: { full: new Date(0).toISOString() } };
  let last = 0, oldest = 0;
  for (let slot = 0, seed = 7; slot < 400; slot += 1) {
    seed = (seed * 1103515245 + 12345) % 2147483648;
    const now = (slot * 6 + 1 + (seed % 60) / 10) * hour; // One start in every six hours, anywhere in it.
    const scope = nextScope(status, { fullHours: 24, popularHours: 6 }, now);
    if (scope === "skip") continue;
    if (scope !== "popular") { oldest = Math.max(oldest, now - last); last = now; }
    status.scans[scope] = new Date(now).toISOString();
  }
  assert.ok(oldest < 24 * hour, `${oldest / hour} hours`);
});
