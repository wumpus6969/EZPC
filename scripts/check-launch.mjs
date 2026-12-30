// npm run check:launch
// Fails while a public launch is blocked by something this repository can detect.
// Passing is not enough: docs/OWNER-ACTIONS.md lists the manual gates.
import { readFile } from "node:fs/promises";
import { verifiedShare } from "../js/store-core.js";
import { readStore } from "./lib/catalog.mjs";

const read = (path) => readFile(new URL(`../${path}`, import.meta.url), "utf8");
const blockers = [];
for (const page of ["contact", "accessibility", "privacy", "terms"]) for (const [, keys] of (await read(`${page}/index.html`)).matchAll(/data-owner-input="([^"]+)"/g)) blockers.push(`${page}: missing ${keys.split(" ").join(", ")}`);
const { products, retailers } = await readStore();
if (!retailers.some((retailer) => retailer.enabled)) blockers.push("no retailer has authorised a price source");
const fresh = products.filter((product) => product.offers.some((offer) => offer.price.state === "fresh")).length;
if (fresh < products.length / 2) blockers.push(`only ${fresh} of ${products.length} products have a current price`);
const share = products.map(verifiedShare).reduce((sum, item) => ({ verified: sum.verified + item.verified, total: sum.total + item.total }));
if (share.verified < share.total * 0.9) blockers.push(`${share.verified} of ${share.total} specifications are verified against a maker; 90% is the target`);
for (const gate of JSON.parse(await read("docs/launch-gates.json"))) if (!gate.confirmedOn || !gate.confirmedBy) blockers.push(`gate: ${gate.title}`);
console.log(blockers.length ? `Launch blocked:\n- ${blockers.join("\n- ")}` : "No automatic launch blockers found.");
process.exitCode = blockers.length ? 1 : 0;
