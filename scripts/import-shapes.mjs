// Outer sizes for the 3D view only:  node scripts/import-shapes.mjs <checkout>/open-db
// From BuildCores OpenDB, commit 2ec94628fa91bcd175742da900b89d56ddcb810d only (docs/ASSETS.md). Written to
// data/shapes.json and never to the catalogue: the compatibility check and the product pages do not read it.
//
// A product is matched by its part number or barcode. Otherwise by its maker and all the words of its name, without the
// colour, because colour versions share one body. When entries of the same name differ in size, none is used.
import { readdir, readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { readCatalog } from "./lib/catalog.mjs";
import { key } from "./lib/offers.mjs";

const COMMIT = "2ec94628fa91bcd175742da900b89d56ddcb810d";
const folder = process.argv[2];
const positive = (value) => Number.isFinite(value) && value > 0;
const READ = {
  case: ["PCCase", ({ dimensions_mm: size }) => size && [size.depth, size.height, size.width], (size) => size.every((side) => side >= 80 && side <= 750)],
  gpu: ["GPU", (item) => [item.length, item.total_slot_width], ([length, slots]) => length >= 100 && length <= 400 && slots >= 1 && slots <= 5],
  cooler: ["CPUCooler", (item) => (item.water_cooled ? null : [item.height]), ([height]) => height >= 20 && height <= 190],
};
const COLOUR = /\b(black|white|silver|gr[ae]y|pink|red|blue|green|beige|brown|gold|charcoal|chalk|snow|cobalt|graphite|matte|obsidian|dark|light|clear|tint|walnut|oak)\b/g;
const FILLER = /\b(graphics card|video card|graphics|cards?|computer|cases?|cpu|coolers?|air cooler|cooling|heatsink|nvidia|amd|geforce|radeon|gddr\w*|atx|e-?atx|micro|m-?atx|mini|itx|mid|full|tower|towers|with|and|in|tempered|glass|tg|window|usb ?[\d.]*|type-?c|oc|edition|pci-?e(xpress)?|\d+(mm|bit)|\d+ ?gb?)\b/g;
// Words for the fans, lights or glass in the box: the body stays that of the model named without them.
const BUNDLE = new Set(["rs", "r", "lx", "ql", "ll", "icue", "link", "lcd", "solid", "snow", "pz", "ambience", "momentum", "rc", "series"]);
const bare = (code) => { const [maker, rest] = code?.split("|") ?? []; const left = rest?.split(" ").filter((word) => !BUNDLE.has(word)); return left?.length ? `${maker}|${left.join(" ")}` : null; };
const words = (maker, name, category) => {
  let text = name.toLowerCase().replaceAll(maker.toLowerCase(), " ").replace(/[()",|/]/g, " ").replace(/\b(rtx|rx|gtx|gt)(\d)/g, "$1 $2").replace(/(\d{4})(ti|xt|super)\b/g, "$1 $2").replace(COLOUR, " ");
  // What follows the kind of tower is a list of colours and sockets, not the model.
  if (category === "case") text = text.replace(/^(.*?\w.*?)\s(e-?atx|micro atx|microatx|matx|m-atx|atx|mini-?itx|modular)\b.*(tower|case|desktop).*$/, "$1").replace(/^(.*?\w.*?)\s(with|w|tempered glass|usb)\b.*$/, "$1");
  if (category !== "case") text = text.replace(FILLER, " ").replace(FILLER, " "); else text = text.replace(/\bmini[- ]itx\b|\b(computer|pc|cases?|e?-?atx|micro|mid|full|tower|with|w|and|usb ?[\d.]*|u3|type-?c|tempered|glass|tg|window|side|panel|a?rgb|ctrl|fans?|\d ?x ?\d+(mm)?|edition|gaming|dual|chamber|triple|black|aluminum|finish)\b/g, " ").replace(/\bpc-?o?0?11\b/g, "o11");
  const list = [...new Set(text.split(/[^a-z0-9+]+/).filter(Boolean))].sort();
  return list.length && list.some((word) => word.length > 1) ? `${key(maker)}|${list.join(" ")}` : null;
};

const sorted = (size) => [...size].sort((a, b) => a - b);
// Some entries list the three sides in another order. The narrowest side of a tower is its width; between the entries of one
// model the most common order of the others wins.
function upright(list) {
  const good = list.filter(({ size }) => size.length < 3 || size[2] === Math.min(...size));
  const votes = good.map((entry) => good.filter(({ size }) => size[0] >= size[1] === entry.size[0] >= entry.size[1]).length);
  return good[votes.indexOf(Math.max(...votes))] ?? null;
}

const shapes = {};
const files = await readCatalog();
for (const [category, [name, read, fits]] of Object.entries(READ)) {
  const codes = new Map();
  const names = new Map();
  const put = (map, code, entry) => { if (code) (map.get(code) ?? map.set(code, []).get(code)).push(entry); };
  for (const file of await readdir(join(folder, name))) {
    const item = JSON.parse(await readFile(join(folder, name, file), "utf8"));
    const size = read(item);
    if (!size || !size.every(positive) || !fits(size)) continue;
    const entry = { size: size.map((side) => Math.round(side * 10) / 10), id: item.opendb_id };
    const maker = item.metadata?.manufacturer ?? "";
    put(names, words(maker, item.metadata?.name ?? "", category), entry);
    for (const { type, value } of item.identifiers?.identifiers ?? []) {
      if (type === "mpn" && key(value).length >= 6 && /\d/.test(value)) put(codes, `${key(maker)}|${key(value)}`, entry);
      if (type === "ean" || type === "upc") put(codes, String(value).padStart(13, "0"), entry);
    }
  }
  const one = (list) => (list?.length && list.every(({ size }) => sorted(size).every((side, index) => Math.abs(side - sorted(list[0].size)[index]) <= Math.max(3, side * 0.015))) ? upright(list) : null);
  const count = { code: 0, name: 0, none: [] };
  for (const model of files[category].products) for (const variant of model.variants) {
    const full = variant.name ?? model.name;
    const byCode = one(variant.gtin && codes.get(variant.gtin)) ?? one(variant.mpn && codes.get(`${key(model.manufacturer)}|${key(variant.mpn)}`));
    const code = words(model.manufacturer, full, category);
    const found = byCode ?? one(names.get(code)) ?? (category === "case" ? one(names.get(bare(code))) : null);
    if (!found) { count.none.push(full); continue; }
    count[byCode ? "code" : "name"] += 1;
    (shapes[category] ??= {})[variant.id] = [...found.size, found.id.slice(0, 8)];
  }
  console.log(`${category}: ${count.code} by code, ${count.name} by name, ${count.none.length} without`);
  if (process.argv.includes("--missing")) console.log(count.none.join("\n"));
}
const note = "For the 3D view only. Contains information from BuildCores OpenDB, which is made available under the ODC Attribution License. case: depth, height, width in mm; gpu: length in mm, slots; cooler: height in mm. Last: the start of the entry's id there.";
const body = Object.entries(shapes).map(([category, list]) => ` ${JSON.stringify(category)}: {\n${Object.entries(list).sort(([a], [b]) => (a < b ? -1 : 1)).map(([id, row]) => `  ${JSON.stringify(id)}: ${JSON.stringify(row)}`).join(",\n")}\n }`).join(",\n");
await writeFile(new URL("../data/shapes.json", import.meta.url), `{\n "note": ${JSON.stringify(note)},\n "commit": "${COMMIT}",\n${body}\n}\n`);
