// Builds the small files the site reads: data/shop/<category>.json and data/home.json.
// The result depends only on data/, never on the clock, so a rebuild without new data changes nothing.
import { packOffer } from "../../js/shop-format.js";
import { convert, SEEN_DAYS, sellerOf } from "../../js/pricing.js";
import { BUILD_SLOTS } from "../../js/categories.js";
import { checkBuild } from "../../js/compat.js";
import { recommendBuild } from "../../js/recommend.js";
import { flatten, groupKey } from "../../js/store-core.js";
import { pictureOf } from "./pictures.mjs";

const HOUR = 3_600_000;
const DAY = 24 * HOUR;
const HISTORY_POINTS = 12;

// The computer that the home page takes apart: parts that look good apart, as long as shops sell them now and they fit together.
const SHOWN = { cpu: /Ryzen 7 9800X3D/, gpu: /AORUS Radeon RX 9070 XT/, motherboard: /B850 GAMING X/, memory: /Corsair.*32GB.*RGB.*Black/i, storage: /^(?=.*990 PRO)(?=.*1TB)/, psu: /RM1000e/, case: /C5 CURVE.*Black/i, cooler: /Skeleton 360.*Black/i };
function showcase(all, lowest) {
  const products = all.filter((product) => lowest.has(product.id));
  const wanted = Object.fromEntries(BUILD_SLOTS.map((slot) => [slot, products.filter((product) => product.category === slot && SHOWN[slot].test(product.name)).sort((a, b) => lowest.get(a.id) - lowest.get(b.id))[0]]));
  const fits = (parts) => BUILD_SLOTS.every((slot) => parts[slot]) && checkBuild(parts).status !== "incompatible";
  if (fits(wanted)) return wanted;
  const answer = recommendBuild({ use: "gaming", resolution: "1440p" }, { products, priceOf: (product) => lowest.get(product.id) ?? null });
  return answer.ok && fits(answer.parts) ? answer.parts : null;
}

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
  const home = { newest: newest ? new Date(newest).toISOString() : null, categories: {}, low: {}, tour: [], picks: [], across: [] };
  const lowest = new Map(); // The lowest current price of each product in a shop in Israel.
  const embeds = new Map();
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
    for (const product of counted) {
      const here = current.filter((record) => record.productId === product.id && shops.get(record.retailerId)?.region === "IL" && !["used", "refurbished"].includes(record.condition)).map(ils).filter(Number.isFinite);
      if (here.length) lowest.set(product.id, Math.min(...here));
    }
    const prices = counted.map((product) => lowest.get(product.id)).filter(Boolean);
    if (prices.length) home.low[category] = Math.min(...prices);
    // The product to show from each category: most shops, then most known facts, then most versions. Not a ranking by price or by who pays.
    const storesOf = (product) => new Set(byProduct.get(product.id).map((record) => sellerOf(shops.get(record.retailerId)))).size;
    const versions = Map.groupBy(flat, groupKey);
    const order = [...flat].sort((a, b) => storesOf(b) - storesOf(a) || Object.keys(b.specs).length - Object.keys(a.specs).length || versions.get(groupKey(b)).length - versions.get(groupKey(a)).length || a.id.localeCompare(b.id));
    const embed = (product) => {
      const model = products.find((item) => item.id === product.modelId);
      const keep = { ...model, variants: model.variants.filter((variant) => variant.id === product.id) };
      return { category, product: keep, offers: offers.filter((offer) => offer.p === product.id) };
    };
    embeds.set(category, { flat, embed });
    home.picks.push(embed(order[0]));
    // The same model in several shops here, new, and read in the last day. A gap above half of the price is more likely a mistake in a listing than a saving.
    for (const product of counted) {
      const rows = current.filter((record) => record.productId === product.id && shops.get(record.retailerId)?.region === "IL" && !["used", "refurbished"].includes(record.condition));
      const amounts = [...Map.groupBy(rows, (record) => sellerOf(shops.get(record.retailerId))).values()].map((list) => Math.min(...list.map(ils)));
      const low = Math.min(...amounts), high = Math.max(...amounts);
      if (amounts.length >= 3 && low >= 200 && high > low && high / low < 1.5) home.across.push({ shops: amounts.length, share: (high - low) / high, ...embed(product) });
    }
  }
  // One from each category, with the widest gaps first. Four shops or more tell more than three.
  home.across = home.across.sort((a, b) => (b.shops >= 4) - (a.shops >= 4) || b.share - a.share || a.product.id.localeCompare(b.product.id)).filter((row, index, rows) => rows.findIndex((other) => other.category === row.category) === index).slice(0, 8).map(({ shops: count, share, ...row }) => row).sort((a, b) => a.product.id.localeCompare(b.product.id));
  if (BUILD_SLOTS.every((slot) => embeds.has(slot))) {
    const parts = showcase(BUILD_SLOTS.flatMap((slot) => embeds.get(slot).flat), lowest);
    if (parts) home.tour = BUILD_SLOTS.map((slot) => embeds.get(slot).embed(parts[slot]));
  }
  // Which shops have offers now, by name order: the page lists them all, and nobody pays for a place.
  home.shops = [...new Set(current.map((record) => record.retailerId))].sort();
  return { shop, home };
}

const lines = (items) => items.map((item) => `  ${JSON.stringify(item)}`).join(",\n");
export const shopText = (file) => `{"schemaVersion":2,"category":${JSON.stringify(file.category)},"products":[\n${lines(file.products)}\n],"offers":[\n${lines(file.offers)}\n]}\n`;
