// Amazon Creators API (https://affiliate-program.amazon.com/creatorsapi/docs/en-us/introduction).
// Written from the public documentation, read on 30 December 2026. It has not run against the live service: that needs
// an accepted Associates account and its keys (AMAZON_CLIENT_ID, AMAZON_CLIENT_SECRET, AMAZON_PARTNER_TAG).
//
// Rules of the Associates programme that shape this file:
// - prices may be kept for 24 hours only, so the shop is "cacheOnly" and is never written into the repository;
// - pictures may not be stored, so none are asked for;
// - next to other shops the lowest new price and, when it is given, the lowest used price are both shown.
import { call, pause, same, secretsFrom, targets } from "../lib/affiliate.mjs";

const TOKEN_HOST = "api.amazon.com";
const HOST = "creatorsapi.amazon";
const MARKET = "www.amazon.com";
const RESOURCES = ["itemInfo.title", "itemInfo.byLineInfo", "itemInfo.externalIds", "itemInfo.manufactureInfo", "offersV2.listings.availability", "offersV2.listings.condition", "offersV2.listings.dealDetails", "offersV2.listings.isBuyBoxWinner", "offersV2.listings.merchantInfo", "offersV2.listings.price", "offersV2.listings.type"];
const STOCK = { IN_STOCK: "in-stock", IN_STOCK_SCARCE: "in-stock", OUT_OF_STOCK: "out-of-stock", UNAVAILABLE: "out-of-stock", AVAILABLE_DATE: "out-of-stock", PREORDER: "out-of-stock" };
const CONDITION = { New: "new", Used: "used", Refurbished: "refurbished" };

const money = (listing) => (listing?.price?.money?.currency === "USD" && listing.price.money.amount > 0 ? listing.price.money.amount : null);
const cheapest = (listings, condition) => listings.filter((listing) => listing.condition?.value === condition && money(listing) !== null).sort((a, b) => money(a) - money(b))[0] ?? null;

export const identity = (item) => ({
  gtins: [...(item.itemInfo?.externalIds?.eans?.displayValues ?? []), ...(item.itemInfo?.externalIds?.upcs?.displayValues ?? [])],
  mpn: item.itemInfo?.manufactureInfo?.itemPartNumber?.displayValue ?? null,
});

// Null when the item is another product, or has no price in dollars.
export function toRecord(item, target, fetchedAt) {
  if (!/^[A-Z0-9]{10}$/.test(item?.asin ?? "") || !same(target, identity(item))) return null;
  const listings = item.offersV2?.listings ?? [];
  // A price for Prime members only is not a price for everyone.
  const open = listings.filter((listing) => !listing.dealDetails || listing.dealDetails.accessType === "ALL");
  const used = cheapest(open, "Used");
  const listing = cheapest(open, "New") ?? cheapest(open, "Refurbished") ?? used;
  if (!listing) return null;
  return {
    itemId: item.asin, url: `https://${MARKET}/dp/${item.asin}`, trackedUrl: item.detailPageURL ?? null, category: target.category, brand: target.brand,
    name: String(item.itemInfo?.title?.displayValue ?? "").replace(/[<>]/g, "").slice(0, 160), label: null, gtin: target.gtin, mpn: target.mpn, specs: {},
    price: money(listing), currency: "USD", vatIncluded: false, availability: STOCK[listing.availability?.type?.replaceAll(" ", "_")] ?? "unknown", condition: CONDITION[listing.condition.value] ?? "unknown",
    seller: listing.merchantInfo?.name ?? null, usedFrom: used && used !== listing ? { amount: money(used), currency: "USD" } : null,
    // The API gives a price for an address in the United States. It says nothing about delivery to Israel.
    shipsToIsrael: null, shipping: null, warranty: null, importer: null, fetchedAt, method: "official-api", matchOnly: true,
  };
}

export async function* records(context, { env = process.env, fetcher, wait = pause } = {}) {
  const [id, secret, tag] = secretsFrom(env, ["AMAZON_CLIENT_ID", "AMAZON_CLIENT_SECRET", "AMAZON_PARTNER_TAG"]);
  const secrets = [secret, id];
  let token = null;
  let until = 0;
  async function search(target) {
    if (Date.now() > until) {
      const answer = JSON.parse(await call(`https://${TOKEN_HOST}/auth/o2/token`, { host: TOKEN_HOST, secrets, fetcher, method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ grant_type: "client_credentials", client_id: id, client_secret: secret, scope: "creatorsapi::default" }) }));
      if (!answer.access_token) throw new Error(`${TOKEN_HOST}: no token in the answer`);
      token = answer.access_token;
      until = Date.now() + (Number(answer.expires_in) - 120) * 1000;
    }
    const body = { keywords: target.gtin ?? `${target.brand} ${target.mpn}`, itemCount: 10, marketplace: MARKET, partnerTag: tag, resources: RESOURCES };
    return JSON.parse(await call(`https://${HOST}/catalog/v1/searchItems`, { host: HOST, secrets: [...secrets, token], fetcher, method: "POST", headers: { "content-type": "application/json", authorization: `Bearer ${token}`, "x-marketplace": MARKET }, body: JSON.stringify(body) }));
  }
  for (const target of targets(context.files, context.products).slice(0, context.limit)) {
    const items = (await search(target)).searchResult?.items ?? [];
    const fetchedAt = new Date().toISOString();
    const found = items.map((item) => toRecord(item, target, fetchedAt)).filter(Boolean);
    context.discovered += found.length;
    // Two pages for one product are two offers. The cheapest new one is enough.
    const best = found.sort((a, b) => (a.condition === "new" ? 0 : 1) - (b.condition === "new" ? 0 : 1) || a.price - b.price)[0];
    if (best) yield best;
    await wait(1100);
  }
}
