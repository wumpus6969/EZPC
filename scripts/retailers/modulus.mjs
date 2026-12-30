// Shops on the Modulus store platform: category pages with a name, a price and a stock line for every product.
import { openRetailer, PageError } from "../lib/polite-fetch.mjs";
import { plain } from "../lib/product-text.mjs";
import { shopRecord } from "../lib/shop-item.mjs";

const unescape = (text) => text.replace(/&#(\d+);/g, (_, code) => String.fromCodePoint(Number(code))).replace(/&#x([0-9a-f]+);/gi, (_, code) => String.fromCodePoint(Number.parseInt(code, 16))).replace(/&quot;/g, '"').replace(/&amp;/g, "&");

export function cards(html, host) {
  return html.split('<div class="product-box">').slice(1).map((card) => {
    const [, path, itemId] = card.match(/href="(\/product\/(\d+)\/[^"]*)"/) ?? [];
    const name = card.match(/class="product-box-name">\s*<div>([\s\S]*?)<\/div>/)?.[1];
    // Two prices mean a sale: the one that is struck out is not what the buyer pays.
    const prices = [...(card.match(/class="product-box-price">([\s\S]*?)<\/div>/)?.[1] ?? "").replace(/<(del|s|strike)\b[\s\S]*?<\/\1>/g, "").matchAll(/₪\s?([\d,]+(?:\.\d+)?)/g)].map(([, value]) => Number(value.replace(/,/g, "")));
    if (!path || !name || prices.length !== 1) return null;
    const stock = plain(card.match(/stockMsg[^>]*>([^<]*)</)?.[1]);
    return { itemId, url: `https://${host}${path}`, name: plain(unescape(name)), price: prices[0], available: /^זמין|^במלאי/.test(stock) ? true : stock ? false : undefined, method: "category-page" };
  });
}

export const identify = (html) => html.match(/<link rel="canonical" href="[^"]*\/product\/(\d+)/)?.[1] ?? html.match(/basket-add="(\d+)"/)?.[1] ?? null;

// The product page adds the maker's part number and the warranty.
export function details(html) {
  const shown = plain(html.replace(/<(script|style|svg)[\s\S]*?<\/\1>/g, "").replace(/<[^>]+>/g, " "));
  const term = shown.match(/תקופת אחריות (\d+) ?(שנ|חודש)/);
  return { mpn: shown.match(/מק"?ט יצרן: ?([\w./#+ -]{3,40}?)(?= ?(?:לאתר|₪|[א-ת]))/)?.[1].trim() ?? "", warranty: term ? { months: Number(term[1]) * (term[2] === "שנ" ? 12 : 1), text: "" } : null };
}

// Every category page is read first: an item that is also in a refurbished or surplus department is left out.
export async function* records(context) {
  const { source, hosts } = context.retailer;
  const site = await openRetailer(hosts[0], { delayMs: 2000, ...context.fetchOptions });
  const read = async (path) => ({ list: cards(await site.page(encodeURI(path)), hosts[0]), at: new Date().toISOString() });
  const excluded = new Set();
  for (const path of source.exclude ?? []) for (const item of (await read(path)).list) if (item) excluded.add(item.itemId);
  const seen = new Set();
  const fresh = [];
  const options = { brands: context.brands, adds: source.adds };
  for (const path of source.listings) {
    try {
      const { list, at } = await read(path);
      context.discovered += list.length;
      for (const item of list) {
        if (!item) { context.failed.push({ itemId: `card ${path}`, reason: "unreadable card" }); continue; }
        if (seen.has(item.itemId) || excluded.has(item.itemId)) continue;
        seen.add(item.itemId);
        const record = shopRecord(item, { ...options, fetchedAt: at });
        if (context.known?.has(item.itemId) || !record) yield record; else if (!context.wanted) fresh.push(item);
      }
    } catch (error) {
      if (error.name === "RefusedError") throw error;
      context.failed.push({ itemId: `page ${path}`, reason: error.message });
    }
  }
  if (!context.discovered) throw new PageError("no products on the category pages");
  for (const item of fresh.slice(0, context.limit ?? context.details ?? 500)) {
    try {
      const page = details(await site.page(new URL(item.url).pathname));
      yield shopRecord({ ...item, ...page, method: "product-page" }, { ...options, fetchedAt: new Date().toISOString() });
    } catch (error) {
      if (error.name === "RefusedError") throw error;
      context.failed.push({ itemId: item.itemId, reason: error.message });
    }
  }
}

export function* savedRecords(pages, { retailer, brands, failed }) {
  const pathOf = (page) => page.path;
  const listOf = (page) => cards(page.html, retailer.hosts[0]);
  const items = new Map(pages.filter((page) => page.path.startsWith("/product/")).map((page) => [page.path.split("/")[2], page]));
  const excluded = new Set(pages.filter((page) => retailer.source.exclude?.includes(pathOf(page))).flatMap(listOf).filter(Boolean).map((item) => item.itemId));
  for (const page of pages.filter((entry) => retailer.source.listings.includes(pathOf(entry)))) for (const item of listOf(page)) {
    if (!item) { failed.push({ itemId: `card ${page.path}`, reason: "unreadable card" }); continue; }
    if (excluded.has(item.itemId)) continue;
    const own = items.get(item.itemId);
    yield shopRecord(own ? { ...item, ...details(own.html), method: "product-page" } : item, { brands, fetchedAt: own?.fetchedAt ?? page.fetchedAt, adds: retailer.source.adds });
  }
}
