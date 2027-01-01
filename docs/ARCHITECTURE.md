# Architecture

A static site in Hebrew (`/`) and English (`/en/`): generated HTML pages, ES modules and JSON data. An optional Node server adds response headers, a dashboard, scheduled price updates and the assistant.

## Data

`retailer → adapter → checks → matching → data/ → build → data/shop/, search index, home page data and HTML`

The browser reads only the small files that the build makes. A page loads the categories it shows, and the full catalogue only when it needs a model that no shop sells.

- **Model** (`data/catalog/<category>.json`): `id`, `manufacturer`, `name`, `sources`, `specs`, `variants`. A specification is `[value, source key]`; no key means not verified. A source with `kind: "store"` was stated by a shop and does not count as verified.
- **Variant:** what a person buys: storage, colour, part number (`mpn`), barcode (`gtin`), link-only offers.
- **Offer** (`data/prices.json`): price, currency, availability, condition, shipping, warranty as written, time and source. A value the shop did not state is `unknown` or null.
- **History** (`data/price-history.json`): one point per observed change. Nothing is back-filled.
- **Status** (`data/status.json`): last scan per retailer: attempted, read, published, held, rejected, failed.
- `data/link-status.json`: the last check that each shop link still leads to the same product.
- `data/quarantine.json`: products removed because they could not be confirmed. `data/cost-rules.json`: exchange rates and import rules with their source.

Do not change a product or offer id once published. After changing data or `content/`, run `npm run build` and commit the generated pages.

To verify a specification, open the maker's page for the exact model and add it to `sources` with the date. A name match is not verification.

## Prices

A price is current for 24 hours. Lists show only products with a current price. An older price is shown on the product page as seen on a date and is left out of sorting, budgets and comparison; after 14 days it is not shown. "Lowest" needs current prices and full costs from at least two shops. Import VAT and customs stay unknown until an official source is entered in `cost-rules.json`.

## Engines

- `js/compat.js` returns `compatible`, `incompatible`, `unverified` or `missing` for each check. A build is compatible only when every part is chosen and every fact used was verified. The 30% power margin is an EZPC choice.
- `js/recommend.js` picks the strongest build that fits the budget at current prices. Parts are ordered by model line, which is an EZPC choice and not a benchmark. It never returns a known conflict.
- `js/understand.js` reads Hebrew and English requests with fixed rules. See [ASSISTANT.md](ASSISTANT.md) for the optional model.

**3D view** (`js/scene/`): an extra on the builder page, loaded only when opened. `layout.js` turns known facts into sizes and positions and marks every size that is only typical. `looks.js` holds rules by maker and product line: shape, fans, colours, lights. An unknown product gets a plain look. `models.js` draws the parts from the sizes and the look, with the materials and tools of `kit.js`. It is a drawing of the product line, not an exact model of each product. `official.js` replaces a drawing with a licensed maker file when one is registered. `view.js` draws, moves the camera and lists the parts as normal buttons. It never decides whether parts fit: conflicts come from `js/compat.js`.

*One model for many products:* `shape.js` gives every product a model key from its outline and sizes only. Products with one key share one drawing; colour, lettering and lights are finishes. `node scripts/models-3d.mjs --list` writes `docs/models-3d.csv`: the model and the accuracy level of each product. Levels: official, checked (compared with the maker's pictures), line, approximate, plain. The page shows the level. Outer sizes come from `data/shapes.json`, and what was seen on a maker's pictures is in `details.js`. Do not put either into `looks.js`: the product pictures of the site are bound to what `look()` returns, and a change there loses them.

*Picture:* `picture.js`. While something moves, one frame is drawn at a time. When the view rests, up to some dozens of frames with slightly moved lamps and camera are added up, which gives soft shadows, contact shadows and smooth edges. Saver mode draws directly, without this and without `post.js`. Automatic mode starts from the device, and goes down when frames take too long. Nothing is drawn when nothing changes or the view is off the screen. Only a changed part is built again.

**Processor and board:** the board's own list decides. Without it, the maker's families; without them, the platform table in `js/compat.js`, which can say "not supported" or "ask about the BIOS" but never "compatible".

## Languages

`js/strings.he.js` and `js/strings.en.js` hold the same keys; a test compares them. Long texts are in `content/`, one file per language. Colours, states and units are stored as codes and translated when shown.

## Security

- Text from data is inserted as text nodes with `h()`. Links must be `https` on the shop's listed host.
- The page policy allows files from the site only. `frame-ancestors` needs a response header.
- `scripts/lib/polite-fetch.mjs` reads shop pages; `scripts/lib/safe-fetch.mjs` reads APIs and feeds and blocks other hosts, private addresses and large or slow responses.
