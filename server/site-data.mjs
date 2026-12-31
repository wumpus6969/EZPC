// The catalogue as visitors see it, read from the public files of the site. A server that runs only the assistant uses
// it, so that it never knows another price than the page does. A failed read keeps the last data, and prices in it
// still expire after 24 hours.
import { CATEGORIES } from "../js/categories.js";
import { unpackOffer } from "../js/shop-format.js";
import { attachOffers, flatten } from "../js/store-core.js";

export function createSiteData({ site, fetchFn = fetch, log = console.log, now = Date.now }) {
  const kept = new Map(); // Address: { tag, value }
  async function read(name, optional = false) {
    const old = kept.get(name);
    try {
      const response = await fetchFn(`${site}/data/${name}.json`, { headers: old?.tag ? { "if-none-match": old.tag } : {}, signal: AbortSignal.timeout(20_000) });
      if (response.status === 304 && old) return old.value;
      if (response.status === 404 && optional) return null;
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const value = await response.json();
      kept.set(name, { tag: response.headers.get("etag"), value });
      return value;
    } catch (error) {
      log(`site data: ${name} was not read (${error.message})`);
      if (old || optional) return old?.value ?? null;
      throw error;
    }
  }
  return async function load() {
    const names = Object.keys(CATEGORIES);
    const [{ retailers }, rules, shops, catalogs] = await Promise.all([read("retailers"), read("cost-rules"), Promise.all(names.map((name) => read(`shop/${name}`, true))), Promise.all(names.map((name) => read(`catalog/${name}`, true)))]);
    const offers = shops.flatMap((shop) => shop?.offers ?? []).map((offer) => unpackOffer(offer, retailers));
    // The shop file comes first: it holds what is on sale. The catalogue adds models that no shop offers now.
    const products = new Map([...shops, ...catalogs].filter(Boolean).flatMap(flatten).reverse().map((product) => [product.id, product]));
    return { retailers, rules, products: attachOffers([...products.values()].reverse(), { retailers, rules, prices: { offers: Object.fromEntries(offers.map((offer) => [offer.offerId, offer])) }, now: now() }) };
  };
}
