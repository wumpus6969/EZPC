// Rakuten Advertising Product Search (https://developers.rakutenadvertising.com/guides/product_search), the network of
// Newegg's affiliate programme. Written from the public guides, read on 30 December 2026. It has not run against the
// live service: that needs a publisher account that Newegg approved (RAKUTEN_CLIENT_ID, RAKUTEN_CLIENT_SECRET,
// RAKUTEN_ACCOUNT_ID) and the advertiser's number in data/retailers.json ("rakuten": { "advertiserId": "…" }).
import { validGtin } from "./bug.mjs";
import { parseXml } from "./feed.mjs";
import { call, pause, plain, same, secretsFrom, targets } from "../lib/affiliate.mjs";
import { safeHttpsUrl } from "../../js/urls.js";

const HOST = "api.linksynergy.com";
const WORN = [[/\b(?:refurbished|renewed|recertified)\b/i, "refurbished"], [/\b(?:open box|used|pre-?owned)\b/i, "used"]];

// The product's own address is inside the tracked link, as "murl".
export function productAddress(link, hosts) {
  const tracked = safeHttpsUrl(link, undefined);
  const inner = tracked && new URL(tracked).searchParams.get("murl");
  const address = safeHttpsUrl(inner ?? tracked, hosts);
  if (!address) return null;
  const url = new URL(address);
  url.hash = "";
  const item = url.searchParams.get("Item");
  url.search = item ? `?Item=${encodeURIComponent(item)}` : "";
  return url.href;
}

export function parse(xml) {
  const amount = (name) => { const [, currency, value] = xml.match(new RegExp(`<${name} currency="([A-Z]{3})">\\s*([\\d.]+)\\s*</${name}>`)) ?? []; return value ? { currency, value: Number(value) } : null; };
  const [fields = {}] = parseXml(xml);
  return { fields, price: amount("price"), sale: amount("saleprice") };
}
export const items = (xml) => (xml.match(/<item>[\s\S]*?<\/item>/g) ?? []).map(parse);

export function toRecord({ fields, price, sale }, target, retailer, fetchedAt) {
  const url = productAddress(fields.linkurl, retailer.hosts);
  const gtins = validGtin(String(fields.upccode ?? "")) ? [fields.upccode] : [];
  // The feed has no field for the maker's part number. It counts only as a whole word of the product's name.
  const mpn = target.mpn && String(fields.productname ?? "").split(/[\s,()]+/).some((word) => plain(word) === plain(target.mpn)) ? target.mpn : null;
  const amount = sale?.value > 0 ? sale : price;
  if (!url || !amount || !/^[\w-]{1,60}$/.test(fields.sku ?? "") || !same(target, { gtins, mpn })) return null;
  return {
    itemId: fields.sku, url, trackedUrl: fields.linkurl, category: target.category, brand: target.brand, name: String(fields.productname).replace(/[<>]/g, "").slice(0, 160), label: null,
    gtin: target.gtin, mpn: target.mpn, specs: {}, price: amount.value, currency: amount.currency, vatIncluded: false,
    // The feed does not state stock, seller, condition or delivery, so they are not claimed.
    availability: "unknown", condition: WORN.find(([word]) => word.test(fields.productname))?.[1] ?? "unknown", seller: null, usedFrom: null, shipsToIsrael: null, shipping: null,
    warranty: null, importer: null, fetchedAt, method: "official-api", matchOnly: true,
  };
}

export async function* records(context, { env = process.env, fetcher, wait = pause } = {}) {
  const [id, secret, account] = secretsFrom(env, ["RAKUTEN_CLIENT_ID", "RAKUTEN_CLIENT_SECRET", "RAKUTEN_ACCOUNT_ID"]);
  const advertiser = context.retailer.rakuten?.advertiserId;
  if (!/^\d+$/.test(advertiser ?? "")) throw new Error("rakuten.advertiserId is missing in data/retailers.json");
  const key = Buffer.from(`${id}:${secret}`).toString("base64");
  let token = null;
  let until = 0;
  for (const target of targets(context.files, context.products).slice(0, context.limit)) {
    if (Date.now() > until) {
      const answer = JSON.parse(await call(`https://${HOST}/token`, { host: HOST, secrets: [key, secret, id], fetcher, method: "POST", headers: { authorization: `Bearer ${key}`, "content-type": "application/x-www-form-urlencoded" }, body: new URLSearchParams({ scope: account }).toString() }));
      if (!answer.access_token) throw new Error(`${HOST}: no token in the answer`);
      token = answer.access_token;
      until = Date.now() + (Number(answer.expires_in) - 120) * 1000;
    }
    // The guide lists characters that a search may not contain, the hyphen among them.
    const words = (target.mpn ?? target.gtin).replace(/[&=?{}\\()[\]\-;~|$!><*%]+/g, " ").trim();
    const xml = await call(`https://${HOST}/productsearch/1.0?${new URLSearchParams({ keyword: words, mid: advertiser, max: "20" })}`, { host: HOST, contentTypes: ["application/xml", "text/xml"], secrets: [token], fetcher, headers: { authorization: `Bearer ${token}` } });
    const fetchedAt = new Date().toISOString();
    const found = items(xml).map((item) => toRecord(item, target, context.retailer, fetchedAt)).filter(Boolean);
    context.discovered += found.length;
    const best = found.sort((a, b) => (WORN.some(([, name]) => name === a.condition) ? 1 : 0) - (WORN.some(([, name]) => name === b.condition) ? 1 : 0) || a.price - b.price)[0];
    if (best) yield best;
    await wait(650); // 100 calls a minute is the limit.
  }
}
