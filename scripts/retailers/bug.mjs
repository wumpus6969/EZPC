// BUG (www.bug.co.il).
// Basis for access, checked 2026-12-30:
//   robots.txt        product and category pages are allowed
//   /llms.txt         lets AI systems reference specifications, availability, price and warranty as
//                     listed on the live product page, with a link to it, and names /brand/ for crawling
//   /terms/           no clause against automated reading or reuse of product facts
// On the same day the site's firewall answered this scanner with a browser challenge. The scanner stops
// there: it does not solve challenges or change identity. BUG has to allow it first (docs/RETAILERS.md).
// Kept: facts only. Not kept: photos and marketing text. The warranty line is kept word for word.
import { decode, stripTags, table } from "../lib/html.mjs";
import { openRetailer } from "../lib/polite-fetch.mjs";
import { cleanName, sizeFromName } from "../lib/names.mjs";

export const id = "bug";
export const host = "www.bug.co.il";
export const LISTINGS = [
  { category: "phone", path: "/smartphones/" },
  { category: "laptop", path: "/laptops/" },
  { category: "monitor", path: "/computerscreens/" },
  { category: "tablet", path: "/tablets/" },
  { category: "desktop", path: "/desktops/" },
  { category: "desktop", path: "/allinonecomputers/" },
  { category: "case", path: "/pccases" },
  { category: "keyboards", path: "/keyboardsandmouses/" },
  { category: "headphones", path: "/headphones/" },
];

const attribute = (text, name) => decode(decode(text.match(new RegExp(`${name}="([^"]*)"`))?.[1] ?? "")).trim(); // The site encodes these twice.

// The cards of a category page: item id, maker, name, page and price.
export function discover(html) {
  const found = new Map();
  for (const block of html.split(/(?=<div class="[^"]*product-cube[^"]*"[^>]*data-prodID=)/).slice(1)) {
    const itemId = attribute(block, "data-prodID");
    const path = block.match(/href="(\/brand\/[^"?#]+)"/)?.[1];
    const price = Number(block.match(/<div class="price">[\s\S]{0,400}?([\d,]+(?:\.\d+)?)\s*₪/)?.[1]?.replace(/,/g, ""));
    if (itemId && path && !found.has(itemId)) found.set(itemId, { itemId, path: decode(path), brand: attribute(block, "data-manufacturer"), name: attribute(block, "data-fullName"), price: price || null });
  }
  return [...found.values()];
}

const jsonBlocks = (html) => [...html.matchAll(/<script[^>]*ld\+json[^>]*>([\s\S]*?)<\/script>/g)].flatMap(([, text]) => {
  try {
    return [JSON.parse(text)].flat();
  } catch {
    try { return [JSON.parse(text.replace(/[\u0000-\u001f]+/g, " "))].flat(); } catch { return []; }
  }
});

// One product page. Throws when the page does not state a product, a price and an identifier.
export function parse(html, path) {
  const blocks = jsonBlocks(html);
  const product = blocks.find((block) => block["@type"] === "Product");
  if (!product?.offers) throw new Error("no product data on the page");
  const heading = html.match(/class='p-manufacturer'>[\s\S]*?<\/div>\s*<div>([\s\S]*?)<\/div>/)?.[1];
  const barcode = stripTags(html.match(/id="barcode-container">([\s\S]*?)<\/span>/)?.[1] ?? "").replace(/\D/g, "");
  const maker = stripTags(html.match(/id="manufacturer-barcode-container">([\s\S]*?)<\/span>/)?.[1] ?? "");
  const warranty = stripTags(html.match(/id="warranty-container"[^>]*>([\s\S]*?)<\/div>/)?.[1] ?? "").replace(/^אחריות:\s*/, "");
  const delivery = stripTags(html.match(/class="delivery-time-container"[^>]*>([\s\S]*?)<\/div>/)?.[1] ?? "");
  const crumbs = blocks.find((block) => block["@type"] === "BreadcrumbList")?.itemListElement ?? [];
  const offer = product.offers;
  const schema = (value) => String(value ?? "").split("/").pop();
  const benefits = html.slice(Math.max(0, html.indexOf('id="prod-cnd"') - 6000), html.indexOf('id="prod-cnd"') + 200);
  return {
    path,
    name: stripTags(heading ?? product.name),
    brand: stripTags(product.brand?.name ?? "").split(" - ").pop().trim(),
    gtin: validGtin(barcode) ? barcode : null,
    itemCode: barcode || null,
    // Codes without a letter are the importer's stock numbers.
    mpn: /^(?=.*[A-Za-z])[A-Za-z0-9][A-Za-z0-9 ./#+_-]{3,39}$/.test(maker) ? maker : null,
    category: crumbs.length > 2 ? stripTags(crumbs.at(-2).item?.name ?? "") : null,
    price: Number(offer.price),
    currency: offer.priceCurrency,
    availability: { InStock: "in-stock", OutOfStock: "out-of-stock", SoldOut: "out-of-stock", Discontinued: "out-of-stock" }[schema(offer.availability)] ?? "unknown",
    condition: { NewCondition: "new", RefurbishedCondition: "refurbished", UsedCondition: "used" }[schema(offer.itemCondition)] ?? "unknown",
    warranty: warranty || null,
    importer: /יבואן רשמי/.test(warranty) ? "official" : /יבוא(ן)? מקביל/.test(warranty) ? "parallel" : null,
    freeShipping: /משלוח חינם/.test(stripTags(benefits)),
    delivery: delivery || null,
    vatIncluded: true, // Stated in the terms of sale, clause 20.3.
    rows: table(html),
  };
}

// GS1 check digit, so an internal stock number is not taken for a barcode.
export function validGtin(code) {
  if (!/^(\d{8}|\d{12,14})$/.test(code)) return false;
  const digits = [...code].map(Number);
  const check = digits.pop();
  const sum = digits.reverse().reduce((total, digit, index) => total + digit * (index % 2 ? 1 : 3), 0);
  return (10 - (sum % 10)) % 10 === check;
}

const KIND = [[/^מסך נייד|^מסך מחשב|^מסך גיימינג/, "monitor"], [/^מחשב נייד/, "laptop"], [/^טאבלט/, "tablet"], [/^סמארטפון/, "phone"], [/^מקלדת|^עכבר/, "keyboards"], [/^אוזניות/, "headphones"], [/^מארז מחשב/, "case"], [/^מחשב (נייח|גיימינג)|All.in.One/i, "desktop"]];
export const categoryOf = (name) => KIND.find(([pattern]) => pattern.test(name))?.[1] ?? null;

// Facts the store states in the product title itself.
function titleSpecs(category, name) {
  const specs = {};
  if (category === "monitor") {
    const size = sizeFromName(name);
    if (size) specs.sizeIn = size;
    if (/קעור/.test(name)) specs.curved = true;
    if (/^מסך נייד/.test(name)) specs.portable = true;
  }
  if (category === "keyboards") specs.kind = /מקלדת/.test(name) ? "keyboard" : /עכבר|mouse/i.test(name) ? "mouse" : undefined;
  if (category === "keyboards" || category === "headphones") specs.connection = /אלחוטי/.test(name) ? "wireless" : /חוטי/.test(name) ? "wired" : undefined;
  if (category === "phone") {
    if (/iPhone/.test(name)) specs.os = "iOS";
    const memory = name.match(/(\d+)GB\+(\d+)(GB|TB)/) ?? name.match(/()(\d+)(GB|TB)/);
    if (memory?.[1]) specs.ramGb = Number(memory[1]);
    if (memory) specs.storageGb = Number(memory[2]) * (memory[3] === "TB" ? 1000 : 1);
  }
  return Object.fromEntries(Object.entries(specs).filter(([, value]) => value !== undefined));
}

const number = (text) => Number(text?.match(/\d+(?:\.\d+)?/)?.[0]) || undefined;
function pageSpecs(category, rows) {
  const row = (pattern) => rows.find(([label]) => pattern.test(label))?.[1];
  if (category !== "monitor") return {};
  const resolution = row(/^רזולוצי/)?.match(/(\d{3,4})\s*[x×]\s*(\d{3,4})/i);
  return Object.fromEntries(Object.entries({ sizeIn: number(row(/^גודל מסך \(אינץ/)), resolution: resolution && `${resolution[1]}x${resolution[2]}`, refreshHz: number(row(/^קצב רענון/)), panel: row(/^סוג פאנל/) }).filter(([, value]) => value));
}

const url = (path) => `https://${host}${path}`;

export function fromCard(card, fetchedAt) {
  const category = categoryOf(card.name);
  if (!category) return null;
  // A category page does not state stock, condition or warranty, so they stay unknown.
  return { itemId: card.itemId, url: url(card.path), category, brand: card.brand, ...cleanName(card.name, card.brand), gtin: card.path.split("/").find(validGtin) ?? null, mpn: null, specs: titleSpecs(category, card.name), price: card.price, currency: "ILS", vatIncluded: true, availability: "unknown", condition: "unknown", warranty: null, importer: null, shipping: null, fetchedAt, method: "category-page" };
}

export function fromPage(card, page, fetchedAt) {
  const category = categoryOf(page.name) ?? categoryOf(card.name);
  if (!category) return null;
  return { itemId: card.itemId, url: url(card.path), category, brand: page.brand, ...cleanName(page.name, page.brand), gtin: page.gtin, mpn: page.mpn, specs: { ...titleSpecs(category, page.name), ...pageSpecs(category, page.rows) }, price: page.price, currency: page.currency, vatIncluded: page.vatIncluded, availability: page.availability, condition: page.condition, warranty: page.warranty, importer: page.importer, shipping: page.freeShipping ? { amount: 0, currency: page.currency } : null, fetchedAt, method: "product-page" };
}

// Live scan. Yields one record per product; `context` counts what happened.
export async function* records(context) {
  const site = await openRetailer(host, context.fetchOptions);
  for (const listing of LISTINGS) {
    const cards = discover(await site.page(listing.path));
    context.discovered += cards.length;
    for (const card of cards.slice(0, context.limit ?? Infinity)) {
      if (context.wanted && !context.wanted.has(card.itemId)) continue;
      try {
        const page = parse(await site.page(card.path), card.path);
        const record = fromPage(card, page, new Date().toISOString());
        if (record) yield record;
      } catch (error) {
        if (error.name === "RefusedError") throw error;
        context.failed.push({ itemId: card.itemId, reason: error.message });
      }
    }
  }
}

// Pages that were already received, with the time each one was read.
export function* savedRecords(pages) {
  const seen = new Set();
  const cards = pages.filter((page) => page.type === "listing").flatMap((page) => discover(page.html).map((card) => ({ card, fetchedAt: page.fetchedAt })));
  for (const page of pages.filter((item) => item.type === "product")) {
    const card = cards.find((item) => item.card.path === page.path)?.card;
    const record = card && fromPage(card, parse(page.html, page.path), page.fetchedAt);
    if (record && !seen.has(record.itemId)) { seen.add(record.itemId); yield record; }
  }
  for (const { card, fetchedAt } of cards) {
    const record = seen.has(card.itemId) ? null : fromCard(card, fetchedAt);
    if (record) { seen.add(card.itemId); yield record; }
  }
}
