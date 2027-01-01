// Reads and writes the data folder. EZPC_DATA_DIR points a job or a test at another copy.
import { readFile, writeFile, rename } from "node:fs/promises";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { CATEGORIES } from "../../js/categories.js";
import { attachOffers, flatten } from "../../js/store-core.js";
import { doubtful, judge, shown } from "./quality.mjs";
import { sellerById } from "../../js/pricing.js";

export const dataDir = () => process.env.EZPC_DATA_DIR ?? fileURLToPath(new URL("../../data", import.meta.url));
export const readJson = async (name, fallback) => {
  try {
    return JSON.parse(await readFile(join(dataDir(), `${name}.json`), "utf8"));
  } catch (error) {
    if (error.code === "ENOENT" && fallback !== undefined) return fallback;
    throw error;
  }
};
const perLine = (file) => `{\n "schemaVersion": 2,\n "category": ${JSON.stringify(file.category)},\n "products": [\n${file.products.map((product) => `  ${JSON.stringify(product)}`).join(",\n")}\n ]\n}\n`;
export async function writeJson(name, value) {
  const path = join(dataDir(), `${name}.json`);
  await writeFile(`${path}.tmp`, name.startsWith("catalog/") ? perLine(value) : `${JSON.stringify(value, null, 1)}\n`);
  await rename(`${path}.tmp`, path); // A stopped job never leaves half a file.
}
export async function readCatalog() {
  const files = {};
  for (const category of Object.keys(CATEGORIES)) files[category] = await readJson(`catalog/${category}`, { schemaVersion: 2, category, products: [] });
  return files;
}
// What the site and the assistant work with: the catalogue after the quality rules. `quality` says why a product is left out.
export async function readStore({ now } = {}) {
  const [all, { retailers }, every, rules, decisions, policy] = await Promise.all([readCatalog(), readJson("retailers"), readJson("prices"), readJson("cost-rules"), readJson("quality-decisions", { products: {} }), readJson("update-policy", { popularProducts: [] })]);
  const seller = sellerById(retailers);
  const held = doubtful(every, rules.exchangeRates, seller);
  const prices = { ...every, offers: Object.fromEntries(Object.entries(every.offers).filter(([id]) => !held.has(id))) };
  const quality = judge({ files: all, prices, rules, decisions: decisions.products, popular: policy.popularProducts, seller });
  const files = shown(all, quality);
  return { files, all, quality, held, moved: decisions.merged ?? {}, retailers, prices, rules, products: attachOffers(Object.values(files).flatMap(flatten), { retailers, prices, rules, now }) };
}
