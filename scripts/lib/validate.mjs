import { hasTrackingId, safeHttpsUrl } from "../../js/urls.js";

// Sanity bounds set by EZPC to catch parsing errors. They are not market data.
const USD_RANGE = {
  CPU: [30, 3000], GPU: [60, 6000], Motherboard: [40, 2500], Memory: [15, 3000], Storage: [10, 3000],
  PSU: [20, 1200], Case: [20, 1500], Laptop: [150, 9000], Monitor: [50, 6000],
};
const ILS_FACTOR = [2, 6]; // Deliberately wide so exchange-rate moves never reject a price.
const MAX_CHANGE = 0.35;
const MAX_AGE_HOURS = 24;
const AVAILABILITY = ["in-stock", "out-of-stock", "unknown"];
const RECORD_FIELDS = ["offerId", "productId", "retailerItemId", "price", "currency", "availability", "shipping", "vatIncluded", "source", "fetchedAt", "previous"];

export function validateCatalog(catalog, retailers) {
  const errors = [];
  const byRetailer = new Map(retailers.map((retailer) => [retailer.id, retailer]));
  const productIds = new Set();
  const offerIds = new Map();
  const names = new Set();
  const text = (value) => typeof value === "string" && value.trim() !== "" && !/[<>]/.test(value);
  for (const product of catalog.products) {
    const at = product.id ?? product.name ?? "?";
    if (!/^[a-z0-9-]+$/.test(product.id ?? "")) errors.push(`${at}: invalid id`);
    if (productIds.has(product.id)) errors.push(`${at}: duplicate id`);
    productIds.add(product.id);
    if (names.has(product.name)) errors.push(`${at}: duplicate name`);
    names.add(product.name);
    for (const field of ["name", "summary", "manufacturer"]) if (!text(product[field])) errors.push(`${at}: invalid ${field}`);
    if (product.description !== null && !text(product.description)) errors.push(`${at}: invalid description`);
    if (!USD_RANGE[product.category]) errors.push(`${at}: unknown category`);
    if (product.manufacturerUrl && !safeHttpsUrl(product.manufacturerUrl)) errors.push(`${at}: invalid manufacturer URL`);
    for (const [name, spec] of Object.entries(product.specs)) {
      if (spec.value === null || spec.value === undefined || spec.value === "") errors.push(`${at}: empty spec ${name}`);
      if (typeof spec.value === "number" && !(spec.value > 0)) errors.push(`${at}: spec ${name} must be positive`);
      if (!spec.source) errors.push(`${at}: spec ${name} has no source`);
      if (spec.verifiedOn && !safeHttpsUrl(spec.source)) errors.push(`${at}: spec ${name} is marked verified without a source URL`);
      if (!spec.verifiedOn && !catalog.sources[spec.source]) errors.push(`${at}: spec ${name} has an unknown source`);
    }
    for (const offer of product.offers) {
      const retailer = byRetailer.get(offer.retailerId);
      if (!retailer) errors.push(`${at}: unknown retailer ${offer.retailerId}`);
      else if (!safeHttpsUrl(offer.url, retailer.hosts)) errors.push(`${at}: URL does not belong to ${retailer.name}`);
      else if (hasTrackingId(offer.url)) errors.push(`${at}: link has a tracking or affiliate id`);
      if (offerIds.has(offer.id)) errors.push(`${at}: offer ${offer.id} is also used by ${offerIds.get(offer.id)}`);
      offerIds.set(offer.id, product.id);
      if (offer.id !== `${offer.retailerId}-${String(offer.retailerItemId).toLowerCase()}`) errors.push(`${at}: offer id does not match the retailer item`);
      for (const field of ["price", "was", "discount"]) if (field in offer) errors.push(`${at}: ${field} belongs in prices.json with a source and time`);
    }
  }
  return errors;
}

export function indexOffers(catalog) {
  return new Map(catalog.products.flatMap((product) => product.offers.map((offer) => [offer.id, { offer, product }])));
}

// Returns the reasons a price record may not be published (empty = valid).
export function checkPriceRecord(record, { offers, retailers, previous, now = Date.now() }) {
  if (!record || typeof record !== "object") return ["not an object"];
  const reasons = Object.keys(record).filter((key) => !RECORD_FIELDS.includes(key)).map((key) => `unexpected field ${key}`);
  const entry = offers.get(record.offerId);
  if (!entry) return [...reasons, "unknown offer"];
  const retailer = retailers.find((item) => item.id === entry.offer.retailerId);
  if (record.productId !== entry.product.id) reasons.push("offer belongs to another product");
  if (record.retailerItemId !== entry.offer.retailerItemId) reasons.push("retailer item does not match");
  if (!retailer?.currencies.includes(record.currency)) reasons.push("unexpected currency");
  if (!AVAILABILITY.includes(record.availability)) reasons.push("invalid availability");
  if (typeof record.source !== "string" || !record.source) reasons.push("missing source");
  if (typeof record.vatIncluded !== "boolean" && record.vatIncluded !== null) reasons.push("vatIncluded must be true, false or null");
  const shipping = record.shipping;
  if (shipping !== null && !(Number.isFinite(shipping?.amount) && shipping.amount >= 0 && shipping.currency === record.currency)) reasons.push("invalid shipping");
  const fetched = Date.parse(record.fetchedAt);
  if (!Number.isFinite(fetched) || fetched > now || now - fetched > MAX_AGE_HOURS * 3_600_000) reasons.push("invalid or old fetchedAt");
  if (typeof record.price !== "number" || !Number.isFinite(record.price) || record.price <= 0) {
    reasons.push("price must be a positive number");
  } else {
    const [low, high] = USD_RANGE[entry.product.category];
    const [min, max] = record.currency === "ILS" ? [low * ILS_FACTOR[0], high * ILS_FACTOR[1]] : [low, high];
    if (record.price < min || record.price > max) reasons.push(`price outside the ${entry.product.category} range`);
    if (previous && previous.currency === record.currency && Math.abs(record.price - previous.price) / previous.price > MAX_CHANGE) reasons.push("price changed by more than 35%");
  }
  if (record.previous) reasons.push("a previous price needs manual review");
  return reasons;
}

// Accepted records replace old ones. Anything questionable is quarantined and the last valid record stays.
export function mergePrices(current, incoming, context) {
  const next = structuredClone(current);
  const quarantine = [];
  const counts = new Map();
  for (const record of incoming) counts.set(record?.offerId, (counts.get(record?.offerId) ?? 0) + 1);
  let accepted = 0;
  for (const record of incoming) {
    const reasons = checkPriceRecord(record, { ...context, previous: current.offers[record?.offerId] });
    if (counts.get(record?.offerId) > 1) reasons.push("duplicate offer in one update");
    if (reasons.length) quarantine.push({ record, reasons });
    else {
      next.offers[record.offerId] = record;
      accepted += 1;
    }
  }
  if (accepted) next.updatedAt = new Date(context.now ?? Date.now()).toISOString();
  return { next, accepted, quarantine };
}
