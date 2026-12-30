// Avi Sofer (www.soferavi.co.il). robots.txt allows the category and product pages; the terms have no limit on
// quoting prices. Phones are read in full. Laptop pages carry shop numbers and sometimes contradict themselves,
// so a laptop is used only when the page names a maker's part number that the catalogue already has.
import { openRetailer, PageError } from "../lib/polite-fetch.mjs";
import { canonicalName, colorOf, titleSpecs } from "../lib/product-text.mjs";

const HOST = "www.soferavi.co.il";
const LISTINGS = { phone: ["/קטגוריה/מחשבים-וסלולר/טלפונים-סלולרים/"], laptop: ["/קטגוריה/מחשבים-וסלולר/מחשבים-ניידים/"] };
const unescape = (text) => text.replace(/&#(\d+);/g, (_, code) => String.fromCodePoint(Number(code))).replace(/&#8362;/g, "₪").replace(/&quot;/g, '"').replace(/&nbsp;/g, " ").replace(/&amp;/g, "&");
const BRANDS = [["Apple", /\bapple\b|iphone/i], ["Samsung", /samsung|galaxy/i], ["Xiaomi", /xiaomi|redmi|poco/i], ["ASUS", /\basus\b/i], ["Lenovo", /lenovo/i], ["HP", /\bhp\b/i], ["Dell", /\bdell\b/i], ["Acer", /\bacer\b/i]];

export const productPaths = (html) => [...new Set([...html.matchAll(/href="(https:\/\/www\.soferavi\.co\.il\/[^"#?]+)"/g)].map(([, url]) => new URL(url).pathname))].filter((path) => decodeURI(path).startsWith("/מוצרים/"));

export const identify = (html) => html.match(/"sku":"([\w-]+)"/)?.[1] ?? null;

export function parse(html, path, fetchedAt) {
  const raw = html.match(/<title>([\s\S]*?)<\/title>/)?.[1];
  const itemId = html.match(/"sku":"([\w-]+)"/)?.[1];
  const offer = html.match(/"offers":\{"@type":"Offer"[^{}]*/)?.[0] ?? "";
  const price = Number(offer.match(/"price":"([\d.]+)"/)?.[1]);
  if (!raw || !itemId || !price) throw new PageError("no product data on the page");
  const name = unescape(raw).replace(/ – אבי סופר\s*$/, "").replace(/[\u2066-\u2069]/g, "").trim();
  const text = unescape(html.replace(/<(script|style|svg)[\s\S]*?<\/\1>/g, "").replace(/<[^>]+>/g, " ")).replace(/\s+/g, " ");
  const category = /טלפון סלולרי/.test(name) ? "phone" : /מחשב נייד/.test(name) ? "laptop" : null;
  const brand = BRANDS.find(([, pattern]) => pattern.test(name))?.[0];
  if (!category || !brand) return null;
  const specs = titleSpecs(category, name);
  // The Galaxy pages name the memory only in the specification.
  const capacity = text.match(/(?:נפח אחסון|אחסון|נפח)[^\d]{0,20}(\d{3,4}) ?GB/)?.[1] ?? itemId.match(/(128|256|512)GB/)?.[1];
  if (category === "phone" && !specs.storageGb && capacity) specs.storageGb = Number(capacity);
  if (category === "phone" && !specs.storageGb) return null;
  const delivery = text.match(/משלוח עד הבית: ?(חינם|₪ ?([\d,]+))/);
  const importer = text.match(/יבואן (רשמי|מקביל)/)?.[1];
  const months = text.match(/(\d) שנות אחריות/)?.[1];
  const model = canonicalName(category, name, brand, null).replace(/^Samsung (?=S\d\d)/, "Samsung Galaxy ").replace(/\bULTRA\b/, "Ultra").replace(/ Glacier$/i, "").replace(/\bIPHONE\b/, "iPhone");
  return {
    itemId, url: `https://${HOST}${path}`, category, brand, name: model, label: category === "phone" ? colorOf(name) ?? null : null, gtin: null,
    mpn: category === "laptop" ? text.match(/מק["”״]?ט יצרן:? ([A-Z0-9][A-Z0-9#./-]{5,})/i)?.[1] ?? null : null, matchOnly: category === "laptop", specs, price, currency: "ILS", vatIncluded: true,
    availability: /InStock/.test(offer) ? "in-stock" : /OutOfStock/.test(offer) ? "out-of-stock" : "unknown", condition: "new",
    warranty: months ? { months: Number(months) * 12, text: importer ? `יבואן ${importer}` : "" } : null, importer: importer === "רשמי" ? "official" : importer === "מקביל" ? "parallel" : null,
    shipping: delivery ? { amount: delivery[2] ? Number(delivery[2].replace(",", "")) : 0, currency: "ILS" } : null, fetchedAt, method: "product-page",
  };
}

export async function* records(context) {
  const site = await openRetailer(HOST, context.fetchOptions);
  for (const [category, listings] of Object.entries(LISTINGS)) {
    if (context.categories && !context.categories.includes(category)) continue;
    for (const listing of listings) for (const path of productPaths(await site.page(encodeURI(listing)))) {
      context.discovered += 1;
      try {
        yield parse(await site.page(path), path, new Date().toISOString());
      } catch (error) {
        if (error.name === "RefusedError") throw error;
        context.failed.push({ itemId: decodeURI(path).slice(0, 80), reason: error.message });
      }
    }
  }
}

export function* savedRecords(pages) {
  for (const page of pages) yield parse(page.html, page.path, page.fetchedAt);
}
