// The adapters of shops that are read by names, barcodes and part numbers, and the rules that keep wrong matches out.
import assert from "node:assert/strict";
import test from "node:test";
import { createMatcher } from "../../scripts/lib/offers.mjs";
import { shopRecord } from "../../scripts/lib/shop-item.mjs";
import * as jsonld from "../../scripts/retailers/jsonld.mjs";
import * as modulus from "../../scripts/retailers/modulus.mjs";
import * as woo from "../../scripts/retailers/woo.mjs";
import { outLink } from "../../js/urls.js";

const at = "2026-12-30T10:00:00.000Z";
const brands = { gpu: ["Gigabyte", "ASUS"], motherboard: ["Gigabyte"], phone: ["Apple", "Samsung"], cpu: ["Intel", "AMD"], keyboards: ["Logitech"], case: ["Antec"], storage: ["Kingston"], psu: ["Antec"] };
const record = (name, extra = {}) => shopRecord({ itemId: "7", url: "https://shop.test/p/7", name, price: 1000, available: true, method: "store-api", ...extra }, { brands, fetchedAt: at });
const model = (id, manufacturer, name, variants) => ({ id, manufacturer, name, lifecycle: { status: "on-sale" }, sources: {}, specs: {}, variants });
const files = () => ({
  phone: { category: "phone", products: [model("iphone-17", "Apple", "Apple iPhone 17", [256, 512].map((size) => ({ id: `iphone-17-${size}`, label: `${size}GB`, specs: { storageGb: [size, null] }, offers: [] })))] },
  motherboard: { category: "motherboard", products: [model("eagle", "Gigabyte", "Gigabyte B850M EAGLE WIFI6E", [{ id: "eagle", offers: [] }]), model("eagle-ice", "Gigabyte", "Gigabyte B850M EAGLE WIFI6E ICE", [{ id: "eagle-ice", offers: [] }])] },
  gpu: { category: "gpu", products: [model("g5070", "Gigabyte", "Gigabyte GeForce RTX 5070 GAMING OC 12G", [{ id: "g5070", mpn: "GV-N5070GAMING OC-12GD", offers: [] }])] },
  keyboards: { category: "keyboards", products: [model("h", "Logitech", "Logitech MX Keys S", [{ id: "keys-black", label: "Black", mpn: "920-011589", offers: [] }])] },
  case: { category: "case", products: [] }, cpu: { category: "cpu", products: [] }, storage: { category: "storage", products: [] }, psu: { category: "psu", products: [] },
});
const found = (name, extra) => { const item = record(name, extra); return item && createMatcher(files()).find(item, "shop"); };

test("256GB and 512GB are never the same product", () => {
  assert.equal(found("סמארטפון Apple iPhone 17 256GB שחור").id, "iphone-17-256");
  assert.equal(found("סמארטפון Apple iPhone 17 512GB שחור").id, "iphone-17-512");
  assert.equal(found("סמארטפון Apple iPhone 17 1TB שחור"), null);
  assert.equal(record("סמארטפון Apple iPhone 17"), null, "a phone without a stated capacity is not offered at all");
  assert.equal(record("סמארטפון Apple iPhone 17 256GB", { url: "https://shop.test/apple-iphone-17-512gb" }), null, "the name and the address disagree");
});
test("used, refurbished, surplus and bundled goods stay out", () => {
  for (const name of ["סמארטפון Apple iPhone 17 256GB מחודש", "Apple iPhone 17 256GB Refurbished סמארטפון", "כרטיס מסך Gigabyte GeForce RTX 5070 GAMING OC 12G יד 2"]) assert.equal(record(name), null, name);
  assert.equal(record("כרטיס מסך Gigabyte GeForce RTX 5070 GAMING OC 12G", { condition: "refurbished" }), null);
  const listed = { id: 1, name: "כרטיס מסך Gigabyte RTX 5070", permalink: "https://shop.test/1", is_purchasable: true, is_in_stock: true, prices: { price: "300000", currency_code: "ILS", currency_minor_unit: 2 }, categories: [{ name: "מוצרים מחודשים" }] };
  assert.equal(woo.toItem(listed), null, "marked only by the department");
});
test("a longer name matches only when the extra words are plain specifications", () => {
  assert.equal(found("לוח אם Gigabyte B850M EAGLE WIFI6E M-ATX DDR5 AM5 2.5GB LAN").id, "eagle");
  assert.equal(found("לוח אם Gigabyte B850M EAGLE WIFI6E ICE M-ATX DDR5 AM5").id, "eagle-ice");
  assert.equal(found("לוח אם Gigabyte B850M EAGLE WIFI6E PLUS M-ATX DDR5"), null);
  assert.equal(found("לוח אם Gigabyte B850M EAGLE DDR5 AM5"), null);
});
test("part numbers match with and without the maker's prefix; a neighbour in the series does not", () => {
  assert.equal(found("כרטיס מסך Gigabyte RTX 5070", { mpn: "N5070GAMINGOC-12GD" }).by, "mpn");
  assert.equal(found("מקלדת Logitech MX Keys S", { mpn: "920-011589" }).id, "keys-black");
  assert.equal(found("מקלדת Logitech MX Keys S", { mpn: "920-011588" }), null);
});
test("WooCommerce: price with VAT, versions at different prices and items on order", () => {
  const base = { id: 5, name: "ספק כוח Antec", permalink: "https://shop.test/5", sku: "0-761345-20069-1", is_purchasable: true, is_in_stock: true, prices: { price: "100000", currency_code: "ILS", currency_minor_unit: 2 } };
  assert.equal(woo.toItem(base).price, 1000);
  assert.equal(woo.toItem(base, { priceWithoutVat: true }).price, 1180);
  assert.equal(woo.toItem({ ...base, prices: { ...base.prices, price_range: { min_amount: "100000", max_amount: "120000" } } }), null);
  assert.equal(woo.toItem({ ...base, prices: { ...base.prices, price: "0" } }), null, "a missing price is not zero");
  assert.equal(woo.toItem({ ...base, is_on_backorder: true }).available, false);
  assert.equal(record("ספק כוח Antec 850W", { mpn: base.sku }).gtin, "0761345200691");
});
const product = (offer, more = {}) => `<script type="application/ld+json">${JSON.stringify({ "@type": "Product", name: "כרטיס מסך Gigabyte", sku: "44", offers: { price: "2990", priceCurrency: "ILS", availability: "https://schema.org/InStock", ...offer }, ...more })}</script>`;
test("structured data: only a real price in shekels; a department page is not a product", () => {
  const item = jsonld.toItem(product({}), "/p/44", "shop.test", { idFrom: "sku" });
  assert.deepEqual([item.itemId, item.price, item.available, item.shipping], ["44", 2990, true, null]);
  assert.equal(jsonld.toItem(product({ price: 0 }), "/p/44", "shop.test", { idFrom: "sku" }), null);
  assert.equal(jsonld.toItem(product({ priceCurrency: "USD" }), "/p/44", "shop.test", { idFrom: "sku" }), null);
  assert.equal(jsonld.toItem("<h1>מחשבים</h1>", "/p", "shop.test"), undefined);
  assert.equal(jsonld.identify(product({}), "https://shop.test/p/44", { idFrom: "sku" }), "44");
  assert.equal(jsonld.identify("<h1>לא נמצא</h1>", "https://shop.test/p/44", { idFrom: "sku" }), null);
});
test("a shop that changed its pages is reported and publishes nothing", async () => {
  const urls = Array.from({ length: 8 }, (_, index) => `<loc>https://shop.test/p/${index}</loc>`).join("");
  const fetchFn = async (url) => new Response(new URL(url).pathname === "/robots.txt" ? "User-agent: *\nAllow: /" : /sitemap/.test(url) ? urls : "<h1>new design</h1>", { headers: { "content-type": "text/html" } });
  const context = { discovered: 0, failed: [], brands, retailer: { hosts: ["shop.test"], source: { sitemap: "/sitemap.xml", path: "^/p/" } }, fetchOptions: { fetchFn, sleep: async () => {} } };
  const read = [];
  for await (const row of jsonld.records(context)) if (row) read.push(row);
  assert.equal(read.length, 0);
  assert.match(context.failed.at(-1).itemId, /^page /);
});
test("BAR Digital product page: part number and warranty", () => {
  assert.deepEqual(modulus.details('<div>מק"ט יצרן: GV-N5070GAMING OC-12GD לאתר היצרן</div><p>תקופת אחריות 3 שנים</p>'), { mpn: "GV-N5070GAMING OC-12GD", warranty: { months: 36, text: "" } });
});
test("an affiliate link is used only with a dated agreement and an approved host", () => {
  const offer = { url: "https://shop.test/p/44?a=1", retailer: { hosts: ["shop.test"] } };
  assert.deepEqual(outLink(offer), { href: offer.url, sponsored: false });
  const affiliate = { link: "https://go.partner.test/?to={url}", hosts: ["go.partner.test"] };
  assert.equal(outLink({ ...offer, retailer: { ...offer.retailer, affiliate } }).sponsored, false);
  const approved = { ...offer, retailer: { ...offer.retailer, affiliate: { ...affiliate, approvedOn: "2026-12-30" } } };
  assert.deepEqual(outLink(approved), { href: `https://go.partner.test/?to=${encodeURIComponent(offer.url)}`, sponsored: true });
  assert.equal(outLink({ ...approved, retailer: { ...approved.retailer, affiliate: { ...approved.retailer.affiliate, hosts: ["other.test"] } } }).href, offer.url);
});
