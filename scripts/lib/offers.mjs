// Validation, matching and merging of retailer records. Pure functions, shared by every adapter.
import { safeHttpsUrl } from "../../js/urls.js";
import { PRICE_RANGE_ILS, CATEGORIES } from "../../js/categories.js";
import { convert } from "../../js/pricing.js";

export const MAX_CHANGE = 0.35;
const HOUR = 3_600_000;
const oneOf = (value, list) => list.includes(value);

// Returns a reason to reject, or null.
export function problem(record, retailer, { now = Date.now(), rates } = {}) {
  if (!record?.itemId || !/^[\w-]{1,60}$/.test(record.itemId)) return "item id";
  if (!record.name || record.name.length > 160 || /[<>\u0000-\u001f]/.test(record.name + (record.label ?? "") + (record.warranty ?? ""))) return "name";
  if (!CATEGORIES[record.category]) return "category";
  if (!safeHttpsUrl(record.url, retailer.hosts)) return "address is not on the retailer's site";
  if (!retailer.currencies.includes(record.currency)) return "currency";
  if (!Number.isFinite(record.price) || record.price <= 0) return "price";
  const fetched = Date.parse(record.fetchedAt);
  if (!Number.isFinite(fetched) || fetched > now + HOUR) return "time";
  if (!oneOf(record.availability, ["in-stock", "out-of-stock", "unknown"]) || !oneOf(record.condition, ["new", "refurbished", "used", "unknown"])) return "status";
  if (record.shipping && !(record.shipping.amount >= 0 && record.shipping.currency === record.currency)) return "shipping";
  const ils = convert(record.price, record.currency, "ILS", rates);
  const [low, high] = PRICE_RANGE_ILS[record.category];
  if (ils !== null && (ils < low || ils > high)) return `price outside the plausible range for ${record.category}`;
  return null;
}

const key = (text) => String(text ?? "").toLowerCase().replace(/[^a-z0-9]/g, "");

// The same retailer item, then barcode, then maker and part number. A similar name is never a match.
export function matchProduct(record, retailerId, products) {
  const variants = products.filter((product) => product.category === record.category);
  const steps = [
    ["item", variants.filter((variant) => variant.offers.some((offer) => offer.retailerId === retailerId && offer.itemId === record.itemId))],
    ["gtin", record.gtin ? variants.filter((variant) => variant.gtin === record.gtin) : []],
    ["mpn", record.mpn ? variants.filter((variant) => variant.mpn && key(variant.mpn) === key(record.mpn) && key(variant.manufacturer) === key(record.brand)) : []],
  ];
  for (const [by, found] of steps) {
    if (found.length > 1) return { by, ambiguous: found.map((variant) => variant.id) };
    if (found.length === 1) {
      const conflict = ["storageGb", "ramGb"].find((name) => record.specs[name] && found[0].specs[name] && found[0].specs[name].value !== record.specs[name]);
      return conflict ? { by, conflict } : { by, product: found[0] };
    }
  }
  return null;
}

export const slug = (text) => text.toLowerCase().replace(/&/g, " ").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 90);

// A product the catalogue does not have yet. Its facts are marked as stated by the store, not by the maker.
export function newModel(record, retailerId, takenIds) {
  const base = slug(record.name);
  const id = takenIds.has(base) ? `${base}-${record.itemId}` : base;
  const storage = record.specs.storageGb;
  const variantId = storage && !base.includes(`${storage}gb`) ? `${id}-${storage}gb` : id;
  return {
    id, manufacturer: record.brand, name: record.name,
    lifecycle: { status: "on-sale", source: record.url },
    sources: { [retailerId]: { url: record.url, checkedOn: record.fetchedAt.slice(0, 10), kind: "store" } },
    specs: Object.fromEntries(Object.entries(record.specs).map(([name, value]) => [name, [value, retailerId]])),
    variants: [{ id: variantId, ...(record.gtin ? { gtin: record.gtin } : {}), ...(record.mpn ? { mpn: record.mpn, mpnSource: record.url } : {}), offers: [] }],
  };
}

export const toPrice = (record, retailerId, productId) => ({
  offerId: `${retailerId}-${record.itemId}`, productId, retailerId, itemId: record.itemId, url: record.url,
  price: record.price, currency: record.currency, vatIncluded: record.vatIncluded, availability: record.availability, condition: record.condition,
  shipping: record.shipping, warranty: record.warranty, importer: record.importer, variant: record.label,
  fetchedAt: record.fetchedAt, source: { retailerId, method: record.method },
});

// A sudden change is held for a person to check; the last accepted price keeps its own time and goes stale.
export function mergePrice(previous, next) {
  if (previous && previous.currency === next.currency && Math.abs(next.price - previous.price) / previous.price > MAX_CHANGE) return { held: true, reason: `price moved from ${previous.price} to ${next.price}` };
  if (previous && Date.parse(previous.fetchedAt) > Date.parse(next.fetchedAt)) return { held: true, reason: "older than the published record" };
  return { held: false, record: next };
}

// Only real observations: one point per change, plus the first one.
export function appendHistory(history, record) {
  const points = (history.offers[record.offerId] ??= []);
  const last = points.at(-1);
  if (!last || last.price !== record.price || last.currency !== record.currency) points.push({ at: record.fetchedAt, price: record.price, currency: record.currency });
}
