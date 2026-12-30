// Best Buy Products API (https://developer.bestbuy.com/documentation/products-api).
// Needs BESTBUY_API_KEY in the job's secrets and the owner's acceptance of the API terms.
// Written from the public documentation. It has not run against the live service yet.
import { safeFetch } from "../lib/safe-fetch.mjs";
import { validGtin } from "./bug.mjs";

const HOST = "api.bestbuy.com";
const CATEGORY = { cpu: "abcat0507010", gpu: "abcat0507002", motherboard: "abcat0507008", memory: "abcat0506000", psu: "abcat0507009", case: "abcat0507006", monitor: "abcat0509000", laptop: "abcat0502000" };
const SHOW = "sku,name,manufacturer,modelNumber,upc,salePrice,url,onlineAvailability,condition,color";

export function toRecord(item, category, fetchedAt) {
  const gtin = validGtin(String(item.upc ?? "")) ? String(item.upc) : null;
  return {
    itemId: String(item.sku), url: String(item.url ?? "").replace(/^http:/, "https:").replace(/\?.*$/, ""), category, brand: item.manufacturer, name: item.name, label: null,
    gtin, mpn: item.modelNumber || null, specs: {}, price: item.salePrice, currency: "USD", vatIncluded: false,
    availability: item.onlineAvailability === true ? "in-stock" : item.onlineAvailability === false ? "out-of-stock" : "unknown",
    condition: { new: "new", refurbished: "refurbished", "pre-owned": "used" }[String(item.condition).toLowerCase()] ?? "unknown",
    warranty: null, importer: null, shipping: null, fetchedAt, method: "official-api",
  };
}

export async function* records(context) {
  const key = process.env.BESTBUY_API_KEY;
  if (!key) throw new Error("BESTBUY_API_KEY is not set");
  for (const [category, id] of Object.entries(CATEGORY)) {
    let cursor = "*";
    while (cursor) {
      const url = `https://${HOST}/v1/products(categoryPath.id=${id})?format=json&pageSize=100&show=${SHOW}&cursorMark=${encodeURIComponent(cursor)}&apiKey=${encodeURIComponent(key)}`;
      let page;
      try {
        page = JSON.parse(await safeFetch(url, { allowedHosts: [HOST], contentTypes: ["application/json"] }));
      } catch (error) {
        throw new Error(`Best Buy ${category}: ${String(error.message).replaceAll(key, "***")}`);
      }
      const fetchedAt = new Date().toISOString();
      context.discovered += page.products.length;
      for (const item of page.products) yield toRecord(item, category, fetchedAt);
      cursor = page.products.length && page.nextCursorMark !== cursor ? page.nextCursorMark : null;
      await new Promise((resolve) => setTimeout(resolve, 250));
    }
  }
}
