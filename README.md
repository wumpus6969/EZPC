# EZPC

A site in Hebrew and English for choosing computer hardware, laptops and phones: shop prices with direct links, a catalogue with sourced specifications, PC builder with compatibility checks, comparison, recommendations and guides. No accounts, payments or tracking.

## Run it

Needs Node 22 or later.

```sh
npm ci
npm start             # http://127.0.0.1:4173, dashboard at /admin/
npm run build         # rewrite the HTML pages after changing data/, content/ or strings
npm test              # data, generated pages and unit tests
npm run test:e2e      # browser and accessibility tests
npm run scan          # read the connected shops
npm run check:offers  # check that shop links lead to the right product
npm run check:launch  # what still blocks a public launch
```

Once, before the tests: `npm ci --prefix server` and `npx playwright install chromium`.

## Where things are

| Path | Content |
| --- | --- |
| `data/` | Catalog, prices, history, retailers, rules and scan status |
| `js/` | Browser code. `strings.he.js` and `strings.en.js` hold all interface text, `pages/` one script per page |
| `content/` | Guides and legal pages |
| `scripts/` | Page generator, retailer adapters, scans and checks |
| `server/` | Optional server: headers, dashboard, price updates, assistant |
| `docs/` | [Architecture](docs/ARCHITECTURE.md), [retailers](docs/RETAILERS.md), [catalogue quality](docs/CATALOG-QUALITY.md), [operations](docs/OPERATIONS.md), [hosting](docs/HOSTING.md), [assistant](docs/ASSISTANT.md), [owner actions](docs/OWNER-ACTIONS.md), [compliance](docs/COMPLIANCE.md), [assets](docs/ASSETS.md) |

## Rules for changes

- Work through a pull request. Do not push to `main`.
- Do not edit generated `.html` files. Change the source and run `npm run build`.
- Never add a price, specification or "verified" mark without a source and a date.
- Never commit keys or passwords. Report a security problem as described in [SECURITY.md](SECURITY.md).
