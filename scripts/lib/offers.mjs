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
  if (!record.name || record.name.length > 160 || /[<>\u0000-\u001f]/.test(record.name + (record.label ?? "") + (record.warranty?.text ?? record.warranty ?? ""))) return "name";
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

export const key = (text) => String(text ?? "").toLowerCase().replace(/[^a-z0-9]/g, "");
export const slug = (text) => text.toLowerCase().replace(/&/g, " ").replace(/\+/g, " plus ").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 90);
const cpuModel = (text) => key(String(text).match(/(?:Ryzen|Core|Athlon|Pentium|Celeron)[^,(]*?\d{3,5}[A-Z0-9]*(?: Plus)?/i)?.[0] ?? text);
const isDevice = (category) => category === "phone" || category === "tablet";
// Two names are the same model when the same words remain after the maker and words that every product of the
// kind has. The order of the words does not matter.
const NOISE = new Set("ssd nvme m.2 m2 pcie sata iii gen gen3 gen4 gen5 3.0 4.0 5.0 2280 internal inch 2.5 edition monitor series cpu cooler case mid-tower tower atx micro-atx 80 plus 80+ fully modular geforce radeon nvidia amd intel wi-fi motherboard".split(" "));
const CODED = new Set(["monitor", "networking"]);
// A laptop comes in an Intel and an AMD version, so there the word matters.
const COMPUTER = new Set(["laptop", "desktop"]);
const words = (category, brand, name) => name.toLowerCase().replace(/wi-fi/g, "wifi").replace(/(\d+)g\b/g, "$1gb").split(/[\s,()"]+/).filter((word) => word && word !== "-" && !(NOISE.has(word) && !(COMPUTER.has(category) && /^\W*(?:amd|intel)\W*$/.test(word))) && !brand.toLowerCase().split(" ").includes(word)).map(key).filter(Boolean).sort();
export const modelKey = (category, brand, name) => `${category}|${key(brand)}|${category === "cpu" ? cpuModel(name) : words(category, brand, name).join(" ") || key(name)}`;
const codes = (name) => name.split(/[\s,()"]+/).filter((word) => word.length >= 6 && /\d/.test(word) && /[A-Z]/.test(word) && !/^\d+(?:Hz|GB|TB|mm|ms)$|^DDR|^Wi-?Fi|^[A-Z]{2}\d{4,5}$/i.test(word)).map(key);
const partNumber = (brand, mpn) => key(/corsair/i.test(brand) ? String(mpn).replace(/-(?:NA|EU|UK|WW|AM)$/i, "") : mpn);
const title = (word) => word.replace(/^./, (letter) => letter.toUpperCase());

// Finds the catalogue product of a shop record, or adds one. Kept as an index because a scan has thousands of records.
export function createMatcher(files, offers = []) {
  const index = { item: new Map(), gtin: new Map(), mpn: new Map(), model: new Map(), code: new Map(), variant: new Map(), ids: new Set() };
  const put = (map, name, value) => { if (name) (map.get(name) ?? map.set(name, []).get(name)).push(value); };
  const addModel = (category, model) => {
    put(index.model, modelKey(category, model.manufacturer, model.name), model);
    if (CODED.has(category)) for (const code of codes(model.name)) put(index.code, `${category}|${key(model.manufacturer)}|${code}`, model);
  };
  const addVariant = (category, model, variant) => {
    const entry = { category, model, variant };
    index.ids.add(variant.id);
    index.variant.set(variant.id, entry);
    put(index.gtin, variant.gtin && `${category}|${variant.gtin}`, entry);
    put(index.mpn, variant.mpn && `${category}|${key(model.manufacturer)}|${partNumber(model.manufacturer, variant.mpn)}`, entry);
    for (const offer of variant.offers) put(index.item, offer.itemId && `${offer.retailerId}|${offer.itemId}`, entry);
    return entry;
  };
  for (const [category, file] of Object.entries(files)) for (const model of file.products) {
    index.ids.add(model.id);
    addModel(category, model);
    for (const variant of model.variants) addVariant(category, model, variant);
  }
  const sold = new Set(offers.map((offer) => `${offer.retailerId}|${offer.productId}`));
  const specOf = (entry, name) => (entry.variant.specs?.[name] ?? entry.model.specs?.[name])?.[0];

  const sameModel = ({ category, brand, name }) => {
    const exact = index.model.get(modelKey(category, brand, name));
    if (exact) return exact[0];
    const coded = CODED.has(category) ? [...new Set(codes(name).flatMap((code) => index.code.get(`${category}|${key(brand)}|${code}`) ?? []))] : [];
    return coded.length === 1 ? coded[0] : null;
  };

  // The same shop item, then barcode, then maker and part number. Then the exact model, where the model decides what
  // is sold: a processor, a phone or tablet with the same memory, or a model whose catalogue entry has no part number
  // yet. A similar name is never a match.
  // One shop does not sell the same thing under two item numbers, so a second item is another version.
  const separate = (entry, record, retailerId) => (!(entry.variant.mpn || entry.variant.gtin) || !(record.mpn || record.gtin)) && !sold.has(`${retailerId}|${entry.variant.id}`) && !(specOf(entry, "color") && record.specs.color && specOf(entry, "color") !== record.specs.color);
  function find(record, retailerId) {
    const { category } = record;
    const own = (list) => (list ?? []).filter((entry) => entry.category === category);
    const model = sameModel(record);
    const whole = (model?.variants ?? []).map((variant) => ({ category, model, variant }));
    const steps = [
      ["item", own(index.item.get(`${retailerId}|${record.itemId}`))],
      ["gtin", record.gtin ? own(index.gtin.get(`${category}|${record.gtin}`)) : []],
      ["mpn", record.mpn ? own(index.mpn.get(`${category}|${key(record.brand)}|${partNumber(record.brand, record.mpn)}`)) : []],
      ["model and memory", isDevice(category) && record.specs.storageGb ? whole.filter((entry) => specOf(entry, "storageGb") === record.specs.storageGb && (!record.specs.ramGb || !specOf(entry, "ramGb") || specOf(entry, "ramGb") === record.specs.ramGb)) : []],
      ["model", category === "cpu" ? whole.slice(0, 1) : !isDevice(category) && whole.length === 1 && separate(whole[0], record, retailerId) ? whole : []],
    ];
    for (const [by, found] of steps) {
      const unique = [...new Map(found.map((entry) => [entry.variant.id, entry])).values()];
      if (unique.length > 1) return { by, ambiguous: unique.map((entry) => entry.variant.id) };
      if (unique.length === 1) {
        const conflict = ["storageGb", "ramGb", "capacityGb", "vramGb"].find((name) => record.specs[name] && specOf(unique[0], name) && specOf(unique[0], name) !== record.specs[name]);
        return conflict ? { by, conflict } : { by, entry: unique[0], id: unique[0].variant.id };
      }
    }
    return null;
  }

  // Facts of a new product are marked as stated by the shop, never by the maker. Facts the model already has stay.
  function facts(model, record, retailerId) {
    const name = `${retailerId}-${record.itemId}`;
    const added = Object.entries(record.specs).filter(([spec]) => !model.specs?.[spec]);
    if (added.length) model.sources[name] = { url: record.url, checkedOn: record.fetchedAt.slice(0, 10), kind: "store" };
    return Object.fromEntries(added.map(([spec, value]) => [spec, [value, name]]));
  }
  function add(record, retailerId) {
    const { category, brand, name, specs } = record;
    let model = sameModel(record);
    const unique = (text) => { const base = slug(text) || slug(`${brand} ${record.itemId}`); return index.ids.has(base) ? `${base}-${slug(record.itemId)}` : base; };
    if (!model) {
      model = { id: unique(name), manufacturer: brand, name, lifecycle: { status: "on-sale", source: record.url }, sources: {}, specs: {}, variants: [] };
      files[category].products.push(model);
      addModel(category, model);
      index.ids.add(model.id);
    }
    const size = specs.storageGb && (specs.storageGb >= 1000 && specs.storageGb % 1000 === 0 ? `${specs.storageGb / 1000}TB` : `${specs.storageGb}GB`);
    const used = new Set(model.variants.map((variant) => variant.label));
    let label = isDevice(category) ? [specs.ramGb && specs.storageGb && category === "phone" && !/apple/i.test(brand) ? `${specs.ramGb}GB / ${size}` : size].filter(Boolean).join(" ") : ["laptop", "desktop"].includes(category) ? record.mpn : (specs.color && title(specs.color));
    if (category === "cpu" && !used.size) label = undefined;
    else if (!label || used.has(label)) label = record.mpn && !used.has(record.mpn) && !name.includes(record.mpn) ? [label, record.mpn].filter(Boolean).join(" ") : used.has(label ?? undefined) || used.has(null) ? `${label ?? ""} #${record.itemId}`.trim() : label;
    const variant = { id: unique(label ? `${name} ${label}` : name), ...(label ? { label } : {}), ...(record.gtin && !isDevice(category) ? { gtin: record.gtin } : {}), ...(record.mpn && !isDevice(category) ? { mpn: record.mpn, mpnSource: record.url } : {}), specs: facts(model, record, retailerId), offers: [] };
    if (variant.id === model.id && model.variants.length) variant.id = `${variant.id}-${slug(record.itemId)}`;
    model.variants.push(variant);
    addVariant(category, model, variant);
    sold.add(`${retailerId}|${variant.id}`);
    return { model, variant };
  }
  // A product page read later may hold facts the listing did not.
  function enrich({ model, variant }, record, retailerId) {
    const missing = Object.fromEntries(Object.entries(facts({ ...model, sources: {}, specs: { ...model.specs, ...variant.specs } }, record, retailerId)));
    if (!Object.keys(missing).length) return 0;
    model.sources ??= {};
    model.sources[`${retailerId}-${record.itemId}`] = { url: record.url, checkedOn: record.fetchedAt.slice(0, 10), kind: "store" };
    variant.specs = { ...variant.specs, ...missing };
    return Object.keys(missing).length;
  }
  // A catalogue model that had no part number takes it from its first confirmed shop item.
  function claim({ by, entry }, record, retailerId) {
    sold.add(`${retailerId}|${entry.variant.id}`);
    if (by !== "model" || entry.category === "cpu" || entry.variant.mpn || entry.variant.gtin) return;
    if (record.mpn) Object.assign(entry.variant, { mpn: record.mpn, mpnSource: record.url });
    else if (record.gtin) entry.variant.gtin = record.gtin;
    if (record.mpn) put(index.mpn, `${entry.category}|${key(entry.model.manufacturer)}|${partNumber(entry.model.manufacturer, record.mpn)}`, entry);
    else if (record.gtin) put(index.gtin, `${entry.category}|${record.gtin}`, entry);
  }
  const byId = (id) => index.variant.get(id) ?? null;
  return { find, add, enrich, claim, byId };
}

const warranty = (value) => (typeof value === "string" ? { months: null, text: value } : value ?? null);
export const toPrice = (record, retailerId, productId) => ({
  offerId: `${retailerId}-${record.itemId}`, productId, retailerId, itemId: record.itemId, url: record.url,
  price: record.price, currency: record.currency, vatIncluded: record.vatIncluded, availability: record.availability, condition: record.condition,
  shipping: record.shipping, warranty: warranty(record.warranty), importer: record.importer, variant: record.label,
  fetchedAt: record.fetchedAt, source: { retailerId, method: record.method },
});

// A category page shows price and stock only. What an earlier product page said about the same item is kept.
export function carryOver(next, previous) {
  if (!previous || next.source.method !== "category-page") return next;
  return { ...next, condition: next.condition === "unknown" ? previous.condition : next.condition, warranty: next.warranty ?? previous.warranty, importer: next.importer ?? previous.importer, variant: next.variant ?? previous.variant, shipping: next.shipping ?? (previous.shipping?.amount > 0 ? previous.shipping : null) };
}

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
