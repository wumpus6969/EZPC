// Decides which catalogue products the public site shows. Plain rules on stored facts: no network, no language model.
// It runs again whenever the pages or the server read the data, so a product returns by itself when its facts change,
// and a price update cannot bring back a product that a rule or a person left out. The catalogue files keep everything.
// The rules are explained in docs/CATALOG-QUALITY.md. data/quality-decisions.json holds what a person decided.
import { convert } from "../../js/pricing.js";
import { flatten } from "../../js/store-core.js";
import { otherThing } from "./shop-item.mjs";

// Parts of a computer: always worth showing, also with one shop.
export const CORE = new Set(["cpu", "gpu", "motherboard", "memory", "storage", "psu", "case", "cooler"]);

// Equipment for companies, server rooms and shop windows.
const BUSINESS = {
  networking: /^(?:Teltonika|Aruba|RUCKUS|Fortinet|Grandstream)\b|\b(?:DSR|DWL|DWC)-\d|\b[xG]+-?PON\b/i,
  monitor: /\bCDE\d{2}|\bLH\d{4}U?HS|\bTF\d{4}MC|\b24\/7\b/i,
  storage: /ThinkSystem|\bST\d+SS\b|\bST\d+ACE\b|\bSA53P\b|SSDPED/i,
  psu: /\bIPC\b|redundant|\b[12]U\b|FSP700-50R/i,
  case: /\bRackmount\b|\b[1-4]U\b/i,
};
// Too old for a new purchase. Newer parts of earlier platforms (AM4, LGA1200, DDR4) are not here: people upgrade with them.
const OLD = {
  cpu: /\bi[3579]-[2-9]\d{3}[A-Z]{0,2}\b|\bPentium\b|\bCeleron\b|\bA(?:4|6|8|10|12)-\d{4}/i,
  gpu: /\b(?:GT ?\d{3,4}|GTX ?\d{3,4}|FirePro|NVS|Quadro)\b/i,
  phone: /^Nokia \d{3}\b/i, // Phones without apps.
};
// A last-generation card is left out only when it costs about as much as the current card of its class.
const NEWER_CARD = { "RTX 3050": "RTX 5060", "RTX 3060": "RTX 5060", "RTX 3070": "RTX 5070", "RTX 3080": "RTX 5080", "RTX 3090": "RTX 5080", "RTX 4060": "RTX 5060", "RTX 4070": "RTX 5070", "RTX 4080": "RTX 5080", "RX 7600": "RX 9060 XT", "RX 7800": "RX 9070" };
const card = (name) => name.match(/\b(RTX|RX) ?(\d{4})( ?XT)?\b/i)?.slice(1).filter(Boolean).map((part) => part.trim().toUpperCase()).join(" ").replace(/^(RTX \d+) XT$/, "$1") ?? null;

// "Core i7-13700K" → { line: "intel 7", number: 13700, k, f, x3d }
export function chip(name) {
  const core = name.match(/\bi([3579])[- ](\d{4,5})([A-Z]{0,3})\b/i) ?? name.match(/\bUltra ([579]) (?:Processor )?(\d{3})([A-Z]{0,2})\b/i);
  const ryzen = name.match(/\bRyzen ([3579]) (?:PRO )?(\d{4})(X3D2?|[A-Z]{0,2})\b/i);
  const found = core ?? ryzen;
  if (!found) return null;
  const letters = found[3].toUpperCase();
  return { line: `${core ? (/Ultra/i.test(name) ? "ultra" : "core") : "ryzen"} ${found[1]}`, number: Number(found[2]), fast: /K|X/.test(letters), special: letters === "KS", blind: core ? letters.includes("F") : /F/.test(letters), x3d: letters.startsWith("X3D"), graphics: ryzen ? /G$/.test(letters) : false };
}

const live = (record) => !record.missingSince && record.availability !== "out-of-stock";

// Returns a map: id → { state: "show" | "hide" | "review", group: "A" | "B" | "C", reasons, shops }.
export function judge({ files, prices, rules, decisions = {}, popular = [], seller = (id) => id }) {
  const offers = Map.groupBy(Object.values(prices.offers), (record) => record.productId);
  const wanted = new Set(popular);
  const rows = Object.values(files).flatMap(flatten).map((product) => {
    const own = (offers.get(product.id) ?? []).filter(live);
    const amounts = own.map((record) => convert(record.price, record.currency, "ILS", rules.exchangeRates) ?? Infinity);
    return { product, own, shops: new Set(own.map((record) => seller(record.retailerId))).size, price: Math.min(...amounts), socket: product.specs.socket?.value, chip: product.category === "cpu" ? chip(product.name) : null };
  });
  const sold = rows.filter((row) => Number.isFinite(row.price));
  const chips = sold.filter((row) => row.chip && row.socket);
  const cards = Map.groupBy(sold.filter((row) => row.product.category === "gpu"), (row) => card(row.product.name));
  const cheapest = (name) => Math.min(...(cards.get(name) ?? []).map((row) => row.price));

  // The same line and socket, at least as new and as capable, for less money.
  const better = (row) => Number.isFinite(row.price) && row.chip && !row.chip.special && row.socket && chips.find((other) => other !== row && other.socket === row.socket && other.chip.line === row.chip.line && other.price < row.price * 0.95
    && other.chip.number >= row.chip.number && (other.chip.fast || !row.chip.fast) && (!other.chip.blind || row.chip.blind) && (other.chip.x3d || !row.chip.x3d) && other.chip.graphics === row.chip.graphics);

  const result = new Map();
  for (const row of rows) {
    const { product, own, shops, price } = row;
    const { category, name } = product;
    const reasons = [];
    const alone = shops < 2;
    if (category === "accessories") reasons.push("accessory");
    else if (otherThing(category, name)) reasons.push("not-the-product");
    if (own.length && own.every((record) => record.condition === "used")) reasons.push("used-only");
    if (BUSINESS[category]?.test(name)) reasons.push("business");
    // Two shops that keep it in stock show that people still buy it.
    if (own.length && alone && OLD[category]?.test(name)) reasons.push("old");
    if (alone && better(row)) reasons.push("better-for-less");
    if (alone && category === "gpu" && NEWER_CARD[card(name)] && Number.isFinite(price) && price >= cheapest(NEWER_CARD[card(name)]) * 0.9) reasons.push("better-for-less");
    // Without a part number, a barcode or a number in the name nobody can tell which model it is.
    const unclear = own.length && alone && !product.mpn && !product.gtin && !["phone", "tablet", "keyboards", "headphones"].includes(category) && !/\d/.test(name.replace(/\b\d+ ?(?:GB|TB|W|Hz|mm|")(?![A-Za-z])/gi, "").replace(/#\d+$/, ""));
    let state = reasons.length ? "hide" : unclear ? "review" : "show";
    if (state === "review") reasons.push("unclear-model");
    const decision = decisions[product.id];
    if (decision) { state = decision.state; if (state !== "show") reasons.unshift("by-hand"); }
    result.set(product.id, { state, group: state === "hide" ? "C" : !own.length ? null : !alone || CORE.has(category) || category === "phone" || wanted.has(product.id) ? "A" : "B", reasons, shops });
  }
  return result;
}

// Offers that cost under 70% of what at least three other shops ask, each of them. Often another version or a mistake on
// the shop's page, so the price is not shown as the lowest one. It returns when the prices agree again.
export function doubtful(prices, rates, seller = (id) => id) {
  const held = new Map();
  for (const list of Map.groupBy(Object.values(prices.offers).filter(live), (record) => record.productId).values()) for (const record of list) {
    const ils = (item) => convert(item.price, item.currency, "ILS", rates) ?? Infinity;
    const others = list.filter((item) => seller(item.retailerId) !== seller(record.retailerId));
    const cheapest = Math.min(...others.map(ils));
    if (new Set(others.map((item) => seller(item.retailerId))).size >= 3 && ils(record) < cheapest * 0.7) held.set(record.offerId, { product: record.productId, price: ils(record), cheapest });
  }
  return held;
}

// The catalogue files with only the products that may be shown.
export const shown = (files, verdicts) => Object.fromEntries(Object.entries(files).map(([category, file]) => [category, { ...file, products: file.products.map((model) => ({ ...model, variants: model.variants.filter((variant) => (verdicts.get(variant.id)?.state ?? "show") === "show") })).filter((model) => model.variants.length) }]));

// data/quality.json: the counts and every product that is left out, with the reason. Only stored facts, so a rebuild gives the same file.
export function report(files, verdicts, held = new Map()) {
  const products = Object.values(files).flatMap(flatten);
  const count = (list) => Object.fromEntries([...list].sort(([a], [b]) => String(a).localeCompare(String(b))));
  const rows = products.map((product) => ({ product, ...verdicts.get(product.id) }));
  const offered = rows.filter((row) => row.state === "show" && row.shops);
  return {
    schemaVersion: 1,
    total: products.length, shown: rows.filter((row) => row.state === "show").length, onSale: offered.length,
    severalShops: offered.filter((row) => row.shops > 1).length,
    groups: count(Map.groupBy(rows.filter((row) => row.group), (row) => row.group).entries().map(([name, list]) => [name, list.length])),
    reasons: count(Map.groupBy(rows.flatMap((row) => row.reasons), (reason) => reason).entries().map(([name, list]) => [name, list.length])),
    heldOffers: Object.fromEntries(held),
    left: rows.filter((row) => row.state !== "show").map(({ product, state, reasons }) => ({ id: product.id, category: product.category, name: product.name, state, reasons })),
  };
}
