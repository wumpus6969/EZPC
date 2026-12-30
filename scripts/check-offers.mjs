// npm run check:offers [-- --limit 150] [--retailer id]
// Opens product pages of permitted shops, one page at a time in each shop, and checks that each link still leads to the same
// product. The offers checked longest ago come first, so every link is covered in turn. An offer whose page is
// gone or shows another product leaves the site until a later check finds it again. Exit codes: 0 · 1 failed · 3 problems found
import { parseArgs } from "node:util";
import { readJson, writeJson } from "./lib/catalog.mjs";
import { openRetailer } from "./lib/polite-fetch.mjs";
import { shopWide } from "./lib/offers.mjs";
import { ADAPTERS } from "./retailers/index.mjs";

const { values: options } = parseArgs({ options: { limit: { type: "string" }, retailer: { type: "string" } } });
const limit = Number(options.limit) || 150;
const [{ retailers }, prices, links] = await Promise.all([readJson("retailers"), readJson("prices"), readJson("link-status", { schemaVersion: 1, offers: {} })]);
let failed = 0;
let bad = 0;
await Promise.all(retailers.filter((item) => item.enabled && ADAPTERS[item.adapter]?.identify && (!options.retailer || item.id === options.retailer)).map(async (retailer) => {
  const checkedAt = (offer) => links.offers[offer.offerId]?.at ?? "";
  const offers = Object.values(prices.offers).filter((offer) => offer.retailerId === retailer.id && (!offer.missingSince || links.offers[offer.offerId]?.ok === false)).sort((a, b) => checkedAt(a).localeCompare(checkedAt(b))).slice(0, limit);
  const count = { open: 0, bad: 0, unknown: 0 };
  const gone = [];
  try {
    const site = await openRetailer(retailer.hosts[0]);
    for (const offer of offers) {
      const at = new Date().toISOString();
      let reason;
      try {
        const { pathname } = new URL(offer.url);
        const found = ADAPTERS[retailer.adapter].identify(await site.page(pathname), offer.url, retailer.source);
        reason = found === offer.itemId ? null : found ? `another product: ${found}` : "no product on the page";
      } catch (error) {
        if (error.name === "RefusedError") throw error;
        reason = /HTTP (404|410|30\d)/.exec(error.message)?.[0] ?? null;
        if (!reason) { count.unknown += 1; continue; } // A slow or broken answer says nothing about the link.
      }
      if (reason) { count.bad += 1; gone.push([offer.offerId, at, reason]); continue; }
      links.offers[offer.offerId] = { at, ok: true };
      count.open += 1;
      delete prices.offers[offer.offerId].missingSince;
    }
    // Most links of a shop do not break in one day. When it looks that way, the shop is down or changed, and nothing is hidden.
    if (shopWide(count)) throw new Error(`${count.bad} of ${count.bad + count.open} links look broken at once. Nothing was changed; check the shop.`);
    for (const [id, at, reason] of gone) { links.offers[id] = { at, ok: false, reason }; prices.offers[id].missingSince ??= at; }
  } catch (error) {
    failed += 1;
    console.error(`${retailer.id}: ${error.message}`);
  }
  bad += count.bad;
  console.log(`${retailer.id}: ${count.open} open and the same product, ${count.bad} gone or another product, ${count.unknown} could not be checked.`);
}));
for (const id of Object.keys(links.offers)) if (!prices.offers[id]) delete links.offers[id];
links.generatedAt = new Date().toISOString();
await writeJson("link-status", links);
await writeJson("prices", prices);
process.exitCode = failed ? 1 : bad ? 3 : 0;
