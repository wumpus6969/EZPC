// Which 3D model each computer part is drawn with, and how close that model is to the product.
//   node scripts/models-3d.mjs          a summary
//   node scripts/models-3d.mjs --list   also writes docs/models-3d.csv, a row for each product
import { readFileSync, writeFileSync } from "node:fs";
import { SLOTS, level, modelKey, withShape } from "../js/scene/shape.js";
import { flatten } from "../js/store-core.js";

const read = (path) => JSON.parse(readFileSync(new URL(`../${path}`, import.meta.url), "utf8"));
const registry = read("data/models-3d.json");
const shapes = read("data/shapes.json");
const LEVELS = ["official", "checked", "line", "approximate", "plain"];
const rows = SLOTS.flatMap((slot) => flatten(read(`data/catalog/${slot}.json`)).map((part) => withShape(slot, part, shapes)).map((part) => ({ slot, id: part.id, mpn: part.mpn ?? "", name: part.name, model: modelKey(slot, part), level: level(slot, part, registry) })));
const users = Map.groupBy(rows, (row) => row.model);

const table = SLOTS.map((slot) => {
  const own = rows.filter((row) => row.slot === slot);
  const models = new Set(own.map((row) => row.model));
  return { part: slot, products: own.length, models: models.size, shared: own.filter((row) => users.get(row.model).length > 1).length, ...Object.fromEntries(LEVELS.map((name) => [name, own.filter((row) => row.level === name).length])) };
});
table.push(table.reduce((sum, row) => Object.fromEntries(Object.entries(row).map(([key, value]) => [key, key === "part" ? "all" : (sum[key] ?? 0) + value])), {}));
console.table(table);

if (process.argv.includes("--list")) {
  const cell = (value) => (/[",\n]/.test(value) ? `"${value.replaceAll('"', '""')}"` : value);
  writeFileSync(new URL("../docs/models-3d.csv", import.meta.url), `${["part", "product", "part number", "name", "model", "products with this model", "level"].join(",")}\n${rows.map((row) => [row.slot, row.id, row.mpn, row.name, row.model, String(users.get(row.model).length), row.level].map(cell).join(",")).join("\n")}\n`);
}
