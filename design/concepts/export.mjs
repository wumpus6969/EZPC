// Takes a small, real slice of the catalogue for the three design concepts. Run from the repository's root.
import { readFileSync, writeFileSync } from "node:fs";
import { attachOffers, flatten } from "../../js/store-core.js";
import { bestOffer, rankOffers, samePack } from "../../js/pricing.js";
import { recommendBuild } from "../../js/recommend.js";
const read = (name) => JSON.parse(readFileSync(`data/${name}.json`, "utf8"));
const retailers = read("retailers"); const shops = Array.isArray(retailers) ? retailers : retailers.retailers;
const rules = read("cost-rules"), prices = read("prices");
const SLOTS = ["cpu", "motherboard", "memory", "gpu", "storage", "psu", "case", "cooler"];
const of = (c) => attachOffers(flatten(read(`catalog/${c}`)), { retailers: shops, prices, rules });
const all = [...SLOTS, "laptop", "desktop"].flatMap(of);
const best = new Map(all.map((p) => [p.id, bestOffer(p, rules)]));
const priceOf = (p) => best.get(p.id)?.price ?? null;
const keep = new Set();
const slim = (p) => { keep.add(p.id); return p.id; };
const builds = {};
const products = all.filter((p) => SLOTS.includes(p.category));
for (const [use, resolution] of [["gaming", "1080p"], ["gaming", "1440p"], ["gaming", "4k"], ["study"], ["content"]]) {
  const rows = builds[resolution ? `${use}-${resolution}` : use] = [];
  for (let budget = 2000; budget <= 20000; budget += 500) {
    const r = recommendBuild({ use, resolution, budget }, { products, priceOf });
    if (!r.ok || r.known > budget || rows.at(-1)?.total === r.known) continue;
    rows.push({ budget, total: r.known, parts: Object.fromEntries(Object.entries(r.parts).filter(([, p]) => p).map(([s, p]) => [s, slim(p)])) });
  }
}
// Choices for each part: spread over the price range, more shops first.
for (const slot of SLOTS) {
  const rows = products.filter((p) => p.category === slot && priceOf(p) !== null && Object.keys(p.specs).length > 3).sort((a, b) => priceOf(a) - priceOf(b));
  const used = new Set(); const good = rows.filter((p) => best.get(p.id).retailers >= 2 && !used.has(p.modelId) && used.add(p.modelId));
  for (let i = 0; i < 14; i++) if (good.length) slim(good[Math.floor((i / 14) * good.length * 0.92)]);
}
const pick = (c, n, test) => { const seen = new Set(); return all.filter((p) => p.category === c && priceOf(p) !== null && test(p) && !seen.has(p.modelId) && seen.add(p.modelId)).sort((a, b) => best.get(b.id).retailers - best.get(a.id).retailers || priceOf(a) - priceOf(b)).slice(0, n).map(slim); };
const v = (p, k) => p.specs[k]?.value;
const laptops = pick("laptop", 60, (p) => v(p, "cpu") && v(p, "ramGb") && v(p, "storageGb") && v(p, "sizeIn") && p.modelName.length < 52);
const ready = (p) => v(p, "cpu") && v(p, "ramGb") && v(p, "storageGb") && v(p, "kind") !== "all-in-one" && p.modelName.length < 62;
const desktops = [...pick("desktop", 10, (p) => ready(p) && v(p, "gpuOptions") && v(p, "kind") !== "mini"), ...pick("desktop", 8, (p) => ready(p) && !v(p, "gpuOptions"))];
const compare = products.filter((p) => p.category === "gpu" && /RTX 5070$|RTX 5060 Ti|RX 9070 XT|RTX 5070 Ti/.test(v(p, "chip") ?? "") && best.get(p.id)?.retailers >= 3).slice(0, 12).map(slim);
const out = {};
for (const p of all) if (keep.has(p.id)) {
  const b = best.get(p.id);
  const offers = b ? rankOffers(p.offers, rules).filter((r) => r.offer.price.state === "fresh" && r.offer.price.availability !== "out-of-stock" && r.itemIls !== null && r.offer.retailer.region === "IL" && samePack(p, r, b)) : [];
  const first = new Map(); for (const r of offers) if (!first.has(r.offer.retailerId)) first.set(r.offer.retailerId, { shop: r.offer.retailer.name, price: Math.round(r.itemIls), url: r.offer.url, at: r.offer.record.fetchedAt, warranty: r.offer.record.warranty?.months ?? null, ship: r.offer.record.shipping?.amount ?? null, stock: r.offer.price.availability });
  out[p.id] = { id: p.id, category: p.category, name: p.name, title: p.title, modelName: p.modelName, modelId: p.modelId, manufacturer: p.manufacturer, mpn: p.mpn, specs: p.specs, price: b ? Math.round(b.price) : null, offers: [...first.values()].sort((a, b) => a.price - b.price) };
}
writeFileSync(`design/concepts/data.json`, JSON.stringify({ newest: read("home").newest, counts: read("home").categories, products: out, builds, laptops, desktops, compare }));
console.log(Object.keys(out).length, Object.fromEntries(Object.entries(builds).map(([k, r]) => [k, r.map((x) => x.total)])), laptops.length, desktops.length, compare.length);
for (const id of [...laptops.slice(0, 8), ...desktops.slice(0, 10), ...compare]) console.log(out[id].name, out[id].price, out[id].offers.length, JSON.stringify(Object.fromEntries(Object.entries(out[id].specs).map(([k, s]) => [k, s.value]))).slice(0, 230));
