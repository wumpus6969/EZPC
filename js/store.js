// Loads only the files a page needs, once.
import { attachOffers, flatten } from "./store-core.js";

const cache = new Map();
function load(path) {
  if (!cache.has(path)) {
    cache.set(path, fetch(`/data/${path}.json`, { cache: "no-cache" }).then((response) => {
      if (!response.ok) throw new Error(`${path}: ${response.status}`);
      return response.json();
    }));
  }
  return cache.get(path);
}

// Prices are optional: without them the catalogue still works and shows no amounts.
const optional = (path, fallback) => load(path).catch(() => fallback);

export async function loadCommerce() {
  const [{ retailers }, prices, rules] = await Promise.all([load("retailers"), optional("prices", { offers: {} }), optional("cost-rules", { freshnessHours: 24 })]);
  return { retailers, prices, rules };
}

export async function loadCategories(categories) {
  const [commerce, ...files] = await Promise.all([loadCommerce(), ...categories.map((category) => load(`catalog/${category}`))]);
  const products = attachOffers(files.flatMap(flatten), commerce);
  return { ...commerce, products, byId: new Map(products.map((product) => [product.id, product])) };
}

export const loadIndex = () => load("search-index");
export const loadFeatures = () => optional("features", {});
export const loadHistory = () => optional("price-history", { offers: {} });
export const loadStatus = () => optional("status", null);

// Finds which categories a list of ids belongs to, then loads those only.
export async function loadByIds(ids) {
  const { items } = await loadIndex();
  const wanted = new Set(ids);
  const categories = [...new Set(items.filter((item) => wanted.has(item[0])).map((item) => item[1]))];
  const store = await loadCategories(categories);
  return { ...store, found: ids.map((id) => store.byId.get(id)).filter(Boolean) };
}
