import assert from "node:assert/strict";
import { test } from "node:test";
import { bestOffer } from "../../js/pricing.js";
import { recommendBuild } from "../../js/recommend.js";
import { createMatcher, nameKey, partNumber } from "../../scripts/lib/offers.mjs";
import { chip, doubtful, judge, report, shown } from "../../scripts/lib/quality.mjs";
import { readCatalog, readJson, readStore } from "../../scripts/lib/catalog.mjs";

const rules = { exchangeRates: {} };
const model = (id, name, specs = {}, extra = {}) => ({ id, manufacturer: "Maker", name, lifecycle: { status: "on-sale" }, sources: { s: { url: "https://example.com/", checkedOn: "2026-12-30", kind: "maker" } }, specs: Object.fromEntries(Object.entries(specs).map(([key, value]) => [key, [value, "s"]])), variants: [{ id, mpn: `MPN-${id}`, specs: {}, offers: [], ...extra }] });
const offer = (productId, retailerId, price, extra = {}) => ({ offerId: `${retailerId}-${productId}`, productId, retailerId, price, currency: "ILS", availability: "in-stock", condition: "new", ...extra });
const run = (category, models, offers, options = {}) => judge({ files: { [category]: { category, products: models } }, prices: { offers: Object.fromEntries(offers.map((item) => [item.offerId, item])) }, rules, ...options });

test("add-ons, used parts and company equipment are left out", () => {
  assert.equal(run("accessories", [model("a", "Lian Li Lancool 207 (dust filter)")], [offer("a", "x", 50), offer("a", "y", 50)]).get("a").state, "hide");
  assert.deepEqual(run("cpu", [model("a", "Intel Core i5-12400")], [offer("a", "x", 300, { condition: "used" })]).get("a").reasons, ["used-only"]);
  assert.equal(run("networking", [model("a", "Teltonika RUTX12"), model("b", "TP-Link Archer AX55")], [offer("a", "x", 900), offer("b", "x", 300)]).get("a").state, "hide");
  assert.equal(run("networking", [model("b", "TP-Link Archer AX55")], [offer("b", "x", 300)]).get("b").state, "show");
});

test("an old card stays when two shops still sell it, and an earlier platform is not old", () => {
  const cards = [model("a", "Gigabyte GT 1030 2GB")];
  assert.equal(run("gpu", cards, [offer("a", "x", 400)]).get("a").state, "hide");
  assert.equal(run("gpu", cards, [offer("a", "x", 400), offer("a", "y", 410)]).get("a").state, "show");
  // Without an offer it is not for sale anywhere, but someone may own it.
  assert.equal(run("gpu", cards, []).get("a").state, "show");
  for (const name of ["AMD Ryzen 5 5600X", "Intel Core i5-10400F", "Intel Core i5-11400"]) assert.equal(run("cpu", [model("a", name, { socket: "AM4" })], [offer("a", "x", 500)]).get("a").state, "show");
});

test("a processor is left out only when a newer one of its line, for the same socket, costs less", () => {
  const list = [model("old", "Intel Core i7-13700K", { socket: "LGA1700" }), model("new", "Intel Core i7-14700K", { socket: "LGA1700" })];
  assert.equal(run("cpu", list, [offer("old", "x", 1600), offer("new", "x", 1400)]).get("old").state, "hide");
  assert.equal(run("cpu", list, [offer("old", "x", 1200), offer("new", "x", 1400)]).get("old").state, "show");
  // The other one has no display output, so it does not replace this one.
  const blind = [model("old", "Intel Core i7-13700K", { socket: "LGA1700" }), model("new", "Intel Core i7-14700KF", { socket: "LGA1700" })];
  assert.equal(run("cpu", blind, [offer("old", "x", 1600), offer("new", "x", 1400)]).get("old").state, "show");
  const cache = [model("old", "AMD Ryzen 7 7800X3D", { socket: "AM5" }), model("new", "AMD Ryzen 7 9700X", { socket: "AM5" })];
  assert.equal(run("cpu", cache, [offer("old", "x", 1600), offer("new", "x", 1200)]).get("old").state, "show");
  assert.deepEqual(chip("Intel Core Ultra 7 265KF").line, "ultra 7");
});

test("a product returns by itself when its facts change, and a person's decision stays", () => {
  const list = [model("a", "Gigabyte RTX 3060 Gaming OC 12GB"), model("b", "Gigabyte RTX 5060 Gaming OC 8GB")];
  assert.equal(run("gpu", list, [offer("a", "x", 2600), offer("b", "x", 2500)]).get("a").state, "hide");
  assert.equal(run("gpu", list, [offer("a", "x", 1500), offer("b", "x", 2500)]).get("a").state, "show");
  const kept = run("gpu", list, [offer("a", "x", 1500), offer("b", "x", 2500)], { decisions: { a: { state: "hide", reason: "test", on: "2026-12-31" } } }).get("a");
  assert.deepEqual([kept.state, kept.reasons], ["hide", ["by-hand"]]);
});

test("a product that nobody can identify waits for a person", () => {
  const item = model("a", "Maker Tower Case", {}, { mpn: undefined });
  const verdicts = run("case", [item], [offer("a", "x", 300)]);
  assert.equal(verdicts.get("a").state, "review");
  const files = { case: { category: "case", products: [item] } };
  assert.equal(shown(files, verdicts).case.products.length, 0);
  assert.equal(files.case.products.length, 1); // The full catalogue is not touched.
  assert.equal(report(files, verdicts).left[0].id, "a");
});

test("one board under two part numbers, and shops that use the same words", () => {
  assert.equal(partNumber("Gigabyte", "GB760DS3HWIFI6EGEN5"), partNumber("Gigabyte", "B760 DS3H WF6E GEN5"));
  assert.notEqual(partNumber("Gigabyte", "GZ790D"), partNumber("Gigabyte", "Z790 D AX"));
  const name = (fullName) => nameKey({ category: "cooler", brand: "Antec", name: "", fullName });
  assert.equal(name("Antec F400 ARGB Black 205W 120mm"), name("Antec F400 Black ARGB 120 mm 205W"));
  assert.notEqual(name("Antec F400 ARGB Black 205W 120mm"), name("Antec F400 ARGB White 205W 120mm"));
  const files = { gpu: { category: "gpu", products: [{ ...model("a", "Gigabyte Radeon RX 9070 GAMING OC 16G"), manufacturer: "Gigabyte" }] } };
  const near = (fullName) => createMatcher(files).near({ category: "gpu", brand: "Gigabyte", name: fullName, fullName }).length;
  assert.equal(near("Gigabyte RX9070 GAMING OC 16GB PCIE 5.0"), 1);
  assert.equal(near("Gigabyte RTX 5080 WINDFORCE OC"), 0);
});

test("a price far below three other shops is held", () => {
  const list = (...amounts) => ({ offers: Object.fromEntries(amounts.map((price, index) => [`s${index}-a`, offer("a", `s${index}`, price)])) });
  assert.deepEqual([...doubtful(list(22929, 35321, 35350, 35370), {}).keys()], ["s0-a"]);
  assert.equal(doubtful(list(27000, 35321, 35350, 35370), {}).size, 0);
  assert.equal(doubtful(list(20000, 35321, 35350), {}).size, 0);
});

test("the shown catalogue still builds computers for every use and budget", async () => {
  const [files, home] = await Promise.all([readCatalog(), readJson("home")]);
  const store = await readStore({ now: Date.parse(home.newest) });
  const priceOf = (product) => bestOffer(product, store.rules)?.price ?? null;
  for (const use of ["office", "study", "gaming", "content", "workstation"]) for (const budget of [4000, 7000, 12000, 20000]) {
    const build = recommendBuild({ use, budget, ...(use === "gaming" ? { resolution: "1440p" } : {}) }, { products: store.products, priceOf });
    assert.ok(build.ok, `${use} ${budget}`);
    for (const part of Object.values(build.parts).filter(Boolean)) assert.equal(store.quality.get(part.id).state, "show");
  }
  const total = (list) => Object.values(list).reduce((sum, file) => sum + file.products.reduce((count, item) => count + item.variants.length, 0), 0);
  assert.equal(total(files), store.products.length + report(files, store.quality).left.length);
  const { products } = await readJson("quality-decisions");
  for (const [id, { state, reason, on }] of Object.entries(products)) assert.ok(["show", "hide", "review"].includes(state) && reason && on, id);
});
