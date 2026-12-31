// Compares specifications with the official page of the exact model and records where and when each was confirmed.
// node scripts/verify-specs.mjs [--maker asus,intel,lg] [--all] [--max 200]
// Without --all only products that still have an unconfirmed field are read. Nothing is ever guessed: a field that the page
// does not state stays as it was, and a page that belongs to another model is not used.
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { flatten } from "../js/store-core.js";
import { readCatalog, writeJson } from "./lib/catalog.mjs";
import { openRetailer } from "./lib/polite-fetch.mjs";
import * as asus from "./makers/asus.mjs";
import * as intel from "./makers/intel.mjs";
import * as lg from "./makers/lg.mjs";

const MAKERS = { asus, intel, lg };

// Puts what the maker says into one version of a model, where the field already stands. Returns what changed.
// A value that a maker already confirmed is never replaced.
export function confirm(model, variant, found, { url, checkedOn, key }) {
  const report = { confirmed: 0, added: 0, corrected: [], disputed: [] };
  for (const [name, value] of Object.entries(found)) {
    if (value === undefined || value === null) continue;
    const place = variant?.specs?.[name] || (variant?.specs && !model.specs[name]) ? variant.specs : model.specs;
    const [old, from] = place[name] ?? [];
    const byMaker = from && (model.sources[from]?.kind ?? "maker") === "maker";
    const same = JSON.stringify(old) === JSON.stringify(value);
    if (byMaker && from !== key) {
      if (!same) report.disputed.push(`${model.name}: ${name} ${JSON.stringify(old)}, page says ${JSON.stringify(value)}`);
      continue;
    }
    // "B650E" in the name of the board is more exact than "B650 chipset" on its page.
    if (name === "chipset" && old && !same && String(old).startsWith(String(value)) && model.name.includes(old)) continue;
    if (old === undefined) report.added += 1;
    else if (same) report.confirmed += 1;
    else report.corrected.push(`${model.name}: ${name} ${JSON.stringify(old)} -> ${JSON.stringify(value)}`);
    model.sources[key] = { url, checkedOn };
    place[name] = [value, key];
  }
  return report;
}

// A product without any fact is not settled: the maker may state all of them.
export const settled = (product) => Object.keys(product.specs).length > 0 && Object.values(product.specs).every((spec) => spec.by === "maker");

async function main() {
  const option = (name, fallback) => process.argv.includes(`--${name}`) ? process.argv[process.argv.indexOf(`--${name}`) + 1] : fallback;
  const checkedOn = new Date().toISOString().slice(0, 10);
  const files = await readCatalog();
  let left = Number(option("max", "400"));
  const totals = { read: 0, confirmed: 0, added: 0, corrected: [], disputed: [], failed: [] };
  for (const name of option("maker", Object.keys(MAKERS).join(",")).split(",")) {
    const maker = MAKERS[name];
    const site = await cached(await openRetailer(maker.host), name);
    const pages = await maker.index(site);
    if (!pages.size) throw new Error(`${name}: the list of models is empty`);
    for (const category of maker.categories) for (const model of files[category].products) for (const product of model.manufacturer === maker.maker ? flatten({ category, products: [model] }) : []) {
      if (settled(product) && !process.argv.includes("--all")) continue;
      // A maker may have several pages of one model. The first that states anything is used.
      const paths = [maker.find(product, pages) ?? []].flat();
      if (!paths.length || left-- <= 0) continue;
      let page, path;
      try {
        for (path of paths) {
          page = maker.read(await site.page(path), category, path);
          if (page.same(product) && Object.values(page.specs).some((value) => value !== undefined)) break;
        }
      } catch (error) {
        if (error.name === "RefusedError") throw error; // The site asked us to stop.
        totals.failed.push(`${model.name}: ${error.message}`);
        continue;
      }
      if (!page.same(product)) { totals.failed.push(`${model.name}: the page is of ${page.name}`); continue; }
      const report = confirm(model, model.variants.find((variant) => variant.id === product.id), page.specs, { url: `https://${maker.host}${path}`, checkedOn, key: model.variants.length > 1 && model.sources[`${name}-page`] && model.sources[`${name}-page`].url !== `https://${maker.host}${path}` ? `${name}-${product.id}` : `${name}-page` });
      totals.read += 1;
      for (const key of ["confirmed", "added", "corrected", "disputed"]) totals[key] = Array.isArray(totals[key]) ? [...totals[key], ...report[key]] : totals[key] + report[key];
    }
    for (const category of maker.categories) await writeJson(`catalog/${category}`, files[category]);
  }
  console.log(`${totals.read} models read; ${totals.confirmed} fields confirmed, ${totals.added} added, ${totals.corrected.length} corrected`);
  for (const key of ["corrected", "disputed", "failed"]) for (const line of totals[key]) console.log(`${key}: ${line}`);
}

// EZPC_CACHE_DIR keeps the pages of one run, so that a repeated run does not ask the maker again.
async function cached(site, name) {
  const folder = process.env.EZPC_CACHE_DIR;
  if (!folder) return site;
  await mkdir(folder, { recursive: true });
  return { async page(path) {
    const file = join(folder, `${name}${path.replace(/\W+/g, "_").slice(-150)}`);
    try { return await readFile(file, "utf8"); } catch { /* not read yet */ }
    const text = await site.page(path);
    await writeFile(file, text);
    return text;
  } };
}

if (process.argv[1] === import.meta.filename) await main();
