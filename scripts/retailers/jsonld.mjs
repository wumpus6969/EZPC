// Shops whose product pages carry schema.org Product data and whose sitemap lists them.
// Every product is one page, so pages that hold nothing we compare are remembered by the caller and read less often.
import { createHash } from "node:crypto";
import { openRetailer, PageError } from "../lib/polite-fetch.mjs";
import { importerOf, plain } from "../lib/product-text.mjs";
import { kindOf, shopRecord } from "../lib/shop-item.mjs";

const unescape = (text) => String(text ?? "").replace(/&#(\d+);/g, (_, code) => String.fromCodePoint(Number(code))).replace(/&quot;/g, '"').replace(/&amp;/g, "&");
const last = (value) => String(value ?? "").split("/").at(-1);

export function productData(html) {
  for (const [, body] of html.matchAll(/<script[^>]*ld\+json[^>]*>([\s\S]*?)<\/script>/g)) {
    let data;
    try { data = JSON.parse(body); } catch { continue; }
    const found = [data].flat().flatMap((item) => item?.["@graph"] ?? [item]).find((item) => item?.["@type"] === "Product");
    if (found) return found;
  }
  // Some sitemaps list department pages next to the products.
  return null;
}

// Shops without a public item number get a short fingerprint of the page address that the page itself declares.
const idOf = (product, path, { idFrom } = {}) => {
  if (!product) return null;
  const sku = String(product.sku ?? "");
  if (idFrom === "sku") return /^[\w-]{1,60}$/.test(sku) ? sku : null;
  return createHash("sha1").update(decodeURI(new URL([product.offers].flat()[0]?.url ?? "", `https://x${path}`).pathname)).digest("hex").slice(0, 12);
};

export function toItem(html, path, host, source = {}) {
  const product = productData(html);
  if (!product) return undefined;
  const offer = [product.offers].flat()[0];
  // A shop whose page shows the price for cash or a bank transfer: what paying by card costs is what other shops show.
  const price = source.cardFee ? Math.round(Number(offer?.price) * (1 + source.cardFee)) : Number(offer?.price);
  const itemId = idOf(product, path, source);
  if (!itemId || offer?.priceCurrency !== "ILS" || !(price > 0)) return null;
  const rate = Number([offer.shippingDetails].flat()[0]?.shippingRate?.value);
  const shown = plain(html.replace(/<(script|style|svg)[\s\S]*?<\/\1>/g, "").replace(/<[^>]+>/g, " "));
  const months = shown.match(/אחריות:? ?(\d{1,2}) (?:חודשי|חודשים)/)?.[1] ?? (shown.match(/אחריות:? ?(\d) שנ/)?.[1] ?? 0) * 12;
  const stated = String(product.mpn ?? "") === String(product.sku ?? "") ? "" : product.mpn;
  return {
    itemId, url: `https://${host}${path}`, name: plain(unescape(product.name)), brand: product.brand?.name ?? "", mpn: unescape(stated), gtin: product.gtin13 ?? product.gtin ?? (source.idFrom === "sku" ? product.sku : ""),
    price, available: last(offer.availability) === "InStock", condition: { NewCondition: "new", RefurbishedCondition: "refurbished", UsedCondition: "used" }[last(offer.itemCondition)],
    warranty: Number(months) ? { months: Number(months), text: "" } : null,
    shipping: Number.isFinite(rate) ? { amount: rate, currency: "ILS" } : /מחיר משלוח: חינם/.test(shown) ? { amount: 0, currency: "ILS" } : null, method: "product-page",
    // The product's own warranty line. A general promise elsewhere on the page counts only where the shop's entry
    // in data/retailers.json quotes it, because it covers every product, and only while the page still shows it.
    importer: importerOf(shown.match(/אחריות: ?(.{0,60})/)?.[1]) ?? (source.importerPromise && shown.includes(source.importerPromise) ? importerOf(source.importerPromise) : null),
  };
}

export const identify = (html, url, source) => { try { return idOf(productData(html), new URL(url).pathname, source); } catch { return null; } };

export async function* records(context) {
  const { source, hosts } = context.retailer;
  const site = await openRetailer(hosts[0], { delayMs: 2000, ...context.fetchOptions });
  const wanted = new RegExp(source.path);
  // The short scan opens only the known pages of popular items.
  const paths = context.wanted ? context.paths.filter(([itemId]) => context.wanted.has(itemId)).map(([, path]) => path) : [...new Set([...(await site.page(source.sitemap)).matchAll(/<loc>\s*(.*?)\s*<\/loc>/g)].map(([, url]) => new URL(unescape(url))).filter((url) => url.host === hosts[0] && wanted.test(decodeURI(url.pathname))).map((url) => url.pathname))]
    // Where the address holds the product's name, pages of other kinds of goods need not be opened.
    .filter((path) => !source.namesInPath || kindOf(decodeURI(path).split("/").filter(Boolean).at(-1).replace(/\.htm$/, "").replace(/-/g, " ")));
  if (!paths.length && context.wanted) return;
  if (!paths.length) throw new PageError("the sitemap lists no products");
  let other = 0;
  for (const path of paths.slice(0, context.limit)) {
    context.discovered += 1;
    try {
      const item = toItem(await site.page(path), path, hosts[0], source);
      if (item === undefined) { other += 1; continue; }
      yield item && shopRecord(item, { brands: context.brands, fetchedAt: new Date().toISOString(), adds: source.adds });
    } catch (error) {
      if (error.name === "RefusedError") throw error;
      context.failed.push({ itemId: decodeURI(path).slice(0, 80), reason: error.message });
    }
  }
  // Most pages without product data: the shop changed its pages, and that needs a person.
  if (other > Math.max(5, paths.length / 2)) context.failed.push({ itemId: "page all", reason: `${other} pages hold no product data` });
}

export function* savedRecords(pages, { retailer, brands, failed }) {
  for (const page of pages) {
    let item;
    try { item = toItem(page.html, page.path, retailer.hosts[0], retailer.source); } catch (error) { failed.push({ itemId: decodeURI(page.path).slice(0, 80), reason: error.message }); continue; }
    yield item && shopRecord(item, { brands, fetchedAt: page.fetchedAt, adds: retailer.source.adds });
  }
}
