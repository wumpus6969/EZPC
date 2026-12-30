# EZPC

A static site for planning a PC build: a parts catalog, a builder that checks parts for conflicts, and links to retailer product pages. No accounts, payments, tracking or AI.

## Run it

Needs Node 22 or later. Opening `index.html` directly does not work, because the pages load JSON data.

```sh
npm ci
npm start            # http://127.0.0.1:4173
npm test             # data checks and unit tests
npm run test:e2e     # browser, accessibility and contrast tests
npm run check:launch # what still blocks a public launch
```

Run `npx playwright install chromium` once before the first browser test.

## Where things are

| Path | Content |
| --- | --- |
| `data/catalog.json` | Products, specifications and retailer links |
| `data/prices.json` | Validated prices by offer id. Empty until a retailer authorises a source |
| `data/retailers.json` | Retailers, allowed hosts and permission status |
| `data/cost-rules.json` | VAT, customs and exchange-rate rules with their source |
| `js/compat.js`, `js/pricing.js` | Compatibility and cost rules |
| `scripts/` | Data checks, price updates, preview server |
| `future/` | Tested code that is not connected to the site |
| `docs/` | [Architecture](docs/ARCHITECTURE.md), [operations](docs/OPERATIONS.md), [compliance](docs/COMPLIANCE.md), [owner actions](docs/OWNER-ACTIONS.md), [hosting](docs/HOSTING.md), [assets](docs/ASSETS.md) |

## Rules for changes

- Work through a pull request. Do not push to `main`.
- Never add a price, discount or "verified" mark without a source and a date.
- Never build page content from HTML strings. Use `h()` in `js/dom.js`.
- Never commit keys or passwords. Report a security problem as described in [SECURITY.md](SECURITY.md).
