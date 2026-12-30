// Collects offers from every enabled retailer:  node scripts/scan.mjs [--retailer id] [--limit n] [--scope popular]
// Imports pages that were already received:      node scripts/scan.mjs --retailer bug --pages <folder>
//
// Exit codes: 0 published · 1 failed · 2 nothing enabled · 3 published, with records to review
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { parseArgs } from "node:util";
import { appendHistory, carryOver, createMatcher, mergePrice, problem, toPrice } from "./lib/offers.mjs";
import { readCatalog, readJson, writeJson } from "./lib/catalog.mjs";
import { ADAPTERS } from "./retailers/index.mjs";

const { values: options } = parseArgs({ options: { retailer: { type: "string" }, limit: { type: "string" }, pages: { type: "string" }, scope: { type: "string" }, details: { type: "string" } } });
const [files, { retailers }, prices, history, status, rules] = await Promise.all([readCatalog(), readJson("retailers"), readJson("prices"), readJson("price-history", { schemaVersion: 1, offers: {} }), readJson("status", { schemaVersion: 1, retailers: {} }), readJson("cost-rules")]);
const links = await readJson("link-status", { schemaVersion: 1, offers: {} });
const matcher = createMatcher(files, Object.values(prices.offers));
const policy = await readJson("update-policy", { popularCategories: [], popularProducts: [] });

// Makers in the catalogue, by category. A shop's product by any other maker is not guessed.
const brands = Object.fromEntries(Object.entries(files).map(([category, file]) => [category, [...new Set(file.products.map((model) => model.manufacturer))]]));

async function savedPages(folder) {
  const text = await readFile(join(folder, "manifest.json"), "utf8").catch(() => null);
  const manifest = text ? JSON.parse(text) : (await readFile(join(folder, "log.jsonl"), "utf8")).trim().split("\n").map((line) => JSON.parse(line));
  return Promise.all(manifest.map(async (page) => ({ ...page, html: await readFile(join(folder, page.file), "utf8") })));
}

// The short scan rereads popular offers that are already known. New and missing products are left to the full scan.
function popularItems(retailerId) {
  const category = new Map(Object.values(files).flatMap((file) => file.products.flatMap((model) => model.variants.map((variant) => [variant.id, file.category]))));
  return new Set(Object.values(prices.offers).filter((offer) => offer.retailerId === retailerId && (policy.popularProducts.includes(offer.productId) || policy.popularCategories.includes(category.get(offer.productId)))).map((offer) => offer.itemId));
}

// The same product rarely costs 40% less in one shop. Without a part number or barcode to prove it, a person checks.
function far(match, record) {
  if (["item", "gtin", "mpn"].includes(match.by)) return false;
  const others = Object.values(prices.offers).filter((offer) => offer.productId === match.id && !offer.missingSince && offer.currency === record.currency).map((offer) => offer.price);
  return others.length > 0 && (record.price < Math.min(...others) * 0.6 || record.price > Math.max(...others) * 1.6);
}

async function run(retailer) {
  const adapter = ADAPTERS[retailer.adapter];
  const startedAt = new Date().toISOString();
  const report = { lastAttempt: startedAt, result: "failed", mode: options.pages ? "saved-pages" : "live", scope: options.scope === "popular" ? "popular" : "full", discovered: 0, read: 0, published: 0, newProducts: 0, matched: 0, newFacts: 0, skipped: 0, held: [], rejected: [], failed: [], error: null };
  const context = { discovered: 0, failed: report.failed, limit: options.limit ? Number(options.limit) : undefined, retailer, wanted: options.scope === "popular" ? popularItems(retailer.id) : null, known: new Set(Object.values(prices.offers).filter((offer) => offer.retailerId === retailer.id).map((offer) => offer.itemId)), brands, categories: options.scope === "popular" ? policy.popularCategories : null, details: options.details ? Number(options.details) : undefined };
  const seen = new Set();
  const accept = (record) => {
    report.read += 1;
    if (!record) return;
    const offerId = `${retailer.id}-${record.itemId}`;
    if (seen.has(offerId)) return;
    seen.add(offerId);
    const reason = problem(record, retailer, { rates: rules.exchangeRates });
    if (reason) return report.rejected.push({ itemId: record.itemId, name: record.name, reason });
    const previous = prices.offers[offerId];
    let productId = previous?.productId;
    if (productId) { if (record.method === "product-page") { const entry = matcher.byId(productId); if (entry) report.newFacts += matcher.enrich(entry, record, retailer.id); } }
    else {
      const match = matcher.find(record, retailer.id);
      if (match?.ambiguous || match?.conflict) return report.held.push({ itemId: record.itemId, name: record.name, reason: match.conflict ? `matched by ${match.by} but ${match.conflict} differs` : `matches ${match.ambiguous.length} products` });
      if (match && record.fullName && far(match, record)) return report.held.push({ itemId: record.itemId, name: record.name, reason: `matched by ${match.by} but the price is far from the other shops` });
      if (match) { productId = match.id; report.matched += 1; matcher.claim(match, record, retailer.id); report.newFacts += matcher.enrich(match.entry, record, retailer.id); }
      else if (record.matchOnly) return void (report.skipped += 1);
      else { productId = matcher.add(record, retailer.id).variant.id; report.newProducts += 1; }
    }
    const merged = mergePrice(previous, carryOver(toPrice(record, retailer.id, productId), previous));
    if (merged.held) return report.held.push({ itemId: record.itemId, name: record.name, reason: merged.reason });
    // The product page was read just now and holds this item, so the link is good. A link that failed stays off the site until it opens.
    if (record.method === "product-page") links.offers[offerId] = { at: record.fetchedAt, ok: true };
    if (links.offers[offerId]?.ok === false) merged.record.missingSince = links.offers[offerId].at;
    prices.offers[offerId] = merged.record;
    appendHistory(history, merged.record);
    report.published += 1;
  };
  try {
    if (options.pages) for (const record of adapter.savedRecords(await savedPages(options.pages), context)) accept(record);
    else for await (const record of adapter.records(context)) accept(record);
    // An empty answer is a broken scan, not an empty shop.
    if (!report.published) throw new Error("no valid offers were read");
    report.result = report.failed.length || report.held.length || report.rejected.length ? "partial" : "ok";
    report.lastSuccess = new Date().toISOString();
    // A category page that could not be read may hold products we did not see, so nothing is called missing then.
    const unread = report.failed.some((item) => /^page /.test(item.itemId));
    if (!options.pages && !context.limit && !context.wanted && !unread) for (const offer of Object.values(prices.offers)) if (offer.retailerId === retailer.id && !seen.has(offer.offerId)) offer.missingSince ??= startedAt;
  } catch (error) {
    report.error = error.message;
    report.result = error.name === "RefusedError" ? "refused" : "failed";
  }
  report.discovered = context.discovered || report.read;
  report.lastSuccess ??= status.retailers[retailer.id]?.lastSuccess ?? null;
  status.retailers[retailer.id] = report;
  console.log(`${retailer.id}: ${report.result}; ${report.published} published, ${report.newProducts} new, ${report.matched} matched, ${report.held.length} held, ${report.rejected.length} rejected, ${report.failed.length} failed${report.error ? ` (${report.error})` : ""}`);
  return report;
}

const chosen = retailers.filter((retailer) => retailer.adapter && (options.retailer ? retailer.id === options.retailer : retailer.enabled));
if (!chosen.length) {
  console.error("No enabled retailer. See docs/RETAILERS.md.");
  process.exit(2);
}
for (const retailer of chosen) if (!options.pages && !retailer.enabled) {
  console.error(`${retailer.id} is not enabled: ${retailer.access.summary}`);
  process.exit(2);
}
const reports = [];
for (const retailer of chosen) reports.push(await run(retailer));
status.generatedAt = new Date().toISOString();
await writeJson("status", status);
if (reports.some((report) => report.published)) {
  for (const [category, file] of Object.entries(files)) await writeJson(`catalog/${category}`, file);
  await writeJson("prices", prices);
  await writeJson("price-history", history);
  await writeJson("link-status", links);
}
process.exitCode = reports.some((report) => ["failed", "refused"].includes(report.result)) ? 1 : reports.some((report) => report.result === "partial") ? 3 : 0;
