// Builds the small files the site reads: data/shop/<category>.json and data/home.json.
// The result depends only on data/, never on the clock, so a rebuild without new data changes nothing.
import { packOffer } from "../../js/shop-format.js";
import { convert, SEEN_DAYS, sellerOf } from "../../js/pricing.js";
import { flatten, groupKey } from "../../js/store-core.js";
import { pictureOf } from "./pictures.mjs";

const HOUR = 3_600_000;
const DAY = 24 * HOUR;
const HISTORY_POINTS = 12;

export function shopFiles({ files, retailers, prices, history, rules }) {
  const shops = new Map(retailers.map((retailer) => [retailer.id, retailer]));
  const records = Object.values(prices.offers);
  const newest = Math.max(0, ...records.map((record) => Date.parse(record.fetchedAt)));
  const live = records.filter((record) => !record.missingSince && record.availability !== "out-of-stock" && newest - Date.parse(record.fetchedAt) < SEEN_DAYS * DAY);
  const byProduct = Map.groupBy(live, (record) => record.productId);
  // The home page promises current prices, so its counts leave out what had already expired at the newest reading.
  const current = live.filter((record) => newest - Date.parse(record.fetchedAt) <= (rules.freshnessHours ?? 24) * HOUR);
  const priced = new Set(current.map((record) => record.productId));
  const shop = {};
  const home = { newest: newest ? new Date(newest).toISOString() : null, categories: {}, picks: [], across: [] };
  const ils = (record) => convert(record.price, record.currency, "ILS", rules.exchangeRates) ?? Infinity;

  for (const [category, file] of Object.entries(files)) {
    const products = file.products.map((model) => ({ ...model, variants: model.variants.filter((variant) => byProduct.has(variant.id)) })).filter((model) => model.variants.length);
    const pictures = new Map(flatten({ category, products }).map((product) => [product.id, pictureOf(product)]));
    for (const model of products) model.variants = model.variants.map((variant) => (pictures.get(variant.id) === null ? variant : { ...variant, picture: pictures.get(variant.id) }));
    const offers = products.flatMap((model) => model.variants.flatMap((variant) => byProduct.get(variant.id))).map((record) => {
      const points = history.offers[record.offerId] ?? [];
      return { ...packOffer(record, shops.get(record.retailerId)), ...(points.length > 1 ? { h: points.slice(-HISTORY_POINTS) } : {}) };
    });
    shop[category] = { schemaVersion: 2, category, products, offers };
    if (!products.length) continue;

    const flat = flatten({ category, products });
    const counted = flat.filter((product) => priced.has(product.id));
    home.categories[category] = { products: new Set(counted.map(groupKey)).size, versions: counted.length, offers: current.filter((record) => counted.some((product) => product.id === record.productId)).length };
    // The product to show from each category: most shops, then most known facts, then most versions. Not a ranking by price or by who pays.
    const storesOf = (product) => new Set(byProduct.get(product.id).map((record) => sellerOf(shops.get(record.retailerId)))).size;
    const versions = Map.groupBy(flat, groupKey);
    const order = [...flat].sort((a, b) => storesOf(b) - storesOf(a) || Object.keys(b.specs).length - Object.keys(a.specs).length || versions.get(groupKey(b)).length - versions.get(groupKey(a)).length || a.id.localeCompare(b.id));
    const embed = (product) => {
      const model = products.find((item) => item.id === product.modelId);
      const keep = { ...model, variants: model.variants.filter((variant) => variant.id === product.id) };
      return { category, product: keep, offers: offers.filter((offer) => offer.p === product.id) };
    };
    home.picks.push(embed(order[0]));
    for (const product of flat) if (storesOf(product) > 1) home.across.push({ gap: Math.max(...byProduct.get(product.id).map(ils)) - Math.min(...byProduct.get(product.id).map(ils)), ...embed(product) });
  }
  home.across = home.across.sort((a, b) => b.offers.length - a.offers.length || b.gap - a.gap || a.product.id.localeCompare(b.product.id)).filter((row, index, rows) => rows.slice(0, index).filter((other) => other.category === row.category).length < 1).slice(0, 6).map(({ gap, ...row }) => row);
  // Which shops have offers now, by name order: the page lists them all, and nobody pays for a place.
  home.shops = [...new Set(current.map((record) => record.retailerId))].sort();
  return { shop, home };
}

const lines = (items) => items.map((item) => `  ${JSON.stringify(item)}`).join(",\n");
export const shopText = (file) => `{"schemaVersion":2,"category":${JSON.stringify(file.category)},"products":[\n${lines(file.products)}\n],"offers":[\n${lines(file.offers)}\n]}\n`;
