// npm run check:data. Structure, identity, links and prices of everything in data/.
import { isDeepStrictEqual } from "node:util";
import { CATEGORIES } from "../js/categories.js";
import { formatSpec } from "../js/format.js";
import { flatten, isVerified } from "../js/store-core.js";
import { safeHttpsUrl } from "../js/urls.js";
import { readCatalog, readJson } from "./lib/catalog.mjs";
import { problem } from "./lib/offers.mjs";
import { wrongSize } from "./lib/product-text.mjs";

const [files, { retailers }, { retailers: access }, prices, history, status, rules] = await Promise.all([readCatalog(), readJson("retailers"), readJson("retailer-access"), readJson("prices"), readJson("price-history"), readJson("status"), readJson("cost-rules")]);
const errors = [];
const fail = (where, what) => errors.push(`${where}: ${what}`);
const day = (text) => /^\d{4}-\d{2}-\d{2}$/.test(text) && Date.parse(text) <= Date.now() + 86_400_000;
const shops = new Map(retailers.map((retailer) => [retailer.id, retailer]));
const ids = new Map();
const barcodes = new Map();
const numbers = new Map();
const offerIds = new Set();
let verified = 0;
let total = 0;

for (const retailer of retailers) {
  if (retailer.access) fail(retailer.id, "its access notes belong in retailer-access.json, which the site does not publish");
  const { status: allowed, evidence, checkedOn } = access[retailer.id] ?? {};
  if (retailer.enabled && (!["approved", "open"].includes(allowed) || !evidence || !retailer.adapter)) fail(retailer.id, "enabled without recorded access and an adapter");
  if (retailer.cacheOnly && Object.values(prices.offers).some((offer) => offer.retailerId === retailer.id)) fail(retailer.id, "its prices may not be stored in the repository");
  if (!retailer.hosts.length || !day(checkedOn)) fail(retailer.id, "hosts or check date");
}
for (const [category, file] of Object.entries(files)) {
  if (file.category !== category) fail(category, "file has another category");
  for (const model of file.products) {
    for (const [key, source] of Object.entries(model.sources)) if (!safeHttpsUrl(source.url) || !day(source.checkedOn)) fail(model.id, `source ${key}`);
    if (!model.name || !model.manufacturer || !model.variants.length) fail(model.id, "name, maker or variants");
    for (const variant of model.variants) {
      if (category === "motherboard" && wrongSize(model.name, { ...model.specs, ...variant.specs }.formFactor?.[0])) fail(variant.id, "the size contradicts the model name");
      for (const [, key] of Object.values({ ...model.specs, ...variant.specs })) if (key && !model.sources[key]) fail(variant.id, `unknown source ${key}`);
      for (const offer of variant.offers) {
        if (offerIds.has(offer.id)) fail(offer.id, "offer appears twice");
        offerIds.add(offer.id);
        if (!safeHttpsUrl(offer.url, shops.get(offer.retailerId)?.hosts ?? [])) fail(offer.id, "address is not on the retailer's site");
      }
    }
  }
  for (const product of flatten(file)) {
    if (!/^[a-z0-9-]{1,120}$/.test(product.id)) fail(product.id, "id");
    if (ids.has(product.id)) fail(product.id, "id appears twice");
    ids.set(product.id, product);
    if (product.gtin && barcodes.has(product.gtin)) fail(product.id, `same barcode as ${barcodes.get(product.gtin)}`);
    if (product.gtin) barcodes.set(product.gtin, product.id);
    const code = product.mpn && `${product.manufacturer} ${product.mpn}`.toLowerCase();
    if (code && numbers.has(code)) fail(product.id, `same part number as ${numbers.get(code)}`);
    if (code) numbers.set(code, product.id);
    for (const [name, spec] of Object.entries(product.specs)) {
      total += 1;
      if (isVerified(spec)) verified += 1;
      try {
        if (!formatSpec(name, spec.value)) fail(product.id, `${name} is empty`);
      } catch (error) {
        fail(product.id, `${name}: ${error.message}`);
      }
    }
  }
}
for (const [id, record] of Object.entries(prices.offers)) {
  const retailer = shops.get(record.retailerId);
  const product = ids.get(record.productId);
  if (record.offerId !== id || id !== `${record.retailerId}-${record.itemId}`) fail(id, "key");
  if (!product || !retailer) { fail(id, "unknown product or retailer"); continue; }
  if (/fixture|example|demo/i.test(JSON.stringify(record))) fail(id, "test data in a published file");
  const reason = problem({ ...record, name: product.name, category: product.category, label: record.variant }, retailer, { rates: rules.exchangeRates });
  if (reason) fail(id, reason);
  const last = history.offers[id]?.at(-1);
  if (!last || !isDeepStrictEqual([last.price, last.currency], [record.price, record.currency])) fail(id, "history does not end at the published price");
}
for (const [id, points] of Object.entries(history.offers)) if (points.some((point, index) => index && Date.parse(point.at) <= Date.parse(points[index - 1].at))) fail(id, "history is not in order");
for (const [id, scan] of Object.entries(status.retailers)) if (["ok", "partial"].includes(scan.result) && (!scan.published || scan.error)) fail(id, "status says success without published offers");
if (!Object.keys(CATEGORIES).every((name) => files[name])) fail("catalog", "a category file is missing");

console.log(`${ids.size} products, ${Object.keys(prices.offers).length} prices, ${verified} of ${total} specifications verified against a maker.`);
if (errors.length) {
  console.error(errors.join("\n"));
  process.exitCode = 1;
}
