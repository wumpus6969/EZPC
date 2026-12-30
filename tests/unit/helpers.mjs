import { readJson, readStore } from "../../scripts/lib/catalog.mjs";
import { attachOffers } from "../../js/store-core.js";
import { bestOffer } from "../../js/pricing.js";
// The catalogue as it was at the last scan, so the tests give the same answer on any day.
const { offers } = await readJson("prices");
export const DATA_TIME = Math.max(...Object.values(offers).map((offer) => Date.parse(offer.fetchedAt)));
export const store = await readStore({ now: DATA_TIME });
const prices = new Map(store.products.map((product) => [product, bestOffer(product, store.rules)?.price ?? null]));
export const priceOf = (product) => prices.get(product) ?? null;
export const byId = new Map(store.products.map((product) => [product.id, product]));
export const NOW = Date.parse("2027-01-15T12:00:00Z");
export const hoursAgo = (hours) => new Date(NOW - hours * 3_600_000).toISOString();
export const RATES = { base: "ILS", perUnit: { USD: 3.5, EUR: 4 }, source: "test", asOf: "2027-01-14T00:00:00Z" };
export const RULES = { freshnessHours: 24, exchangeRates: RATES, importVat: {}, importDuties: {} };
export const SHOPS = [
  { id: "one", name: "One", region: "IL", hosts: ["one.test"], currencies: ["ILS"] },
  { id: "two", name: "Two", region: "IL", hosts: ["two.test"], currencies: ["ILS"] },
  { id: "far", name: "Far", region: "US", hosts: ["far.test"], currencies: ["USD"] },
];
export const priceRecord = (extra = {}) => ({ offerId: "one-1", productId: "p", retailerId: "one", itemId: "1", url: "https://one.test/1", price: 1000, currency: "ILS", vatIncluded: true, availability: "in-stock", condition: "new", shipping: { amount: 0, currency: "ILS" }, warranty: null, importer: null, variant: null, fetchedAt: hoursAgo(1), source: { retailerId: "one", method: "test" }, ...extra });
export const withOffers = (records) => attachOffers([{ id: "p", category: "cpu", name: "P", manufacturer: "M", specs: {}, offers: [] }], { retailers: SHOPS, prices: { offers: Object.fromEntries(records.map((record) => [record.offerId, record])) }, rules: RULES, now: NOW })[0];
