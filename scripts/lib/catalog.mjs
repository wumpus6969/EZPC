// Reads and writes the data folder. EZPC_DATA_DIR points a job or a test at another copy.
import { readFile, writeFile, rename } from "node:fs/promises";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { CATEGORIES } from "../../js/categories.js";
import { attachOffers, flatten } from "../../js/store-core.js";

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
export async function readStore({ now } = {}) {
  const [files, { retailers }, prices, rules] = await Promise.all([readCatalog(), readJson("retailers"), readJson("prices"), readJson("cost-rules")]);
  return { files, retailers, prices, rules, products: attachOffers(Object.values(files).flatMap(flatten), { retailers, prices, rules, now }) };
}
