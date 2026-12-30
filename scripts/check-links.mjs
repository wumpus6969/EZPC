// npm run check:links [-- --limit 40]. Opens manufacturer pages, the sources of our specifications, and
// reports the ones that are gone. Shops are not included: they are read only with their permission.
import { readCatalog } from "./lib/catalog.mjs";

const limit = Number(process.argv[process.argv.indexOf("--limit") + 1]) || 40;
const sources = [...new Set(Object.values(await readCatalog()).flatMap((file) => file.products.flatMap((model) => Object.values(model.sources).filter((source) => source.kind !== "store").map((source) => source.url))))].sort();
// A different part of the list each week, so all of it is covered over time.
const start = (Math.floor(Date.now() / 604_800_000) * limit) % Math.max(1, sources.length);
const chosen = [...sources, ...sources].slice(start, start + Math.min(limit, sources.length));
const gone = [];
const unknown = [];
for (const url of chosen) {
  try {
    const response = await fetch(url, { headers: { "user-agent": "EZPCBot/1.0 (+https://ezpc.co.il/methodology/; weekly link check)" }, signal: AbortSignal.timeout(20_000) });
    await response.body?.cancel();
    if ([404, 410].includes(response.status)) gone.push(url);
    else if (!response.ok) unknown.push(`${url} (HTTP ${response.status})`);
  } catch (error) {
    unknown.push(`${url} (${error.name})`);
  }
  await new Promise((resolve) => setTimeout(resolve, 1000));
}
console.log(`${chosen.length} of ${sources.length} pages checked: ${chosen.length - gone.length - unknown.length} open, ${gone.length} gone, ${unknown.length} could not be checked.`);
if (unknown.length) console.log(`Not checked:\n${unknown.join("\n")}`);
if (gone.length) { console.error(`Gone:\n${gone.join("\n")}`); process.exitCode = 1; }
else if (unknown.length === chosen.length) { console.error("No page could be checked."); process.exitCode = 1; }
