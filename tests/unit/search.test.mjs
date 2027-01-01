import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { test } from "node:test";
import { BUILD_SLOTS, CATEGORIES, filtersOf } from "../../js/categories.js";
import { apply, driveKind, facets, readState, sortProducts, writeState } from "../../js/filters.js";
import { formatSpec } from "../../js/format.js";
import { indexEntries, search } from "../../js/search.js";
import { priceOf, store } from "./helpers.mjs";

const index = indexEntries(JSON.parse(await readFile(new URL("../../data/search-index.json", import.meta.url), "utf8")));
for (const [query, pattern, category] of [
  ["9800x3d", /9800X3D/], ["9800 X3D", /9800X3D/], ["x3d 7800 ryzen", /7800X3D/], ["רייזן 9800x3d", /9800X3D/], ["ryzn 9600x", /9600X/],
  ["אייפון 17 פרו", /iPhone 17 Pro/], ["איפון", /iPhone/], ["כרטיס מסך 5060", /5060/, "gpu"], ["rtx5070ti", /5070 Ti/i], ["לוח אם b650", /B650/, "motherboard"],
  ["ספק כוח 750", /750/, "psu"], ["מסך 27", /./, "monitor"], ["CP-9020307", /./, "psu"], ["samsng", /Samsung/i], ["מקלדת", /./, "keyboards"], ["מסך 4k", /./, "monitor"],
  ["ספק כוח 750 וואט", /750/, "psu"], ["750W power supply", /750/, "psu"], ["27 inch monitor", /27/, "monitor"], ["מסך 27 אינץ'", /27/, "monitor"], ["graphics card 5060", /5060/, "gpu"], ["מסך 144 הרץ", /144/, "monitor"],
]) test(`search: ${query}`, () => {
  const [first] = search(index, query);
  assert.ok(first, "no result");
  assert.match(`${first.name}`, pattern);
  if (category) assert.equal(first.category, category);
});
test("a different model number is not a typing mistake", () => {
  assert.equal(search(index, "9801x3d").length, 0);
  assert.equal(search(index, "zzzzqqq").length, 0);
  assert.equal(search(index, "   ").length, 0);
});
test("a unit that is written out finds the same products as its sign", () => {
  const names = (query) => search(index, query).map(({ id }) => id).sort();
  for (const [long, short] of [["27 inch monitor", "monitor 27"], ["מסך 27 אינץ'", "מסך 27"], ["ספק כוח 750 וואט", "psu 750W"], ["750 watt power supply", "psu 750W"]]) assert.deepEqual(names(long), names(short), long);
});
test("filters: state survives the address, counts match results, bad values are ignored", () => {
  const definition = CATEGORIES.monitor;
  const products = store.products.filter((product) => product.category === "monitor");
  const find = (list, query) => search(list.map((product) => Object.assign(product, { text: product.name })), query);
  const state = readState(new URLSearchParams("brand=ASUS&sort=name&page=2&brand=%3Cscript%3E"), definition);
  assert.deepEqual(readState(writeState(state), definition), state);
  assert.ok(apply(products, readState(new URLSearchParams("brand=ASUS"), definition), definition, { searchFn: find }).every((product) => product.manufacturer === "ASUS"));
  const brands = facets(products, readState(new URLSearchParams(), definition), definition, find).find((group) => group.key === "brand");
  for (const { value, count } of brands.options) assert.equal(count, products.filter((product) => product.manufacturer === value).length);
});
test("every part of a build can be filtered by facts of its own, and a chosen option stays when the list gets shorter", () => {
  for (const slot of BUILD_SLOTS) {
    const definition = filtersOf(slot);
    const own = store.products.filter((product) => product.category === slot && priceOf(product) !== null);
    const groups = facets(own, readState(new URLSearchParams(), definition), definition, null, priceOf);
    assert.ok(groups.filter(({ key }) => !["brand", "store"].includes(key)).length >= 3, slot);
    for (const { key, options = [] } of groups) for (const { value, count } of options) {
      const state = readState(new URLSearchParams([[key, value]]), definition);
      assert.equal(apply(own, state, definition, { priceOf }).length, count, `${slot} ${key} ${value}`);
    }
  }
  const definition = filtersOf("storage");
  const drives = store.products.filter((product) => product.category === "storage");
  const state = readState(new URLSearchParams("driveKind=HDD"), definition);
  const group = facets(drives.filter((drive) => driveKind(drive) === "SSD"), state, definition, null, priceOf, drives).find(({ key }) => key === "driveKind");
  assert.equal(group.options.find(({ value }) => value === "HDD").count, 0);
});
test("the kind of a drive is known only from its facts or its name", () => {
  const drive = (name, specs = {}) => driveKind({ name, specs: Object.fromEntries(Object.entries(specs).map(([key, value]) => [key, { value }])) });
  assert.equal(drive("Kingston A400", { placement: '2.5"', interface: "SATA" }), undefined);
  assert.equal(drive("Lexar SSD NQ100", { placement: '2.5"', interface: "SATA" }), "SSD");
  assert.equal(drive("Samsung 990 PRO", { placement: "M.2" }), "SSD");
  assert.equal(drive("Toshiba N300", { placement: '3.5"' }), "HDD");
  assert.equal(drive("Seagate Skyhawk 7200rpm"), "HDD");
});
test("products without a price come last when sorting by price", () => {
  const list = [{ id: "a", name: "a" }, { id: "b", name: "b" }, { id: "c", name: "c" }];
  const price = { b: 5, c: 3 };
  assert.deepEqual(sortProducts(list, "price-asc", CATEGORIES.cpu, (item) => price[item.id] ?? null).map((item) => item.id), ["c", "b", "a"]);
  assert.deepEqual(sortProducts(list, "price-desc", CATEGORIES.cpu, (item) => price[item.id] ?? null).map((item) => item.id), ["b", "c", "a"]);
});
test("every published specification can be shown", () => { for (const product of store.products) for (const [key, spec] of Object.entries(product.specs)) assert.ok(formatSpec(key, spec.value), `${product.id} ${key}`); });
test("an exact model comes before its stronger relatives, and more shops break a tie", () => {
  const entries = [["Gigabyte GeForce RTX 5070 Ti AERO", 6], ["MSI GeForce RTX 5070 Shadow", 1], ["Palit GeForce RTX 5070 Infinity", 4]].map(([text, shops]) => ({ text, category: "gpu", shops }));
  assert.deepEqual(search(entries, "rtx 5070").map((entry) => entry.shops), [4, 1, 6]);
  assert.equal(search(entries, "rtx 5070 ti")[0].shops, 6);
});

test("a word that is spelled right is not taken for a mistake", () => {
  const items = indexEntries({ items: [["a", "phone", "Apple iPhone 17 256GB", "Apple", "", 1], ["b", "phone", "Samsung Galaxy S26", "Samsung", "", 1]] });
  assert.deepEqual(search(items, "iphone").map(({ id }) => id), ["a"]);
  assert.deepEqual(search(items, "iphnoe").map(({ id }) => id), ["a"], "a mistake is still forgiven");
});
