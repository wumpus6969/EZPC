// npm run check:data
import { readFile } from "node:fs/promises";
import { checkPriceRecord, indexOffers, validateCatalog } from "./lib/validate.mjs";

const read = async (name) => JSON.parse(await readFile(new URL(`../data/${name}.json`, import.meta.url), "utf8"));
const [catalog, { retailers }, prices] = await Promise.all([read("catalog"), read("retailers"), read("prices")]);
const errors = validateCatalog(catalog, retailers);
const offers = indexOffers(catalog);
for (const [id, record] of Object.entries(prices.offers)) {
  if (record.offerId !== id) errors.push(`price ${id}: key does not match offerId`);
  // Age is judged at display time, so validate against the moment of retrieval.
  const reasons = checkPriceRecord(record, { offers, retailers, now: Date.parse(record.fetchedAt) });
  errors.push(...reasons.map((reason) => `price ${id}: ${reason}`));
  if (retailers.find((retailer) => retailer.id === offers.get(id)?.offer.retailerId)?.authorization.status !== "approved") errors.push(`price ${id}: retailer is not authorised`);
}
const specs = catalog.products.flatMap((product) => Object.values(product.specs));
console.log(`${catalog.products.length} products, ${offers.size} offers, ${Object.keys(prices.offers).length} prices, ${specs.filter((spec) => spec.verifiedOn).length}/${specs.length} specifications verified`);
if (errors.length) {
  console.error(errors.join("\n"));
  process.exitCode = 1;
}
