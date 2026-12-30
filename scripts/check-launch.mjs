// npm run check:launch
// Fails while a public launch is blocked by something this repository can detect.
// Passing is not enough: docs/OWNER-ACTIONS.md lists the manual gates.
import { readFile } from "node:fs/promises";

const root = new URL("../", import.meta.url);
const read = (path) => readFile(new URL(path, root), "utf8");
const blockers = [];
for (const page of ["accessibility.html", "privacy.html", "terms.html"]) {
  for (const [, keys] of (await read(page)).matchAll(/data-owner-input="([^"]+)"/g)) blockers.push(`${page}: missing ${keys.split(" ").join(", ")}`);
}
const { retailers } = JSON.parse(await read("data/retailers.json"));
if (!retailers.some((retailer) => retailer.authorization.status === "approved")) blockers.push("data/retailers.json: no authorised price source");
const { products } = JSON.parse(await read("data/catalog.json"));
const parts = products.filter((product) => Object.keys(product.specs).length);
const verified = parts.filter((product) => Object.values(product.specs).every((spec) => spec.verifiedOn));
if (verified.length < parts.length) blockers.push(`data/catalog.json: ${parts.length - verified.length} of ${parts.length} parts have unverified specifications`);
const gates = JSON.parse(await read("docs/launch-gates.json"));
for (const gate of gates) if (!gate.confirmedOn || !gate.confirmedBy) blockers.push(`gate: ${gate.title}`);
console.log(blockers.length ? `Launch blocked:\n- ${blockers.join("\n- ")}` : "No automatic launch blockers found.");
process.exitCode = blockers.length ? 1 : 0;
