// Reads the representative exchange rates of the Bank of Israel into data/cost-rules.json.
import { readJson, writeJson } from "./lib/catalog.mjs";
import { safeFetch } from "./lib/safe-fetch.mjs";

export const SOURCE = "https://www.boi.org.il/PublicApi/GetExchangeRates?asXml=false";
export function readRates(body, previous) {
  const rates = Object.fromEntries(body.exchangeRates.filter((rate) => ["USD", "EUR", "GBP"].includes(rate.key)).map((rate) => [rate.key, rate]));
  if (Object.keys(rates).length !== 3) throw new Error("a currency is missing");
  const perUnit = Object.fromEntries(Object.entries(rates).map(([key, rate]) => [key, rate.currentExchangeRate / rate.unit]));
  for (const [key, value] of Object.entries(perUnit)) {
    if (!(value > 1 && value < 10)) throw new Error(`${key} rate is not plausible`);
    const before = previous?.perUnit?.[key];
    if (before && Math.abs(value - before) / before > 0.15) throw new Error(`${key} moved by more than 15%`);
  }
  return { base: "ILS", perUnit, source: SOURCE, asOf: rates.USD.lastUpdate };
}
if (import.meta.main ?? process.argv[1]?.endsWith("update-rates.mjs")) {
  const rules = await readJson("cost-rules");
  const body = JSON.parse(await safeFetch(SOURCE, { allowedHosts: ["www.boi.org.il", "boi.org.il"], contentTypes: ["application/json"] }));
  rules.exchangeRates = readRates(body, rules.exchangeRates);
  await writeJson("cost-rules", rules);
  console.log(`Rates of ${rules.exchangeRates.asOf}`);
}
