// Loads only the files a page needs, once.
import { CATEGORIES } from "./categories.js";
import { unpackOffer } from "./shop-format.js";
import { attachOffers, flatten } from "./store-core.js";

const cache = new Map();
function load(path) {
  if (!cache.has(path)) {
    cache.set(path, fetch(`/data/${path}.json`, { cache: "no-cache" }).then((response) => {
      if (!response.ok) throw new Error(`${path}: ${response.status}`);
      return response.json();
    }).catch((error) => { throw Object.assign(error, { connection: true }); }));
  }
  return cache.get(path);
}
const optional = (path, fallback) => load(path).catch(() => fallback);

const loadCommon = async () => {
  const [{ retailers }, rules] = await Promise.all([load("retailers"), optional("cost-rules", { freshnessHours: 24 })]);
  return { retailers, rules };
};
const pricesOf = (packed, retailers) => ({ offers: Object.fromEntries(packed.map((offer) => unpackOffer(offer, retailers)).map((record) => [record.offerId, record])) });

// Products on sale. With all: true, also models that no shop offers right now, for a part the visitor already owns.
export async function loadCategories(categories, { all = false } = {}) {
  const [common, shops, catalogs] = await Promise.all([loadCommon(), Promise.all(categories.map((category) => load(`shop/${category}`))), all ? Promise.all(categories.map((category) => load(`catalog/${category}`))) : null]);
  const prices = pricesOf(shops.flatMap((shop) => shop.offers), common.retailers);
  const products = attachOffers((catalogs ?? shops).flatMap(flatten), { ...common, prices });
  return { ...common, products, byId: new Map(products.map((product) => [product.id, product])) };
}

export async function loadHome() {
  const [common, home] = await Promise.all([loadCommon(), load("home")]);
  const read = (rows) => rows.map((row) => attachOffers(flatten({ category: row.category, products: [row.product] }), { ...common, prices: pricesOf(row.offers, common.retailers) })[0]);
  return { ...common, ...home, picks: read(home.picks), across: read(home.across), tour: read(home.tour ?? []) };
}

export const loadIndex = () => load("search-index");
export const loadShapes = () => optional("shapes", {});
export const loadModels = () => optional("models-3d", { models: {} });
// data/features.json says whether the assistant is part of the site, and where its server is when that is another address.
// The server then says whether it answers right now: the owner can stop it, and its money for the day can run out.
let features = null;
export const loadFeatures = () => (features ??= (async () => {
  const { assistant = false } = await optional("features", {});
  const api = typeof assistant === "string" && /^https:\/\/[a-z0-9.-]+$/.test(assistant) ? assistant : "";
  if (!assistant || !api) return { assistant: assistant === true, api };
  try {
    const state = await (await fetch(`${api}/healthz`, { signal: AbortSignal.timeout(4000) })).json();
    return { assistant: state.assistant === true && !state.spent, spent: state.spent === true, api };
  } catch {
    return { assistant: false, api };
  }
})());

// Finds which categories a list of ids belongs to and loads those only. The full catalogue is read only when it is needed.
export async function loadByIds(ids, category) {
  if (Object.hasOwn(CATEGORIES, category ?? "")) {
    const store = await loadCategories([category]);
    if (ids.every((id) => store.byId.has(id))) return { ...store, found: ids.map((id) => store.byId.get(id)) };
  }
  // A product that was listed twice keeps one address; links to the other one still work.
  const { items, moved = {} } = await loadIndex();
  const now = ids.map((id) => moved[id] ?? id);
  const wanted = new Set(now);
  const rows = items.filter((item) => wanted.has(item[0]));
  const store = await loadCategories([...new Set(rows.map((item) => item[1]))], { all: rows.some((item) => !item[5]) });
  return { ...store, found: now.map((id) => store.byId.get(id)).filter(Boolean) };
}
