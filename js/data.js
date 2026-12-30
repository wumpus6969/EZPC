import { priceState } from "./pricing.js";
import { safeHttpsUrl } from "./urls.js";

async function load(name) {
  const response = await fetch(`data/${name}.json`, { cache: "no-cache" });
  if (!response.ok) throw new Error(`${name}: ${response.status}`);
  return response.json();
}

export async function loadStore() {
  const [catalog, retailerFile] = await Promise.all([load("catalog"), load("retailers")]);
  // Prices are optional: the catalog still works, without amounts, if they fail.
  const [prices, rules] = await Promise.all([load("prices"), load("cost-rules")]).catch(() => [{ offers: {} }, { freshnessHours: 24 }]);
  const retailers = new Map(retailerFile.retailers.map((retailer) => [retailer.id, retailer]));
  const products = catalog.products.map((product) => ({
    ...product,
    offers: product.offers
      .map((offer) => {
        const retailer = retailers.get(offer.retailerId);
        const url = retailer && safeHttpsUrl(offer.url, retailer.hosts);
        const record = prices.offers?.[offer.id];
        const own = record?.productId === product.id ? record : null;
        return url ? { ...offer, url, retailer, record: own, price: priceState(own, { freshnessHours: rules.freshnessHours }) } : null;
      })
      .filter(Boolean),
  }));
  return { products, byId: new Map(products.map((product) => [product.id, product])), rules };
}
