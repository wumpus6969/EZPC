import test from "node:test";
import assert from "node:assert/strict";
import * as asus from "../../scripts/makers/asus.mjs";
import * as intel from "../../scripts/makers/intel.mjs";
import * as lg from "../../scripts/makers/lg.mjs";
import { titleSpecs } from "../../scripts/lib/product-text.mjs";
import { confirm, settled } from "../../scripts/verify-specs.mjs";

const row = (title, text) => `<div class="rowTableTitle">${title}</div><div class="x__rowTableItems___a1" style=""><p>${text}</p></div>`;
const board = `<div class="pdName" style="">PRIME B650M-A II</div>${row("CPU", "AMD Socket AM5 for AMD Ryzen™ 9000 Series")}${row("Chipset", "AMD B650 Chipset")}${row("Memory", "4 x DIMM, Max. 192GB, DDR5 7600+(OC)")}${row("Storage", "Total supports 2 x M.2 slots and 4 x SATA 6Gb/s ports")}${row("Form Factor", "mATX Form Factor<br />9.6 inch")}`;

test("ASUS board: facts come from the page, and what it does not say stays unknown", () => {
  const page = asus.read(board, "motherboard", "/motherboards-components/motherboards/prime/prime-b650m-a-ii/techspec/");
  assert.equal(page.same(), true);
  assert.deepEqual(JSON.parse(JSON.stringify(page.specs)), { socket: "AM5", chipset: "B650", memoryType: "DDR5", dimmSlots: 4, maxMemoryGb: 192, sataPorts: 4, formFactor: "Micro-ATX" });
  assert.equal(asus.read(board, "motherboard", "/motherboards-components/motherboards/prime/prime-b650m-a/techspec/").same(), false);
});

test("ASUS: only the exact model is matched", () => {
  const pages = new Map([["primeb650maii", "/a/"], ["dualrtx5060o8g", "/b/"]]);
  assert.equal(asus.find({ name: "ASUS PRIME B650M-A II 90MB1EH0-M0EAY0", mpn: "90MB1EH0-M0EAY0" }, pages), "/a/");
  assert.equal(asus.find({ name: "ASUS PRIME B650M-A WIFI II", mpn: null }, pages), null);
  assert.equal(asus.find({ name: "ASUS Dual GeForce RTX 5060 White", mpn: "DUAL-RTX5060-O8G-WHITE" }, pages), null);
});

test("Intel: models that differ by one letter stay apart", () => {
  const key = (value, text) => `<div class="row-key"> ${value} <button></button></div><div class="row-value"> ${text} </div>`;
  const html = `<title>Intel® Core™ i7 processor 14700KF (33M Cache) - Product Specifications</title>${key("Total Cores", "20")}${key("Processor Base Power", "125 W")}${key("Maximum Turbo Power", "253 W")}${key("Sockets Supported", "FCLGA1700")}`;
  const page = intel.read(html);
  assert.deepEqual(page.specs, { cores: 20, basePowerW: 125, maxPowerW: 253, socket: "LGA1700", integratedGraphics: false });
  assert.equal(page.same({ name: "Intel Core i7-14700KF" }), true);
  assert.equal(page.same({ name: "Intel Core i7-14700K" }), false);
  assert.equal(intel.model("Intel Core Ultra 7 270K Plus"), "u7270kplus");
  assert.equal(intel.model("Intel Core Ultra 5 Processor 230F"), "u5230f");
});

test("a maker's value is recorded with its page, replaces a shop's value and never another maker's", () => {
  const model = { name: "Board B650E", sources: { shop: { url: "https://shop.example/1", checkedOn: "2026-01-01", kind: "store" }, list: { url: "https://maker.example/list", checkedOn: "2026-01-01" } }, specs: { dimmSlots: [2, "shop"], socket: ["AM5", "list"], chipset: ["B650E", "shop"], wifi: [true, null] } };
  const report = confirm(model, undefined, { dimmSlots: 4, socket: "AM4", chipset: "B650", wifi: true, maxMemoryGb: 256, sataPorts: undefined }, { url: "https://maker.example/p", checkedOn: "2026-12-31", key: "asus-page" });
  assert.deepEqual(model.specs, { dimmSlots: [4, "asus-page"], socket: ["AM5", "list"], chipset: ["B650E", "shop"], wifi: [true, "asus-page"], maxMemoryGb: [256, "asus-page"] });
  assert.deepEqual([report.confirmed, report.added, report.corrected.length, report.disputed.length], [1, 1, 1, 1]);
});

test("a field that stands at the version of a product is confirmed there", () => {
  const variant = { id: "a", specs: { cores: [24, "shop"], integratedGraphics: [true, "shop"] } };
  const model = { name: "CPU", sources: { shop: { url: "https://shop.example/1", checkedOn: "2026-01-01", kind: "store" } }, specs: {}, variants: [variant] };
  const report = confirm(model, variant, { cores: 24, integratedGraphics: false }, { url: "https://maker.example/p", checkedOn: "2026-12-31", key: "intel-page" });
  assert.deepEqual(variant.specs, { cores: [24, "intel-page"], integratedGraphics: [false, "intel-page"] });
  assert.deepEqual(report.corrected, ["CPU: integratedGraphics true -> false"]);
  assert.deepEqual(model.specs, {});
});

const lgRow = (title, text) => `<li><div class="cmp-text c-compare-selling__spec-name"><p>${title}</p></div><div class="cmp-text c-compare-selling__spec-desc"><p>${text}</p></div></li>`;
test("LG: the table of the exact model, in English and in German", () => {
  const html = `{"sku":"34GX90SA-W.AEK.EEUK.UK.C","mpn":"34GX90SA-W"}${lgRow("Size [Inch]", "34")}${lgRow("Resolution", "3440 x 1440")}${lgRow("Panel Type", "OLED")}${lgRow("Refresh Rate (Max.) [Hz]", "240")}${lgRow("Curvature", "800R")}`;
  const page = lg.read(html, "monitor", "/uk/monitors/gaming/34gx90sa-w/");
  assert.equal(page.same(), true);
  assert.deepEqual(page.specs, { sizeIn: 34, resolution: "3440x1440", refreshHz: 240, panel: "OLED", curved: true });
  assert.equal(lg.read(html, "monitor", "/uk/monitors/gaming/34gx90sb-w/").same(), false);
  const german = lg.read(`{"sku":"34UB67-B"}${lgRow("Bildschirmdiagonale", "86,36 cm / 34&#34;")}${lgRow("Native Auflösung", "2560 x 1080")}${lgRow("Krümmung", "Nein")}`, "monitor", "/de/monitore/ultrawide/34ub67-b/");
  assert.deepEqual(JSON.parse(JSON.stringify(german.specs)), { sizeIn: 34, resolution: "2560x1080", curved: false });
  // Two rates in one row: neither is chosen.
  assert.equal(lg.read(lgRow("Refresh Rate (Max.) [Hz]", "180 200 (O/C)"), "monitor", "/x/").specs.refreshHz, undefined);
});

test("LG: a model is matched by its whole code, never by a similar one", async () => {
  const loc = (path) => `<loc>https://www.lg.com${path}</loc>`;
  const pages = await lg.index({ page: async (path) => (path === "/uk/sitemap.xml" ? loc("/uk/monitors/gaming/27gp850-b/") + loc("/uk/monitors/gaming/27gp850-b-bundle/") + loc("/uk/monitors/gaming/") : path === "/de/sitemap.xml" ? loc("/de/monitore/gaming/27gp850-b/") : "") });
  assert.deepEqual([...pages], [["27gp850b", ["/uk/monitors/gaming/27gp850-b/", "/de/monitore/gaming/27gp850-b/"]]]);
  assert.equal(lg.find({ name: "LG UltraGear 27GP850-B" }, pages)?.length, 2);
  assert.equal(lg.find({ name: "LG UltraGear", mpn: "27GP850-W" }, pages), null);
  assert.equal(lg.find({ name: "LG UltraGear 27GP83B-B", mpn: "27GP850-B" }, pages), null);
});

test("\"QHD\" on a wide screen is not taken for 2560x1440", () => {
  assert.equal(titleSpecs("monitor", 'LG 34" UltraGear OLED WQHD 240Hz').resolution, undefined);
  assert.equal(titleSpecs("monitor", 'LG 34" 3440x1440 WQHD').resolution, "3440x1440");
  assert.equal(titleSpecs("monitor", 'LG 27" QHD 280Hz').resolution, "2560x1440");
});

test("a product without any fact is still read", () => {
  assert.equal(settled({ specs: {} }), false);
  assert.equal(settled({ specs: { sizeIn: { by: "maker" } } }), true);
  assert.equal(settled({ specs: { sizeIn: { by: "maker" }, panel: { by: "store" } } }), false);
});
