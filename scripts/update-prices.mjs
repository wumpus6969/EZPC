// npm run update:prices
// Exit code: 0 all records valid, 1 nothing published, 2 no authorised source, 3 published with problems to review.
import { readFile, writeFile } from "node:fs/promises";
import { adapters } from "./lib/adapters.mjs";
import { runUpdate } from "./lib/update.mjs";

const file = (name) => new URL(`../data/${name}.json`, import.meta.url);
const read = async (name) => JSON.parse(await readFile(file(name), "utf8"));
const save = (name, value) => writeFile(file(name), `${JSON.stringify(value, null, 2)}\n`);

const [catalog, { retailers }, current] = await Promise.all([read("catalog"), read("retailers"), read("prices")]);
const result = await runUpdate({ catalog, retailers, current, adapters });

if (result.accepted) await save("prices", result.next);
for (const { retailer, error } of result.failures) console.error(`FAILED ${retailer}: ${error}`);
for (const { record, reasons } of result.quarantine) console.error(`QUARANTINED ${record?.offerId}: ${reasons.join("; ")}`);
console.log(result.status === "disabled" ? "No authorised price source is configured. Nothing was updated." : `${result.status}: ${result.accepted} published, ${result.quarantine.length} quarantined, ${result.failures.length} sources failed.`);
process.exitCode = { ok: 0, failed: 1, disabled: 2, partial: 3 }[result.status];
