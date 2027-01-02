// A product file the retailer sends or publishes for EZPC: Google Merchant XML, CSV/TSV or JSON.
// The address comes from the secret named in the retailer's record, so a private feed link is never committed.
import { stripTags } from "../lib/html.mjs";
import { safeFetch } from "../lib/safe-fetch.mjs";
import { key, partNumber } from "../lib/offers.mjs";
import { brandName } from "../lib/product-text.mjs";
import { codesIn, shopRecord } from "../lib/shop-item.mjs";
import { validGtin } from "./bug.mjs";
import { CATEGORIES } from "../../js/categories.js";

const MAX_ITEM = 20_000; // A longer item is broken. The limit also keeps a file with unclosed tags from taking hours.
export function parseXml(text) {
  const rows = [];
  for (const { 0: tag, 1: name, index } of text.matchAll(/<(item|entry)>/g)) {
    const body = text.slice(index + tag.length, index + tag.length + MAX_ITEM);
    const end = body.indexOf(`</${name}>`);
    if (end >= 0) rows.push(Object.fromEntries([...body.slice(0, end).matchAll(/<(?:g:)?([\w-]+)>\s*(?:<!\[CDATA\[([\s\S]*?)\]\]>|([\s\S]*?))\s*<\/(?:g:)?\1>/g)].map(([, field, raw, value]) => [field, stripTags(raw ?? value ?? "")])));
  }
  return rows;
}

export function parseDelimited(text) {
  const separator = text.slice(0, text.indexOf("\n")).includes("\t") ? "\t" : ",";
  const rows = [[""]];
  let quoted = false;
  for (let index = 0; index < text.length; index += 1) {
    const letter = text[index];
    const row = rows.at(-1);
    if (quoted) {
      if (letter === '"' && text[index + 1] === '"') { row[row.length - 1] += '"'; index += 1; }
      else if (letter === '"') quoted = false;
      else row[row.length - 1] += letter;
    } else if (letter === '"' && row.at(-1) === "") quoted = true;
    else if (letter === separator) row.push("");
    else if (letter === "\n") rows.push([""]);
    else if (letter !== "\r") row[row.length - 1] += letter;
  }
  const [header, ...body] = rows;
  return body.filter((row) => row.length === header.length).map((row) => Object.fromEntries(header.map((name, index) => [name.replace(/^\ufeff/, "").trim(), row[index].trim()])));
}

// The file comes from outside, so each row becomes plain short text before anything reads it.
const MAX_ROWS = 200_000;
export const plainRow = (row) => (row && typeof row === "object" && !Array.isArray(row) ? Object.fromEntries(Object.entries(row).filter(([, value]) => ["string", "number", "boolean"].includes(typeof value)).map(([name, value]) => [name, String(value).slice(0, 2000)])) : {});
// The product's own address, without anything else that the shop's file put in it.
const pageOf = (address, id) => { const { origin, pathname } = new URL(address); return `${origin}${pathname}?id=${id}`; };

const AVAILABILITY = { "in stock": "in-stock", in_stock: "in-stock", "out of stock": "out-of-stock", out_of_stock: "out-of-stock" };

// categoryMap: { "the retailer's category text": "an EZPC category" }. Unmapped rows are skipped.
export function toRecord(row, { categoryMap, fetchedAt }) {
  const category = categoryMap[row.product_type] ?? categoryMap[row.google_product_category];
  if (!CATEGORIES[category]) return null;
  const [, amount, currency] = String(row.sale_price || row.price).match(/([\d.,]+)\s*([A-Z]{3})/) ?? [];
  const shipping = String(row.shipping_price ?? row.price_shipping ?? "").match(/([\d.]+)\s*([A-Z]{3})/);
  const gtin = String(row.gtin ?? "").replace(/\D/g, "");
  return {
    itemId: row.id, url: row.link, category, brand: row.brand, name: row.title, label: row.color || null, gtin: validGtin(gtin) ? gtin : null, mpn: row.mpn || null, specs: {},
    price: Number(amount?.replace(/,/g, "")), currency, vatIncluded: currency === "ILS", availability: AVAILABILITY[String(row.availability).toLowerCase()] ?? "unknown",
    condition: ["new", "refurbished", "used"].includes(row.condition) ? row.condition : "unknown", warranty: row.warranty || null, importer: null,
    shipping: shipping ? { amount: Number(shipping[1]), currency: shipping[2] } : null, fetchedAt, method: "retailer-feed",
  };
}

// A feed without categories (`"byPartNumber": true`): sku, name, mpn, brand, price_ils_incl_vat, in_stock, url, image_url.
// A maker's exact part number that the catalogue has decides the category. Without one the name decides, as in other shops.
export function partNumbers(files) {
  const index = new Map();
  for (const [category, file] of Object.entries(files)) for (const model of file.products) for (const { mpn } of model.variants) {
    if (!mpn) continue;
    const id = `${key(model.manufacturer)}|${partNumber(model.manufacturer, mpn)}`;
    index.set(id, index.has(id) && index.get(id).category !== category ? null : { category, brand: model.manufacturer, mpn });
  }
  return index;
}
export const makersIn = (index) => [...new Set([...index.values()].filter(Boolean).map((item) => item.brand))].map((brand) => [brand, new RegExp(`(?<![a-z0-9])${brand.replace(/[^a-z0-9 ]/gi, ".")}(?![a-z0-9])`, "i")]);
export function toItem(row, index, all = makersIn(index)) {
  const itemId = row.url?.match(/[?&]id=(\d+)/)?.[1];
  const price = Number(row.price_ils_incl_vat);
  if (!itemId || !(price > 0) || !row.name || !URL.canParse(row.url)) return null;
  const stated = brandName(row.brand ?? "");
  const makers = all.filter(([brand, pattern]) => key(brand) === key(stated) || pattern.test(row.name)).map(([brand]) => brand);
  // The shop's own number is often the maker's. It counts only when the catalogue has exactly that number.
  const known = [row.mpn, row.sku, ...codesIn(row.name)].filter(Boolean).flatMap((code) => makers.map((brand) => index.get(`${key(brand)}|${partNumber(brand, code)}`))).find(Boolean);
  return {
    itemId, url: pageOf(row.url, itemId), name: row.name, brand: known?.brand ?? stated, category: known?.category, mpn: known?.mpn ?? row.mpn, price,
    available: /^yes$/i.test(row.in_stock), method: "retailer-feed",
  };
}

// Some shops list a product as available and write on its page that they ask the importer before they confirm an order.
// That is not "in stock", so the site says that the stock is not known.
export const stockOf = ({ available }, { stockOnRequest = false }) => (available && stockOnRequest ? null : available);

// A parser's own message can quote the file, and the log is public.
function read(text) {
  try { return text.trimStart().startsWith("<") ? parseXml(text) : /^\s*[[{]/.test(text) ? [JSON.parse(text)].flat() : parseDelimited(text); } catch { throw new Error("the product file could not be read"); }
}

export async function* records(context) {
  const { feed } = context.retailer;
  const address = process.env[feed?.secret ?? ""];
  if (!address) throw new Error("the feed address is not set");
  const text = String(await safeFetch(address, { allowedHosts: feed.hosts, contentTypes: ["text/csv", "text/tab-separated-values", "text/plain", "application/xml", "text/xml", "application/json"], maxBytes: 60_000_000, timeoutMs: 60_000 }));
  const fetchedAt = new Date().toISOString();
  const rows = read(text).slice(0, MAX_ROWS).map(plainRow);
  context.discovered += rows.length;
  if (feed.byPartNumber) {
    const index = partNumbers(context.files);
    const makers = makersIn(index);
    for (const row of rows.slice(0, context.limit)) {
      const item = toItem(row, index, makers);
      // One request brings the whole file, so the short scans use all of it too.
      // What the shop confirmed in writing for its whole file: the delivery price and that everything is new.
      let record = null;
      try { record = item && shopRecord({ ...item, ...feed.stated, available: stockOf(item, feed) }, { brands: context.brands, fetchedAt }); } catch { /* One broken row does not stop the file. */ }
      yield record;
    }
    return;
  }
  for (const row of rows) yield toRecord(row, { categoryMap: feed.categoryMap, fetchedAt });
}
