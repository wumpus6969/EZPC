# Architecture

A static Hebrew site: generated HTML pages, ES modules and JSON data. An optional Node server adds response headers, a dashboard and the assistant.

## Data

`retailer → adapter → checks → matching → data/ → generated pages`

- **Model** (`data/catalog/<category>.json`): `id`, `manufacturer`, `name`, `sources`, `specs`, `variants`. A specification is `[value, source key]`; no key means not verified. A source with `kind: "store"` was stated by a shop and does not count as verified.
- **Variant:** what a person buys: storage, colour, part number (`mpn`), barcode (`gtin`), link-only offers.
- **Offer** (`data/prices.json`): price, currency, availability, condition, shipping, warranty as written, time and source. A value the shop did not state is `unknown` or null.
- **History** (`data/price-history.json`): one point per observed change. Nothing is back-filled.
- **Status** (`data/status.json`): last scan per retailer: attempted, read, published, held, rejected, failed.
- `data/quarantine.json`: products removed because they could not be confirmed. `data/cost-rules.json`: exchange rates and import rules with their source.

Do not change a product or offer id once published. After changing data or `content/`, run `npm run build` and commit the generated pages.

To verify a specification, open the maker's page for the exact model and add it to `sources` with the date. A name match is not verification.

## Prices

A price is current for 24 hours. Then it is shown as seen on a date and is left out of sorting, budgets and comparison. After 14 days cards stop showing it. "Lowest" needs current prices and full costs from at least two shops. Import VAT and customs stay unknown until an official source is entered in `cost-rules.json`.

## Engines

- `js/compat.js` returns `compatible`, `incompatible`, `unverified` or `missing` for each check. A build is compatible only when every part is chosen and every fact used was verified. The 30% power margin is an EZPC choice.
- `js/recommend.js` picks from an EZPC order of preference. It is not a benchmark. It never returns a known conflict.
- `js/understand.js` reads Hebrew requests with fixed rules. See [ASSISTANT.md](ASSISTANT.md) for the optional model.

## Security

- Text from data is inserted as text nodes with `h()`. Links must be `https` on the shop's listed host.
- The page policy allows files from the site only. `frame-ancestors` needs a response header.
- `scripts/lib/polite-fetch.mjs` reads shop pages; `scripts/lib/safe-fetch.mjs` reads APIs and feeds and blocks other hosts, private addresses and large or slow responses.
