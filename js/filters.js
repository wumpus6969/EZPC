// Filters are built from values that really exist in the data and live in the page address,
// so Back, refresh and sharing keep them. Pure functions.
import { isVerified, specValue } from "./store-core.js";

export const PAGE_SIZE = 24;
const LISTS = ["brand", "store"];
// SSD or hard disk: NVMe and M.2 drives are always SSDs and a 3.5" drive is a hard disk. Any other drive counts only when its name says so.
export function driveKind(product) {
  const placement = specValue(product, "placement");
  if (/\bSSD\b/i.test(product.name) || placement === "M.2" || specValue(product, "interface") === "NVMe") return "SSD";
  return placement === '3.5"' || /\bHDD\b|\b\d{4,5} ?RPM\b|\b3\.5"/i.test(product.name) ? "HDD" : undefined;
}
const READ = {
  modelName: (product) => product.modelName,
  driveKind,
  // Some shops write GOLD. It is one grade, so it is one choice.
  efficiency: (product) => specValue(product, "efficiency")?.toLowerCase().replace(/^./, (letter) => letter.toUpperCase()),
};
const valueOf = (product, key) => (READ[key] ?? specValue)(product, key);
const asList = (value) => (Array.isArray(value) ? value : value === undefined || value === null ? [] : [value]).filter((item) => typeof item !== "object").map(String);

const amount = (text) => { const number = Math.round(Number(text)); return number > 0 && number < 1_000_000 ? number : null; };

export function readState(params, definition) {
  const list = (key) => [...new Set(params.getAll(key).filter((value) => value.length <= 80))];
  const state = { q: (params.get("q") ?? "").slice(0, 80), sort: params.get("sort") ?? "", page: Math.max(1, Number.parseInt(params.get("page"), 10) || 1), verified: params.get("verified") === "1", stock: params.get("stock") === "1", seen: params.get("seen") === "1", min: amount(params.get("min")), max: amount(params.get("max")), values: {}, limits: {} };
  for (const key of LISTS) state.values[key] = list(key);
  for (const filter of definition.filters) {
    if (filter.type === "enum") state.values[filter.key] = list(filter.key);
    else {
      const number = Number(params.get(filter.key));
      state.limits[filter.key] = number > 0 ? number : null;
    }
  }
  return state;
}

export function writeState(state) {
  const params = new URLSearchParams();
  if (state.q) params.set("q", state.q);
  for (const [key, values] of Object.entries(state.values)) for (const value of values) params.append(key, value);
  for (const [key, limit] of Object.entries(state.limits)) if (limit) params.set(key, limit);
  if (state.verified) params.set("verified", "1");
  if (state.stock) params.set("stock", "1");
  if (state.seen) params.set("seen", "1");
  if (state.min) params.set("min", state.min);
  if (state.max) params.set("max", state.max);
  if (state.sort) params.set("sort", state.sort);
  if (state.page > 1) params.set("page", state.page);
  return params;
}

const matches = {
  brand: (product, values) => values.includes(product.manufacturer),
  store: (product, values) => product.offers.some((offer) => values.includes(offer.retailerId)),
};

export function apply(products, state, definition, { except = null, searchFn = null, priceOf = () => null } = {}) {
  const base = state.q && searchFn ? searchFn(products, state.q) : products;
  return base.filter((product) => {
    if (state.verified && !definition.key.some((key) => isVerified(product.specs[key]))) return false;
    if (state.stock && !inStock(product)) return false;
    if (state.min || state.max) {
      const price = priceOf(product);
      if (price === null || price < (state.min ?? 0) || price > (state.max ?? Infinity)) return false;
    }
    for (const [key, values] of Object.entries(state.values)) {
      if (!values.length || key === except) continue;
      if (matches[key] ? !matches[key](product, values) : !asList(valueOf(product, key)).some((value) => values.includes(value))) return false;
    }
    for (const filter of definition.filters) {
      const limit = state.limits[filter.key];
      if (!limit || filter.key === except) continue;
      const value = valueOf(product, filter.key);
      if (!Number.isFinite(value) || (filter.type === "min" ? value < limit : value > limit)) return false;
    }
    return true;
  });
}

// The store said that it is in stock. "Unknown" does not count.
export const inStock = (product) => product.offers.some(({ price }) => price.state === "fresh" && price.availability === "in-stock");
const natural = new Intl.Collator("en", { numeric: true }).compare;

// Options with the number of products each would leave, given the other filters. The options come from "known",
// which can be wider than the products, so that a chosen option does not vanish when the list gets shorter.
export function facets(products, state, definition, searchFn, priceOf, known = products) {
  const count = (key, values) => {
    const counts = new Map(values.map((value) => [value, 0]));
    const pool = apply(products, state, definition, { except: key, searchFn, priceOf });
    for (const product of pool) {
      const own = key === "brand" ? [product.manufacturer] : key === "store" ? [...new Set(product.offers.map((offer) => offer.retailerId))] : asList(valueOf(product, key));
      for (const value of own) if (counts.has(value)) counts.set(value, counts.get(value) + 1);
    }
    return values.map((value) => ({ value, count: counts.get(value) }));
  };
  const distinct = (read) => [...new Set(known.flatMap(read))].sort(natural);
  const groups = [];
  const brands = distinct((product) => [product.manufacturer]);
  if (brands.length > 1) groups.push({ key: "brand", type: "enum", options: count("brand", brands) });
  for (const filter of definition.filters) {
    const values = distinct((product) => asList(valueOf(product, filter.key)));
    if (values.length < 2) continue;
    groups.push(filter.type === "enum" ? { ...filter, options: count(filter.key, values) } : { ...filter, steps: values.map(Number).filter(Number.isFinite).sort((a, b) => a - b) });
  }
  const stores = distinct((product) => product.offers.map((offer) => offer.retailerId));
  if (stores.length) groups.push({ key: "store", type: "enum", options: count("store", stores) });
  return groups;
}

export function sortProducts(products, sort, definition, priceOf) {
  const list = [...products];
  if (sort === "name") return list.sort((a, b) => natural(a.name, b.name));
  if (sort === "spec" && definition.sort) return list.sort((a, b) => (specValue(b, definition.sort) ?? -1) - (specValue(a, definition.sort) ?? -1) || natural(a.name, b.name));
  if (sort === "price-asc" || sort === "price-desc") {
    const direction = sort === "price-asc" ? 1 : -1;
    // Products without a valid price are always last, never treated as zero.
    return list.sort((a, b) => {
      const [x, y] = [priceOf(a), priceOf(b)];
      if (x === null || y === null) return (x === null) - (y === null) || natural(a.name, b.name);
      return (x - y) * direction;
    });
  }
  return list;
}
