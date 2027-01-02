// Collects offers from every enabled retailer:  node scripts/scan.mjs [--retailer id] [--limit n] [--scope popular|known]
// Shops are read at the same time, each at its own slow pace.
// Imports pages that were already received:      node scripts/scan.mjs --retailer bug --pages <folder>
//
// Exit codes: 0 published · 1 failed · 2 nothing enabled · 3 published, with records to review
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { parseArgs } from "node:util";
import { appendHistory, carryOver, createMatcher, mergePrice, nameKey, partNumber, problem, toPrice } from "./lib/offers.mjs";
import { readCatalog, readJson, writeJson } from "./lib/catalog.mjs";
import { redact, secretValues } from "./lib/redact.mjs";
import { sellerById } from "../js/pricing.js";
import { ADAPTERS } from "./retailers/index.mjs";

const { values: options } = parseArgs({ options: { retailer: { type: "string" }, limit: { type: "string" }, pages: { type: "string" }, scope: { type: "string" }, details: { type: "string" } } });
const [files, { retailers }, prices, history, status, rules] = await Promise.all([readCatalog(), readJson("retailers"), readJson("prices"), readJson("price-history", { schemaVersion: 1, offers: {} }), readJson("status", { schemaVersion: 1, retailers: {} }), readJson("cost-rules")]);
const links = await readJson("link-status", { schemaVersion: 1, offers: {} });
const seller = sellerById(retailers);
const matcher = createMatcher(files, Object.values(prices.offers));
// Names that a person already matched to a product, for the records that no part number connects.
const { names: decided = {} } = await readJson("quality-decisions", {});
const policy = await readJson("update-policy", { popularCategories: [], popularProducts: [] });

// Makers in the catalogue, by category. A shop's product by any other maker is not guessed.
const brands = Object.fromEntries(Object.entries(files).map(([category, file]) => [category, [...new Set(file.products.map((model) => model.manufacturer))]]));

const secrets = secretValues();
const isNew = (record) => decided[nameKey(record)] === "new";

async function savedPages(folder) {
  const text = await readFile(join(folder, "manifest.json"), "utf8").catch(() => null);
  const manifest = text ? JSON.parse(text) : (await readFile(join(folder, "log.jsonl"), "utf8")).trim().split("\n").map((line) => JSON.parse(line));
  return Promise.all(manifest.map(async (page) => ({ ...page, html: await readFile(join(folder, page.file), "utf8") })));
}

// The short scans reread offers that are already known: the popular ones, or all of them. New and missing products
// are left to the full scan.
const short = ["popular", "known"].includes(options.scope) ? options.scope : null;
// The programmes that are asked product by product get the products instead.
const wantedProducts = (retailerId) => new Set(Object.values(files).flatMap((file) => file.products.flatMap((model) => model.variants.map((variant) => variant.id).filter((id) => (short === "known" ? Object.values(prices.offers).some((offer) => offer.retailerId === retailerId && offer.productId === id) : policy.popularProducts.includes(id) || policy.popularCategories.includes(file.category))))));
function wantedItems(retailerId) {
  const category = new Map(Object.values(files).flatMap((file) => file.products.flatMap((model) => model.variants.map((variant) => [variant.id, file.category]))));
  return new Set(Object.values(prices.offers).filter((offer) => offer.retailerId === retailerId && (short === "known" || policy.popularProducts.includes(offer.productId) || policy.popularCategories.includes(category.get(offer.productId)))).map((offer) => offer.itemId));
}

// The same product rarely costs 40% less in one shop. Without a part number or barcode to prove it, a person checks.
function far(match, record) {
  if (["item", "gtin", "mpn"].includes(match.by)) return false;
  const others = Object.values(prices.offers).filter((offer) => offer.productId === match.id && !offer.missingSince && offer.currency === record.currency).map((offer) => offer.price);
  return others.length > 0 && (record.price < Math.min(...others) * 0.6 || record.price > Math.max(...others) * 1.6);
}

// What a shop sells and the catalogue does not have. A product enters the catalogue when two shops state the same
// barcode or the same maker's part number for it (see addShared).
const waiting = [];

async function run(retailer) {
  const adapter = ADAPTERS[retailer.adapter];
  const startedAt = new Date().toISOString();
  const report = { lastAttempt: startedAt, result: "failed", mode: options.pages ? "saved-pages" : "live", scope: short ?? "full", discovered: 0, read: 0, published: 0, newProducts: 0, matched: 0, newFacts: 0, skipped: 0, held: [], rejected: [], failed: [], error: null };
  const context = { files, products: short ? wantedProducts(retailer.id) : null, discovered: 0, failed: report.failed, limit: options.limit ? Number(options.limit) : undefined, retailer, wanted: short ? wantedItems(retailer.id) : null, known: new Set(Object.values(prices.offers).filter((offer) => offer.retailerId === retailer.id).map((offer) => offer.itemId)), brands, paths: short ? Object.values(prices.offers).filter((offer) => offer.retailerId === retailer.id).map((offer) => [offer.itemId, new URL(offer.url).pathname]) : null, categories: short === "popular" ? policy.popularCategories : null, details: options.details ? Number(options.details) : undefined };
  const seen = new Set();
  const accept = (record, shared = false, known = null) => {
    if (!shared) report.read += 1;
    if (!record) return;
    const offerId = `${retailer.id}-${record.itemId}`;
    if (seen.has(offerId)) return;
    seen.add(offerId);
    const reason = problem(record, retailer, { rates: rules.exchangeRates });
    if (reason) return report.rejected.push({ itemId: record.itemId, name: record.name, reason });
    const previous = prices.offers[offerId];
    let productId = previous?.productId ?? known;
    if (known && !previous) { report.matched += 1; matcher.claim({ by: "name", entry: matcher.byId(known) }, record, retailer.id); report.newFacts += matcher.enrich(matcher.byId(known), record, retailer.id); }
    else if (productId) { if (record.method === "product-page") { const entry = matcher.byId(productId); if (entry) report.newFacts += matcher.enrich(entry, record, retailer.id); } }
    else {
      let match = matcher.find(record, retailer.id);
      if (!match?.id && !isNew(record)) {
        const entry = matcher.byId(decided[nameKey(record)]);
        const taken = entry && Object.values(prices.offers).some((offer) => offer.retailerId === retailer.id && offer.productId === entry.variant.id);
        if (entry && !taken) match = { by: "name", entry, id: entry.variant.id };
      }
      if (match?.ambiguous || match?.conflict) return report.held.push({ itemId: record.itemId, name: record.name, reason: match.conflict ? `matched by ${match.by} but ${match.conflict} differs` : `matches ${match.ambiguous.length} products` });
      if (match && record.fullName && far(match, record)) return report.held.push({ itemId: record.itemId, name: record.name, reason: `matched by ${match.by} but the price is far from the other shops` });
      if (match && record.fullName && record.availability === "out-of-stock") return void (report.skipped += 1);
      if (match) { productId = match.id; report.matched += 1; matcher.claim(match, record, retailer.id); report.newFacts += matcher.enrich(match.entry, record, retailer.id); }
      // Something a shop no longer has is not a new product.
      else if (record.fullName && record.availability === "out-of-stock" && !shared) return void (report.skipped += 1);
      else if (record.matchOnly && !shared) { waiting.push({ retailerId: retailer.id, record, accept: (again = true, id = null) => { seen.delete(offerId); report.skipped -= 1; accept(record, again, id); return prices.offers[offerId]?.productId; } }); return void (report.skipped += 1); }
      else { productId = matcher.add(record, retailer.id).variant.id; report.newProducts += 1; }
    }
    const merged = mergePrice(previous, carryOver(toPrice(record, retailer.id, productId), previous));
    if (merged.held) return report.held.push({ itemId: record.itemId, name: record.name, reason: merged.reason });
    // The product page was read just now and holds this item, so the link is good. A link that failed stays off the site until it opens.
    if (record.method === "product-page") links.offers[offerId] = { at: record.fetchedAt, ok: true };
    if (links.offers[offerId]?.ok === false) merged.record.missingSince = links.offers[offerId].at;
    prices.offers[offerId] = merged.record;
    if (!retailer.cacheOnly) appendHistory(history, merged.record);
    report.published += 1;
  };
  try {
    if (options.pages) for (const record of adapter.savedRecords(await savedPages(named?.length === 1 ? options.pages : join(options.pages, retailer.id)), context)) accept(record);
    else for await (const record of adapter.records(context)) accept(record);
    // An empty answer is a broken scan, not an empty shop.
    if (!report.published) throw new Error("no valid offers were read");
    report.result = report.failed.length || report.held.length || report.rejected.length ? "partial" : "ok";
    report.lastSuccess = new Date().toISOString();
    // A category page that could not be read may hold products we did not see, so nothing is called missing then.
    const unread = report.failed.some((item) => /^page /.test(item.itemId));
    if (!options.pages && !context.limit && !context.wanted && !unread) {
      const own = Object.values(prices.offers).filter((offer) => offer.retailerId === retailer.id && !offer.missingSince);
      const gone = own.filter((offer) => !seen.has(offer.offerId));
      // Half a shop does not disappear in a day. More likely its pages changed, so nothing is removed and a person looks.
      // The old prices still expire at their usual time.
      if (gone.length > 20 && gone.length > own.length / 2) {
        report.failed.push({ itemId: "catalogue", reason: `${gone.length} of ${own.length} offers were not seen, so none was removed` });
        report.result = "partial";
      } else for (const offer of gone) offer.missingSince = startedAt;
    }
  } catch (error) {
    report.error = redact(error.message, secrets).slice(0, 300);
    report.result = error.name === "RefusedError" ? "refused" : "failed";
  }
  report.discovered = context.discovered || report.read;
  report.lastSuccess ??= status.retailers[retailer.id]?.lastSuccess ?? null;
  // What a shop sent us privately and the site does not show stays out of the public report: the number says enough.
  if (retailer.feed) for (const kind of ["held", "rejected"]) for (const item of report[kind]) delete item.name;
  status.retailers[retailer.id] = report;
  console.log(`${retailer.id}: ${report.result}; ${report.published} published, ${report.newProducts} new, ${report.matched} matched, ${report.held.length} held, ${report.rejected.length} rejected, ${report.failed.length} failed${report.error ? ` (${report.error})` : ""}`);
  return report;
}

// --retailer takes one id, or several with commas between them.
const named = options.retailer?.split(",");
const chosen = retailers.filter((retailer) => retailer.adapter && (named ? named.includes(retailer.id) : retailer.enabled));
if (!chosen.length) {
  console.error("No enabled retailer. See docs/RETAILERS.md.");
  process.exit(2);
}
for (const retailer of chosen) if (!options.pages && !retailer.enabled) {
  console.error(`${retailer.id} is not enabled: ${(await readJson("retailer-access")).retailers[retailer.id]?.summary}`);
  process.exit(2);
}
// The terms of such a shop allow its prices to be kept for a day only. A commit keeps them for good, so they may be
// read only by the server, which stores its data outside the repository.
for (const retailer of chosen) if (retailer.cacheOnly && !process.env.EZPC_DATA_DIR) {
  console.error(`${retailer.id}: its prices may not be stored in the repository. Run it on the server (EZPC_DATA_DIR).`);
  process.exit(2);
}
function addShared() {
  const groups = Map.groupBy(waiting.filter(({ record }) => !["phone", "tablet"].includes(record.category) && (record.gtin || record.mpn)), ({ record }) => `${record.category}|${record.gtin ?? `${record.brand}|${record.mpn}`.toLowerCase().replace(/[^a-z0-9|]/g, "")}`);
  const taken = new Set();
  let added = 0;
  for (const rows of groups.values()) {
    const amounts = rows.map(({ record }) => record.price);
    // Two shops that name another graphics card for one part number cannot both be right, so nobody's word is taken.
    const cards = new Set(rows.flatMap(({ record }) => `${record.fullName ?? record.name}`.match(/\b(?:RTX|RX) ?\d{4}(?: ?(?:Ti|XT|Super))?/gi)?.map((name) => name.replace(/ /g, "").toLowerCase()) ?? []));
    if (cards.size > 1 || new Set(rows.map((row) => seller(row.retailerId))).size < 2 || Math.max(...amounts) > Math.min(...amounts) * 1.6) continue;
    // The first record names the product, so the one with the most facts goes first.
    rows.sort((a, b) => Object.keys(b.record.specs).length - Object.keys(a.record.specs).length || a.record.name.length - b.record.name.length);
    for (const row of rows) { taken.add(row); row.accept(); }
    added += 1;
  }
  // A shop that names one of the new products without its part number can be matched now.
  if (added) for (const row of waiting.splice(0)) if (!taken.has(row)) row.accept(false);
  return added + addNamed();
}
// Shops that give no part number: at least two of them use exactly the same words, at a similar price. One shop with two
// items under one name, two part numbers, or a model the catalogue may already have is left alone.
const unsure = [];
function addNamed() {
  let added = 0;
  const groups = Map.groupBy(waiting.splice(0).filter(({ record }) => !["phone", "tablet"].includes(record.category) && nameKey(record)), ({ record }) => nameKey(record));
  for (const rows of groups.values()) {
    const amounts = rows.map(({ record }) => record.price);
    // Two computers under one name can differ inside, so a computer needs a part number.
    if (["laptop", "desktop"].includes(rows[0].record.category) && !rows.some(({ record }) => record.mpn || record.gtin)) continue;
    const several = (read) => new Set(rows.map(({ record }) => read(record)).filter(Boolean)).size > 1;
    if (new Set(rows.map((row) => seller(row.retailerId))).size < 2 || new Set(rows.map((row) => row.retailerId)).size < rows.length || Math.max(...amounts) > Math.min(...amounts) * 1.6) continue;
    if (several((record) => record.mpn && partNumber(record.brand, record.mpn)) || several((record) => record.gtin) || several((record) => record.specs.color) || (!isNew(rows[0].record) && rows.some(({ record }) => !record.mpn && matcher.near(record).length))) { unsure.push(`${rows[0].record.category}: ${rows[0].record.fullName.trim()} (${rows.map((row) => (retailers.find(({ id }) => id === row.retailerId).feed ? row.retailerId : `${row.retailerId} ${row.record.price}`)).join(", ")})`); continue; }
    rows.sort((a, b) => Boolean(b.record.mpn || b.record.gtin) - Boolean(a.record.mpn || a.record.gtin) || Object.keys(b.record.specs).length - Object.keys(a.record.specs).length);
    const id = rows[0].accept();
    if (!id) continue;
    for (const row of rows.slice(1)) row.accept(true, id);
    added += 1;
  }
  return added;
}

const began = new Date().toISOString();
const reports = await Promise.all(chosen.map(run));
const shared = addShared();
if (shared) console.log(`${shared} products were added because at least two shops sell them.`);
// Each line can be settled once in data/quality-decisions.json.
if (unsure.length) console.log(`${unsure.length} products of at least two shops may already be in the catalogue:\n  ${unsure.join("\n  ")}`);
status.generatedAt = new Date().toISOString();
// When each kind of scan was last done for all shops, for scripts/next-scope.mjs. A test of one shop does not count.
if (!options.retailer && !options.limit && !options.pages && reports.some((report) => report.published)) status.scans = { ...status.scans, [short ?? "full"]: began };
await writeJson("status", status);
if (reports.some((report) => report.published)) {
  for (const [category, file] of Object.entries(files)) await writeJson(`catalog/${category}`, file);
  await writeJson("prices", prices);
  await writeJson("price-history", history);
  await writeJson("link-status", links);
}
process.exitCode = reports.some((report) => ["failed", "refused"].includes(report.result)) ? 1 : reports.some((report) => report.result === "partial") ? 3 : 0;
