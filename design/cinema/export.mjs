// Takes the real catalogue for the prototype: every product that has a checked price now. Run from the repository's root.
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { CATEGORIES } from "../../js/categories.js"; import { attachOffers, flatten, isVerified } from "../../js/store-core.js"; import { bestOffer, rankOffers, samePack } from "../../js/pricing.js"; import { recommendBuild } from "../../js/recommend.js";
const read = (n) => JSON.parse(readFileSync(`data/${n}.json`, "utf8")), to = (n, v) => writeFileSync(`design/cinema/data/${n}.json`, JSON.stringify(v));
const retailers = read("retailers"), shops = Array.isArray(retailers) ? retailers : retailers.retailers, rules = read("cost-rules"), prices = read("prices"), home = read("home"), names = [], counts = {}, index = [], all = [], best = new Map();
mkdirSync("design/cinema/data", { recursive: true }); const shop = (n) => { let i = names.indexOf(n); if (i < 0) i = names.push(n) - 1; return i; }; let offersCount = 0;
for (const c of Object.keys(CATEGORIES)) { let rows; try { rows = attachOffers(flatten(read(`catalog/${c}`)), { retailers: shops, prices, rules }); } catch { continue; } const out = [];
  for (const p of rows) { const b = bestOffer(p, rules); if (!b) continue; best.set(p.id, Math.round(b.price)); all.push(p); const first = new Map();
    for (const r of rankOffers(p.offers, rules)) { const o = r.offer; if (o.price.state !== "fresh" || o.price.availability === "out-of-stock" || r.itemIls === null || o.retailer.region !== "IL" || !samePack(p, r, b) || first.has(o.retailerId)) continue; first.set(o.retailerId, [shop(o.retailer.name), Math.round(r.itemIls), o.url, o.record.fetchedAt, o.record.warranty?.months ?? null, o.price.availability]); }
    const offers = [...first.values()].sort((a, z) => a[1] - z[1]); if (!offers.length) continue; offersCount += offers.length;
    out.push({ i: p.id, n: p.name, m: p.modelName, d: p.modelId, k: p.manufacturer, f: p.mpn, s: Object.fromEntries(Object.entries(p.specs).map(([k, s]) => [k, isVerified(s) ? [s.value, 1] : [s.value]])), o: offers }); }
  if (out.length) { to(c, out); counts[c] = out.length; for (const p of out) index.push([p.i, c, p.n, p.o[0][1], p.o.length, p.o.at(-1)[1], p.k]); } }
const SLOTS = ["cpu", "motherboard", "memory", "gpu", "storage", "psu", "case", "cooler"], products = all.filter((p) => SLOTS.includes(p.category)), builds = {};
for (const [use, resolution] of [["gaming", "1080p"], ["gaming", "1440p"], ["gaming", "4k"], ["study"], ["content"]]) { const rows = builds[resolution ? `${use}-${resolution}` : use] = []; for (let budget = 2000; budget <= 20000; budget += 500) { const r = recommendBuild({ use, resolution, budget }, { products, priceOf: (p) => best.get(p.id) ?? null }); if (!r.ok || r.known > budget || rows.at(-1)?.total === r.known) continue; rows.push({ budget, total: r.known, parts: Object.fromEntries(Object.entries(r.parts).filter(([, p]) => p).map(([s, p]) => [s, p.id])) }); } }
to("index", { newest: home.newest, shops: names, counts, offers: offersCount, builds, rows: index });
console.log(counts, index.length, offersCount, names);
