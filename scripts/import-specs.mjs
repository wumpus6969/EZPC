// Fills missing specifications from BuildCores OpenDB:  node scripts/import-specs.mjs <checkout>/open-db
// Use only commit 2ec94628fa91bcd175742da900b89d56ddcb810d, the last one under ODC-By 1.0 (docs/ASSETS.md).
// A product is matched by its maker and part number or barcode, a processor by its model number. A fact that is
// already known is never replaced, and a fact from the database never counts as verified.
import { readdir, readFile } from "node:fs/promises";
import { join } from "node:path";
import { readCatalog, writeJson } from "./lib/catalog.mjs";
import { key } from "./lib/offers.mjs";
import { cpuName } from "./lib/product-text.mjs";

const COMMIT = "2ec94628fa91bcd175742da900b89d56ddcb810d";
const folder = process.argv[2];
const SIZE = { ATX: "ATX", "Micro ATX": "Micro-ATX", "Mini-ITX": "Mini-ITX", EATX: "E-ATX" };
const sizes = (list) => (list ?? []).map((name) => SIZE[name]).filter(Boolean);
const socket = (text) => (/^AM[45]$/.test(text) ? text : /^LGA (1851|1700|1200|115[015])$/.test(text) ? text.replace(" ", "") : undefined);
const positive = (value) => (Number.isFinite(value) && value > 0 ? value : undefined);
const count = (entries) => { const list = Object.entries(entries).filter(([, value]) => value > 0); return list.length ? Object.fromEntries(list) : undefined; };
const FIELDS = {
  cpu: ["CPU", (item) => ({ cores: positive(item.cores?.total), basePowerW: positive(item.specifications?.tdp), integratedGraphics: item.specifications?.integratedGraphics?.model ? item.specifications.integratedGraphics.model !== "None" : undefined, socket: socket(item.socket) })],
  gpu: ["GPU", (item) => ({ vramGb: positive(item.memory), lengthMm: positive(item.length), slots: positive(item.total_slot_width), chipPowerW: positive(item.tdp), vramType: item.memory_type || undefined, powerConnectors: count({ "16-pin": (item.power_connectors?.pcie_12VHPWR ?? 0) + (item.power_connectors?.pcie_12V_2x6 ?? 0), "8-pin": item.power_connectors?.pcie_8_pin ?? 0, "6-pin": item.power_connectors?.pcie_6_pin ?? 0 }) })],
  motherboard: ["Motherboard", (item) => {
    const slots = (item.m2_slots ?? []).filter((slot) => slot.key === "M" && /2280/.test(slot.size)).map((slot) => ({ sizes: ["2280"], interfaces: ["NVMe"], pcie: Number(slot.interface?.match(/PCIe (\d)/)?.[1]) || undefined }));
    return { socket: socket(item.socket), formFactor: SIZE[item.form_factor], memoryType: /^DDR[45]$/.test(item.memory?.ram_type) ? item.memory.ram_type : undefined, dimmSlots: positive(item.memory?.slots), maxMemoryGb: positive(item.memory?.max), sataPorts: positive(item.storage_devices?.sata_6_gb_s), m2Slots: slots.length ? slots : undefined };
  }],
  memory: ["RAM", (item) => ({ memoryType: item.ram_type || undefined, speedMtps: positive(item.speed), modules: positive(item.modules?.quantity), casLatency: positive(item.cas_latency), heightMm: positive(item.height) })],
  storage: ["Storage", (item) => ({ interface: item.nvme ? "NVMe" : /SATA/.test(item.interface) ? "SATA" : undefined, placement: /^M\.2/.test(item.form_factor) ? "M.2" : /^[23]\.5"$/.test(item.form_factor) ? item.form_factor : undefined, m2Size: item.form_factor?.match(/^M\.2-(\d+)/)?.[1], pcieGen: Number(item.interface?.match(/PCIe (\d)/)?.[1]) || undefined })],
  psu: ["PSU", (item) => ({ wattageW: positive(item.wattage), formFactor: /^(ATX|SFX)$/.test(item.form_factor) ? item.form_factor : undefined, efficiency: item.efficiency_rating?.match(/Titanium|Platinum|Gold|Silver|Bronze/)?.[0], gpuConnectors: count({ "16-pin": item.connectors?.pcie_12vhpwr ?? 0, "8-pin": item.connectors?.pcie_6_plus_2_pin ?? 0 }) })],
  case: ["PCCase", (item) => ({ motherboardFormFactors: sizes(item.supported_motherboard_form_factors).length ? sizes(item.supported_motherboard_form_factors) : undefined, maxGpuLengthMm: positive(item.max_video_card_length), maxCoolerHeightMm: positive(item.max_cpu_cooler_height), expansionSlots: positive(item.expansion_slots), psuFormFactors: item.supported_power_supply_form_factors?.length ? item.supported_power_supply_form_factors : undefined })],
  cooler: ["CPUCooler", (item) => ({ type: item.water_cooled === true ? "liquid" : item.water_cooled === false ? "air" : undefined, sockets: (item.cpu_sockets ?? []).map(socket).filter(Boolean).length ? [...new Set(item.cpu_sockets.map(socket).filter(Boolean))] : undefined, heightMm: item.water_cooled ? undefined : positive(item.height), radiatorMm: positive(item.radiator_size) })],
  monitor: ["Monitor", (item) => ({ sizeIn: positive(item.screen_size), resolution: item.resolution?.horizontalRes ? `${item.resolution.horizontalRes}x${item.resolution.verticalRes}` : undefined, refreshHz: positive(item.refresh_rate), panel: ["IPS", "VA", "TN", "OLED"].includes(item.panel_type) ? item.panel_type : undefined })],
};
// Facts that decide what fits. When the shop and the database disagree the product is reported, not changed.
const DECISIVE = ["memoryType", "socket", "wattageW", "vramGb", "type"];

const report = [];
const files = await readCatalog();
for (const [category, [name, read]] of Object.entries(FIELDS)) {
  const index = new Map();
  for (const file of await readdir(join(folder, name))) {
    const item = JSON.parse(await readFile(join(folder, name, file), "utf8"));
    const maker = key(item.metadata?.manufacturer ?? "");
    const add = (code) => index.set(code, index.has(code) && index.get(code)?.opendb_id !== item.opendb_id ? null : item);
    if (category === "cpu") add(key(cpuName(item.metadata?.name ?? "") ?? item.opendb_id));
    for (const { type, value } of item.identifiers?.identifiers ?? []) {
      if (type === "mpn" && key(value).length >= 6 && /\d/.test(value)) add(`${maker}|${key(value)}`);
      if (type === "ean" || type === "upc") add(String(value).padStart(13, "0"));
    }
  }
  let matched = 0;
  let added = 0;
  const conflicts = [];
  for (const model of files[category].products) for (const variant of model.variants) {
    const mpn = variant.mpn && key(variant.mpn);
    const item = category === "cpu" ? index.get(key(cpuName(model.name) ?? "")) : (variant.gtin && index.get(variant.gtin)) || (mpn && index.get(`${key(model.manufacturer)}|${mpn}`));
    if (!item) continue;
    matched += 1;
    const known = { ...model.specs, ...variant.specs };
    const facts = Object.entries(read(item)).filter(([, value]) => value !== undefined);
    const clash = facts.filter(([field, value]) => DECISIVE.includes(field) && known[field] && known[field][0] !== value);
    if (clash.length) { conflicts.push(`${variant.id}: ${clash.map(([field, value]) => `${field} ${known[field][0]} / ${value}`).join(", ")}`); continue; }
    const fresh = facts.filter(([field]) => !known[field]);
    if (!fresh.length) continue;
    const source = `opendb-${item.opendb_id.slice(0, 8)}`;
    model.sources[source] = { url: `https://github.com/buildcores/buildcores-open-db/blob/${COMMIT}/open-db/${name}/${item.opendb_id}.json`, checkedOn: "2026-12-30", kind: "database" };
    variant.specs = { ...variant.specs, ...Object.fromEntries(fresh.map(([field, value]) => [field, [value, source]])) };
    added += fresh.length;
  }
  report.push(`${category}: ${matched} matched, ${added} facts added, ${conflicts.length} conflicts left alone`, ...conflicts.map((line) => `  ${line}`));
  await writeJson(`catalog/${category}`, files[category]);
}
console.log(report.join("\n"));
