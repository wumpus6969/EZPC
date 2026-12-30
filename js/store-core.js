// Turns catalogue files into flat, ready-to-use variants. Pure: used in the browser and in Node.
import { priceState } from "./pricing.js";
import { safeHttpsUrl } from "./urls.js";

export const PLACEHOLDER_LABEL = "לפי תצורה";

function resolveSpecs(raw, sources) {
  return Object.fromEntries(Object.entries(raw ?? {}).map(([name, [value, key]]) => {
    const source = key ? sources[key] : null;
    return [name, { value, source: source?.url ?? null, verifiedOn: source?.checkedOn ?? null, by: source ? source.kind ?? "maker" : null }];
  }));
}

// file: the content of data/catalog/<category>.json
export function flatten(file) {
  return file.products.flatMap((model) => model.variants.map((variant) => {
    const label = variant.label && variant.label !== PLACEHOLDER_LABEL ? variant.label : null;
    return {
      id: variant.id,
      modelId: model.id,
      category: file.category,
      manufacturer: model.manufacturer,
      modelName: model.name,
      label,
      name: label ? `${model.name} ${label}` : model.name,
      mpn: variant.mpn ?? null,
      gtin: variant.gtin ?? null,
      mpnSource: safeHttpsUrl(variant.mpnSource),
      url: model.url ?? null,
      lifecycle: model.lifecycle.status,
      multiConfig: model.multiConfig === true,
      specs: { ...resolveSpecs(model.specs, model.sources), ...resolveSpecs(variant.specs, model.sources) },
      offers: variant.offers,
    };
  }));
}

export function attachOffers(products, { retailers, prices, rules, now = Date.now() }) {
  const byRetailer = new Map(retailers.map((retailer) => [retailer.id, retailer]));
  const priced = Map.groupBy(Object.values(prices.offers ?? {}), (record) => record.productId);
  return products.map((product) => ({
    ...product,
    offers: [...product.offers.filter((offer) => !(priced.get(product.id) ?? []).some((record) => record.offerId === offer.id)), ...(priced.get(product.id) ?? []).map((record) => ({ id: record.offerId, retailerId: record.retailerId, itemId: record.itemId, url: record.url, variant: record.variant }))].map((offer) => {
      const retailer = byRetailer.get(offer.retailerId);
      const url = retailer && safeHttpsUrl(offer.url, retailer.hosts);
      if (!url) return null;
      const record = prices.offers?.[offer.id];
      const own = record?.productId === product.id ? record : null;
      return { ...offer, url, retailer, record: own, price: priceState(own, { freshnessHours: rules.freshnessHours, now }) };
    }).filter(Boolean),
  }));
}

export const specValue = (product, name) => product?.specs?.[name]?.value;
export const isVerified = (spec) => Boolean(spec?.verifiedOn && spec.source && spec.by !== "store");
export function verifiedShare(product) {
  const specs = Object.values(product.specs);
  return { verified: specs.filter(isVerified).length, total: specs.length };
}
