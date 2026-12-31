// Shops that run WooCommerce and publish its documented, public Store API (GET /wp-json/wc/store/v1/products).
// https://github.com/woocommerce/woocommerce/tree/trunk/docs/apis/store-api — read only, no key, no login.
// The settings of each shop are in data/retailers.json under "source".
import { openRetailer, PageError } from "../lib/polite-fetch.mjs";
import { importerOf, plain } from "../lib/product-text.mjs";
import { shopRecord, USED } from "../lib/shop-item.mjs";
import { warrantyMonths } from "./onepc.mjs";

const decode = (text) => String(text ?? "").replace(/&#x([0-9a-f]+);/gi, (_, code) => String.fromCodePoint(Number.parseInt(code, 16))).replace(/&#(\d+);/g, (_, code) => String.fromCodePoint(Number(code))).replace(/&quot;/g, '"').replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&nbsp;/g, " ").replace(/&amp;/g, "&");
const text = (value) => plain(decode(decode(value)));

export function toItem(product, { priceWithoutVat = false, vat = 0.18, skuIsMaker = false, shipping, freeFrom } = {}) {
  const { price, currency_code: currency, currency_minor_unit: digits, price_range: range } = product.prices ?? {};
  // Versions at different prices: the feed does not say which version costs what.
  if (range && range.min_amount !== range.max_amount) return null;
  const listed = Number(price) / 10 ** digits;
  if (currency !== "ILS" || !(listed > 0) || !product.is_purchasable) return null;
  const amount = priceWithoutVat ? Math.round(listed * (1 + vat)) : listed;
  // Some shops mark refurbished and surplus items by the department only.
  if ((product.categories ?? []).some((item) => USED.test(text(item.name)))) return null;
  const fact = (pattern) => { const found = (product.attributes ?? []).find((item) => pattern.test(text(item.name))); return found ? text(found.terms?.[0]?.name) : ""; };
  const term = fact(/אחריות/);
  const months = warrantyMonths(term.replace(/^(\d) ?שנ.*/, "$1 שנים"));
  return {
    itemId: String(product.id), url: product.permalink, name: text(product.name), brand: text(product.brands?.[0]?.name) || fact(/^יצרן$/),
    mpn: fact(/מק"?ט יצרן|דגם יצרן/) || (skuIsMaker ? text(product.sku) : ""), price: amount,
    // "On backorder" can be ordered, but it is not in the shop.
    available: Boolean(product.is_in_stock) && !product.is_on_backorder,
    warranty: months ? { months, text: "" } : null,
    importer: importerOf(term) ?? importerOf(text(String(product.short_description ?? "").replace(/<[^>]+>/g, " ")).match(/אחריות: ?(.{0,60})/)?.[1]),
    shipping: shipping === undefined ? null : { amount: freeFrom && amount >= freeFrom ? 0 : shipping, currency: "ILS" }, method: "store-api",
  };
}

const read = (body) => { let list; try { list = JSON.parse(body); } catch { throw new PageError("the answer is not a product list"); } if (!Array.isArray(list)) throw new PageError("the answer is not a product list"); return list; };

export const identify = (html) => html.match(/<body[^>]*\bpostid-(\d+)/)?.[1] ?? null;

export async function* records(context) {
  const { source, hosts } = context.retailer;
  const site = await openRetailer(hosts[0], { delayMs: 2000, ...context.fetchOptions });
  const size = source.perPage ?? 100;
  for (let page = 1; page <= 200; page += 1) {
    let list;
    try { list = read(await site.page(`/wp-json/wc/store/v1/products?page=${page}${size === 10 ? "" : `&per_page=${size}`}`)); } catch (error) {
      if (error.name === "RefusedError" || page === 1) throw error;
      context.failed.push({ itemId: `page ${page}`, reason: error.message });
      if (context.failed.length > 3) return;
      continue;
    }
    const at = new Date().toISOString();
    context.discovered += list.length;
    for (const product of list) yield convert(product, source, context.brands, at);
    if (list.length < size) return;
  }
}
const convert = (product, source, brands, fetchedAt) => { const item = toItem(product, source); return item && shopRecord(item, { brands, fetchedAt, adds: source.adds }); };

export function* savedRecords(pages, { retailer, brands }) {
  for (const page of pages) for (const product of read(page.html)) yield convert(product, retailer.source, brands, page.fetchedAt);
}
