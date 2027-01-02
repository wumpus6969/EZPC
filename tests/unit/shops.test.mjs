// The adapters of shops that are read by names, barcodes and part numbers, and the rules that keep wrong matches out.
import assert from "node:assert/strict";
import test from "node:test";
import { createMatcher } from "../../scripts/lib/offers.mjs";
import { readFile } from "node:fs/promises";
import { readCatalog, readJson } from "../../scripts/lib/catalog.mjs";
import { importerOf, titleSpecs } from "../../scripts/lib/product-text.mjs";
import { otherThing, shopRecord } from "../../scripts/lib/shop-item.mjs";
import { LISTINGS, toRecord } from "../../scripts/retailers/onepc.mjs";
import * as feed from "../../scripts/retailers/feed.mjs";
import * as jsonld from "../../scripts/retailers/jsonld.mjs";
import * as modulus from "../../scripts/retailers/modulus.mjs";
import * as woo from "../../scripts/retailers/woo.mjs";
import { bestOffer } from "../../js/pricing.js";
import { judge } from "../../scripts/lib/quality.mjs";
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
  // DotPC lists the price for cash; its own page shows 1,151 for a card where the listed price is 1,123.
  assert.equal(jsonld.toItem(product({ price: "1123.00" }), "/p/44", "shop.test", { idFrom: "sku", cardFee: 0.025 }).price, 1151);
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

test("what is made for a product is not the product, in every department", () => {
  const other = {
    headphones: ["כיסוי סיליקון לאוזניות AirPods 4 מבית Target בצבע אדום", "כיסוי X-Doria Defense Journey למארז AirPods Pro, צהוב", "סטנד אוזניות ומפצל USB GENIUS GX-UH100", "דיבורית Bluetooth עם קליפס ואוזנייה נשלפת Coral VIBE 5", "חבילת אוזניות גיימינג Razer BlackShark V2, Barracuda X", "Silicone Case for AirPods 4"],
    keyboards: ["משענת פרק כף יד 1StPlayer KW1 למקלדות Tenkeyless", "מנח יד Cooler Master WR531", "לוח מקשים נומרי Gold Touch KY-NUM, שחור"],
    gpu: ["מארז - עכבר ALPHYN AM10 + כרטיס מסך PowerColor RX 9060 XT 16GB"],
    networking: ["רישיון D-Link DWC-1000 לשליטה על AP6", "מזרק PoE CUDY POE400X שחור"],
    monitor: ["קונסולת KVM ATEN 19 אינץ' LCD", "מרחיב תצוגה כפול למחשב נייד Connect2 2CEXS14", "מגן מסך ל־iPad"],
    phone: ["כיסוי Samsung Galaxy S26 Ultra", "מטען Apple 20W", "Leather Case for iPhone 17"], laptop: ["סוללה למחשב נייד Lenovo ThinkPad T14"], tablet: ["כיסוי מקלדת לטאבלט Samsung Galaxy Tab S11"],
    memory: ["זיכרון Lenovo ThinkSystem RDIMM 32GB TruDDR5 4800MHz"], storage: ["כונן Micron 7.68TB 7400 PRO NVMe U.3 SSD"], desktop: ["מודול מחשב OPS iiyama OPC5801BC"], psu: ["ספק כוח Seasonic 600W 2U SS-600H2U"],
  };
  for (const [category, names] of Object.entries(other)) for (const name of names) assert.ok(otherThing(category, name), `${category}: ${name}`);
  const real = {
    headphones: ["אוזניות Apple AirPods 4", "אוזניות Logitech Zone Wireless 2 ES UC version with receiver", "אוזנית מוקד Yealink YHS36 E2 Mono", "JBL Quantum 800 6925281969584", "Razer Kaira X PlayStation License אוזניות"],
    keyboards: ["עכבר אלחוטי Logitech M171 עם מקלט USB, כחול", "HP Mouse wireless 200 שחור X6W31AA", "מקלדת גיימינג Razer Ornata V3 - מקשים דלוקיים", "ערכת גיימינג CORSAIR 4‑in‑1"],
    monitor: ['מסך מחשב Gigabyte M27Q3 27" QHD 320Hz KVM', "פאנל מגע אינטראקטיבי IIYAMA ProLite 24''"], cooler: ["מאוורר Noctua NH-D15 למעבד"], gpu: ["כרטיס מסך MSI RTX 5070 12G TRIO OC בצבע שחור + RGB"],
    memory: ["Klevv DDR5 32GB (2x16GB) 6000 CL28 Urban V RGB לבן"], storage: ["SSD פנימי Lexar NQ100 2TB אפור גרפיט"], tablet: ["טאבלט ילדים OUKITEL OT6 Kids בצבע אפור עם כיסוי ורוד"], desktop: ["Apple Mac mini M4 עם זיכרון 16GB ו-SSD 1TB, כסוף"], case: ["מארז מחשב Corsair 3500X Mid-Tower – עם פאנלים מזכוכית"],
  };
  for (const [category, names] of Object.entries(real)) for (const name of names) assert.equal(otherThing(category, name), null, `${category}: ${name}`);
});

test("a department of a shop does not turn a cover into headphones", () => {
  const card = { itemId: "218282", name: "כיסוי סיליקון לאוזניות AirPods 4 מבית Target בצבע אדום", mpn: "T-4", brand: "Target", price: 19, stock: "in-stock" };
  const listing = Object.keys(LISTINGS).find((id) => LISTINGS[id] === "headphones");
  assert.equal(toRecord(card, listing, null, "2026-12-30T12:00:00Z"), null);
  assert.equal(toRecord({ ...card, name: "אוזניות Target AirPods 4" }, listing, null, "2026-12-30T12:00:00Z")?.category, "headphones");
});

test("a name without the word is not guessed to be a mouse", () => {
  assert.equal(titleSpecs("keyboards", "AULA F75 Max").kind, undefined);
  assert.equal(titleSpecs("keyboards", "HP 330 עכבר ומקלדת אלחוטיים").kind, "set");
  assert.equal(titleSpecs("keyboards", "מקלדת Logitech MX Keys S ועכבר MX Master 3S").kind, "set");
  assert.equal(titleSpecs("keyboards", "מקלדת AULA F75").kind, "keyboard");
});

test("no accessory, part or bundle is published as a device", async () => {
  for (const [category, file] of Object.entries(await readCatalog())) if (category !== "accessories") for (const model of file.products) assert.equal(otherThing(category, model.name), null, model.name);
});

test("the importer is written only when the shop states it", () => {
  for (const text of ["12 חודשים יבואן רישמי", "שנה, יבואן רשמי", "אחריות היבואן הרשמי", "עם אחריות יבואן רשמית בישראל"]) assert.equal(importerOf(text), "official", text);
  for (const text of ["יבואן מקביל", "אחריות שנה, יבוא מקביל", "ייבוא מקביל"]) assert.equal(importerOf(text), "parallel", text);
  for (const text of ["", null, "36 חודשי אחריות יצרן רשמי", "CD-LOG", "במעבדות היבואן", "הספק/יבואן CMS", "לא יבואן רשמי", "יבואן רשמי או יבוא מקביל", "כבל מקביל למדפסת"]) assert.equal(importerOf(text), null, String(text));
});

test("a promise for all products counts only where the shop's entry quotes it and the page shows it", () => {
  const promise = "כל רכיב ומחשב מסופקים חדשים באריזה מקורית עם אחריות יבואן רשמית";
  const page = (body) => `<script type="application/ld+json">${JSON.stringify({ "@type": "Product", name: "GPU", sku: "A-1", offers: { price: 100, priceCurrency: "ILS" } })}</script><p>${body}</p>`;
  const read = (body, source) => jsonld.toItem(page(body), "/p/1", "shop.test", { idFrom: "sku", ...source }).importer;
  assert.equal(read(promise, { importerPromise: promise }), "official");
  assert.equal(read(promise), null);
  assert.equal(read("אין כאן דבר", { importerPromise: promise }), null);
  assert.equal(read("למה לקוחות קונים אצלנו: אחריות היבואן הרשמי"), null);
  assert.equal(read("אחריות: 12 חודשי אחריות יבואן רשמי המילטון"), "official");
});
test("a product file without categories: the catalogue's exact part number decides, the shop's own number never invents one", () => {
  const index = feed.partNumbers(files());
  const row = (more) => ({ sku: "301", name: "GIGABYTE RTX 5070 OC", mpn: "", brand: "GIGABYTE", price_ils_incl_vat: "2500.00", in_stock: "yes", url: "https://shop.test/product.php?id=77", image_url: "", ...more });
  const item = (more) => feed.toItem(row(more), index);
  assert.deepEqual([item({ mpn: "GV-N5070GAMING OC-12GD" }).category, item({ sku: "GV-N5070GAMING OC-12GD" }).category], ["gpu", "gpu"]);
  const plain = item({ sku: "1001143-X" });
  assert.deepEqual([plain.itemId, plain.price, plain.available, plain.category, plain.mpn], ["77", 2500, true, undefined, ""]);
  assert.equal(item({ mpn: "GV-N5070GAMING OC-12GD", brand: "MSI", name: "RTX 5070" }).category, undefined, "another maker");
  assert.equal(item({ in_stock: "no" }).available, false);
  assert.equal(item({ price_ils_incl_vat: "" }), null);
  assert.equal(item({ url: "https://shop.test/" }), null);
  const stated = { condition: "new", shipping: { amount: 70, currency: "ILS" } };
  const made = (more) => shopRecord({ ...item(more), ...stated }, { brands: { gpu: ["Gigabyte"] }, fetchedAt: "2027-01-01T00:00:00Z" });
  assert.deepEqual([made({ mpn: "GV-N5070GAMING OC-12GD" }).condition, made({ mpn: "GV-N5070GAMING OC-12GD" }).shipping.amount], ["new", 70]);
  assert.equal(made({ mpn: "GV-N5070GAMING OC-12GD", name: "GIGABYTE RTX 5070 OC refurbished" }), null, "the name of one item outweighs it");
});
test("two shops with one price list count as one", () => {
  const offer = (id, more = {}) => ({ retailerId: id, retailer: { id, name: id, region: "IL", ...more }, price: { state: "fresh", availability: "in-stock" }, record: { price: 100, currency: "ILS", vatIncluded: true, condition: "new", shipping: null, retailerId: id } });
  const best = (...offers) => bestOffer({ category: "gpu", offers }, { exchangeRates: {} });
  assert.deepEqual([best(offer("a"), offer("b", { samePricesAs: "a" })).retailers, best(offer("a"), offer("b")).retailers], [1, 2]);
  const prices = { offers: Object.fromEntries(["a", "b"].map((id) => [id, { offerId: id, productId: "g5070", retailerId: id, price: 100, currency: "ILS", condition: "new", availability: "in-stock" }])) };
  const shops = (seller) => judge({ files: { gpu: files().gpu }, prices, rules: {}, seller }).get("g5070").shops;
  assert.deepEqual([shops(() => "a"), shops()], [1, 2]);
});
test("visitors see the names of the shops that are read, and nothing about how we read them", async () => {
  const { retailers } = await readJson("retailers");
  const notes = Object.values((await readJson("retailer-access")).retailers);
  const published = await readFile(new URL("../../data/retailers.json", import.meta.url), "utf8");
  assert.doesNotMatch(published, /"(?:access|evidence|needs|terms|robots)":/);
  assert.match(await readFile(new URL("../../_config.yml", import.meta.url), "utf8"), /^exclude: .*data\/retailer-access\.json/m);
  for (const [path, name] of [["methodology", (shop) => shop.name], ["en/methodology", (shop) => shop.nameEn ?? shop.name]]) {
    const html = await readFile(new URL(`../../${path}/index.html`, import.meta.url), "utf8");
    assert.deepEqual([...html.match(/<ul class="shops">(.*?)<\/ul>/)[1].matchAll(/<bdi>(.*?)<\/bdi>/g)].map((match) => match[1]), retailers.filter((shop) => shop.enabled).map(name), path);
    for (const access of notes) for (const text of [access.needs, access.needsEn, access.summary]) if (text) assert.ok(!html.includes(text), `${path}: ${text}`);
    assert.doesNotMatch(html, /robots\.txt|EZPCBot/);
  }
});
