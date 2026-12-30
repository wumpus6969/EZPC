// 1PC (1pc.co.il). robots.txt allows /web/ to every reader; the terms have no limit on reading or quoting
// prices with a link. The category pages carry the price, the stock and the maker's part number, so one
// pass over them refreshes everything. A product page is read once, for the specification and warranty.
import { openRetailer, PageError } from "../lib/polite-fetch.mjs";
import { otherThing } from "../lib/shop-item.mjs";
import { brandName, canonicalName, complete, plain, rowSpecs, titleSpecs } from "../lib/product-text.mjs";

const HOST = "1pc.co.il";
const FREE_SHIPPING_FROM = 2000; // https://1pc.co.il/web/page/shipping
export const LISTINGS = { 158: "cpu", 192: "gpu", 167: "motherboard", 45: "memory", 358: "storage", 356: "storage", 88: "psu", 118: "case", 429: "cooler", 367: "phone", 302: "laptop", 408: "monitor", 327: "tablet", 114: "desktop", 336: "desktop", 406: "desktop", 403: "desktop", 119: "keyboards", 8035: "keyboards", 8045: "keyboards", 120: "keyboards", 8043: "headphones", 736: "headphones", 122: "headphones", 360: "networking", 259: "networking", 493: "accessories" };
const DESKTOP_KIND = { 114: "mini", 406: "all-in-one" };
const NOT = { psu: /אל[- ]?פסק|\bUPS\b/i, memory: /sodimm|so-dimm|למחשב נייד|ללפטופ|ddr3|ddr2|מאוורר|קירור/i, case: /^(?!.*(?:מארז|מגדל)).*(?:מאוורר|רגלי|כבל|מתאם|riser|פאנל)/i, phone: /כיסוי|מגן|מטען|שעון/i, laptop: /^(?!.*מחשב)/, monitor: /זרוע|מעמד|טלוויזיה|כבל/i, tablet: /^(?!.*(?:טאבלט|אייפד|ipad|tab)).*|קורא ספרים|לוח ציור|huion/i, headphones: /מעמד|stand|כריות|רמקול|כיסוי|נרתיק|silicone|carrying|meta quest/i, keyboards: /bungee|משטח|כיסוי/i, networking: /כבל|אנטנה|מתאם/i, storage: /מתאם|מארז לכונן|תחנת עגינה/i, gpu: /מעמד|תומך|riser/i, motherboard: /מתאם/i, cpu: /משחה/i, desktop: /תיק|מעמד/i, cooler: /משחה|מסגרת|מתאם/i, accessories: /כבל|מתאם|רגלי|פאנל|riser|בקר/i };

const decode = (text) => text.replace(/&#x([0-9a-f]+);/gi, (_, code) => String.fromCodePoint(Number.parseInt(code, 16))).replace(/&#(\d+);/g, (_, code) => String.fromCodePoint(Number(code))).replace(/&quot;/g, '"').replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&");

// The products of one category page. A card that cannot be read is counted, never guessed.
export function cards(html) {
  const found = [];
  for (const [, id, meta, body] of html.matchAll(/<article class="pcard[^"]*" data-product-id="(\d+)" data-analytics-item="([^"]*)">([\s\S]*?)<\/article>/g)) {
    try {
      const item = JSON.parse(decode(meta));
      const stock = body.match(/pcard-stock ([\w -]+)"/)?.[1] ?? "";
      found.push({ itemId: id, name: item.item_name, mpn: item.sku, brand: item.item_brand, price: Number(item.price), stock: /is-(wh|store)/.test(stock) ? "in-stock" : /out|none/.test(stock) ? "out-of-stock" : "unknown" });
    } catch { found.push(null); }
  }
  return found;
}
export const lastPage = (html) => Math.max(1, ...[...html.matchAll(/[?&]page=(\d+)/g)].map(([, page]) => Number(page)));

// The product page: structured data plus the visible delivery line.
export function details(html) {
  const data = [...html.matchAll(/<script[^>]*ld\+json[^>]*>([\s\S]*?)<\/script>/g)].map(([, text]) => { try { return JSON.parse(text); } catch { return null; } });
  const product = data.find((item) => item?.["@type"] === "Product");
  if (!product) throw new PageError("no product data on the page");
  const text = html.replace(/<(script|style|svg)[\s\S]*?<\/\1>/g, "").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ");
  return { product, shipping: text.match(/משלוח עד הבית: ₪([\d.,]+)/)?.[1] ?? null };
}

// The shop's own number for the product that a page shows. Used to check links.
export const identify = (html) => String(details(html).product.url ?? "").match(/\/web\/item\/(\d+)$/)?.[1] ?? null;

const isGtin = (text) => /^\d{12,14}$/.test(text) && [...text.padStart(14, "0")].reduce((sum, digit, index) => sum + Number(digit) * (index % 2 ? 1 : 3), 0) % 10 === 0;
const years = { שנה: 12, שנתיים: 24, "שנה אחת": 12 };
const NUMBER = { שתי: 2, שלוש: 3, ארבע: 4, חמש: 5, שש: 6, שבע: 7, שמונה: 8, תשע: 9, עשר: 10 };
export function warrantyMonths(text) {
  const value = String(text ?? "").trim();
  const digits = value.match(/(\d{1,2}) ?(חודש|שנ|year|month)/i);
  if (digits) return Number(digits[1]) * (/חודש|month/i.test(digits[2]) ? 1 : 12);
  const words = value.match(/(שתי|שלוש|ארבע|חמש|שש|שבע|שמונה|תשע|עשר) שנ/);
  if (words) return NUMBER[words[1]] * 12;
  return years[value] ?? (/^שנתיים/.test(value) ? 24 : /^שנה/.test(value) ? 12 : null);
}

export function toRecord(card, listing, page, fetchedAt) {
  let category = LISTINGS[listing];
  if (!category || !card || NOT[category]?.test(plain(card.name)) || (category !== "accessories" && otherThing(category, card.name))) return null;
  if (category === "cooler" && /למארז|case fan|fan kit|מאווררי/i.test(card.name)) category = "accessories";
  const rows = (page?.product.additionalProperty ?? []).map(({ name, value }) => [String(name), String(value)]);
  const brand = brandName(card.brand);
  const code = String(card.mpn ?? "").trim();
  const gtin = isGtin(code) ? code.padStart(13, "0").slice(-13) : null;
  // A long number that is not a valid barcode identifies nothing outside the shop.
  const mpn = !code || /^\d{9,}(-\w+)?$/.test(code) ? null : code;
  const name = canonicalName(category, card.name, brand, code);
  if (/^OEM [\d-]+$/.test(name)) return null; // no name at all, only a shop number
  const pack = /tray|טריי/i.test(card.name) ? "Tray" : /box|WOF/i.test(card.name + code) ? "Box" : null;
  const device = category === "phone" || category === "tablet";
  const title = titleSpecs(category, card.name);
  const listed = rowSpecs(category, rows);
  // When the name and the table disagree on what decides the price, neither is used.
  const conflict = ["storageGb", "ramGb", "capacityGb", "vramGb", "chip"].filter((key) => title[key] && listed[key] && title[key] !== listed[key]);
  const specs = { ...listed, ...title };
  for (const key of conflict) delete specs[key];
  if (DESKTOP_KIND[listing]) specs.kind = DESKTOP_KIND[listing];
  if (category === "cooler" && !specs.type && specs.heightMm && !specs.radiatorMm) specs.type = "air";
  if (category === "accessories" && !specs.kind) return null;
  const offer = page ? [page.product.offers].flat()[0] : null;
  const condition = /משומש|PULL/.test(card.name) ? "used" : /מחודש|refurb/i.test(card.name) ? "refurbished" : { NewCondition: "new", RefurbishedCondition: "refurbished", UsedCondition: "used" }[String(offer?.itemCondition ?? "").split("/").at(-1)] ?? "unknown";
  const value = (pattern) => rows.find(([label]) => pattern.test(label))?.[1]?.trim();
  const provider = value(/נותן האחריות|ספק יבואן/);
  const term = (value(/תקופת ותנאי האחריות|^אחריות$/) ?? "").replace("חודש י", "חודשי") || undefined;
  const shipping = page?.shipping ? Number(page.shipping.replace(",", "")) : null;
  return {
    itemId: card.itemId, url: `https://${HOST}/web/item/${card.itemId}`, category, brand, name, label: device ? specs.color ?? null : category === "cpu" ? pack : null, gtin, mpn, specs: complete(category, specs, name), 
    price: card.price, currency: "ILS", vatIncluded: true, availability: card.stock, condition,
    warranty: term ? { months: warrantyMonths(term), text: [term.replace(/^(?:\d+ ?(?:חודש\S*|שנ\S+)|שנה|שנתיים|\S+ שנים)$/, ""), /יבואן רשמי/.test(provider ?? "") ? "" : provider].filter(Boolean).join(", ").slice(0, 120) } : null, importer: /יבואן רשמי|יצרן רשמי/.test(`${provider} ${term}`) ? "official" : /מקביל/.test(`${provider} ${term}`) ? "parallel" : null,
    shipping: card.price >= FREE_SHIPPING_FROM ? { amount: 0, currency: "ILS" } : Number.isFinite(shipping) && shipping !== null ? { amount: shipping, currency: "ILS" } : null, fetchedAt, method: page ? "product-page" : "category-page",
  };
}

// Live scan. The category pages always; a product page only for an item without stored details, up to `details` of them.
export async function* records(context) {
  const site = await openRetailer(HOST, context.fetchOptions);
  const fresh = [];
  const seen = new Set();
  for (const [listing, category] of Object.entries(LISTINGS)) {
    if (context.categories && !context.categories.includes(category)) continue;
    let pages = 1;
    for (let page = 1; page <= pages; page += 1) {
      try {
        const html = await site.page(`/web/cat/${listing}${page > 1 ? `?page=${page}` : ""}`);
        if (page === 1) pages = Math.min(lastPage(html), 60);
        const at = new Date().toISOString();
        for (const card of cards(html)) {
          context.discovered += 1;
          if (!card) { context.failed.push({ itemId: `page ${listing}/${page}`, reason: "unreadable card" }); continue; }
          if (seen.has(card.itemId)) continue;
          seen.add(card.itemId);
          if (context.known?.has(card.itemId)) yield toRecord(card, listing, null, at);
          else if (!context.wanted) fresh.push([card, listing, at]);
        }
      } catch (error) {
        if (error.name === "RefusedError") throw error;
        context.failed.push({ itemId: `page ${listing}/${page}`, reason: error.message });
      }
    }
  }
  for (const [index, [card, listing, at]] of fresh.entries()) {
    let page = null;
    if (index < (context.details ?? 300)) try { page = details(await site.page(`/web/item/${card.itemId}`)); } catch (error) {
      if (error.name === "RefusedError") throw error;
      context.failed.push({ itemId: card.itemId, reason: error.message });
    }
    yield toRecord(card, listing, page, at);
  }
}

// Pages that were already received. type "listing" has a category number; type "item" is the page or its extracted data.
export function* savedRecords(pages) {
  const items = new Map(pages.filter((page) => page.type === "item").map((page) => [String(page.itemId), page]));
  const seen = new Set();
  for (const page of pages.filter((item) => item.type === "listing")) for (const card of cards(page.html)) {
    if (!card || seen.has(card.itemId)) continue;
    seen.add(card.itemId);
    const saved = items.get(card.itemId);
    const read = saved && (saved.html.startsWith("{") ? JSON.parse(saved.html) : details(saved.html));
    // A page that turned out to show another product is not used.
    yield toRecord(card, page.listing, read?.product.url?.endsWith(`/${card.itemId}`) ? read : null, page.fetchedAt);
  }
}
