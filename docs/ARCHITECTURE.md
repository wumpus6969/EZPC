# Architecture

Static HTML, CSS and ES modules. The browser loads the catalog, retailers, prices and cost rules as JSON, and builds the page with DOM calls. There is no server code, database or sign-in.

## Data

- **Product:** `id`, `category`, `manufacturer`, `name`, `mpn` (null until confirmed), `summary`, `description`, `manufacturerUrl`, `specs`, `offers`.
- **Specification:** `value`, `source`, `verifiedOn`. It counts as verified only with a date and an `https` source URL.
- **Offer:** `id` (`retailer-item`), `retailerId`, `retailerItemId`, `url`, optional `variant`.
- **Price record** (key: offer id): `offerId`, `productId`, `retailerItemId`, `price`, `currency`, `availability` (`in-stock`, `out-of-stock`, `unknown`), `shipping` (`{amount, currency}` or null), `vatIncluded` (true, false or null), `source`, `fetchedAt`. A `previous` price is added by hand only, with `offerId`, `price`, `currency`, `source`, `method` and `observedAt`.

Do not change a product or offer id once published.

To verify a specification, open the manufacturer's page for the exact model, then set `source` to that URL and `verifiedOn` to the date. A name match is not verification.

## Price updates

`npm run update:prices` runs an adapter only when the retailer has `authorization.status: "approved"` with evidence. Records that fail a check, or move more than 35%, are listed in the log and not published. The last valid record stays and is marked stale after 24 hours (`freshnessHours`).

| Exit code | Meaning |
| --- | --- |
| 0 | All records valid |
| 1 | Nothing published |
| 2 | No authorised source |
| 3 | Published, with records to review |

The workflow is manual and opens a pull request.

To add a retailer: get written permission or API terms, record it in `data/retailers.json`, write an adapter in `scripts/lib/adapters.mjs` that uses `safeFetch`, and test it against saved responses.

## Compatibility

`js/compat.js` returns `compatible`, `incompatible`, `unverified` or `missing` for each check. A build is `compatible` only when every required part is chosen and every check used verified facts. The 30% power margin is an EZPC choice, not a manufacturer figure.

The catalog does not yet hold BIOS support lists, card and case dimensions, M.2 slots, power connectors or CPU coolers. Those checks exist and report missing information.

## Security

- Text is always inserted as text nodes. Links must be `https` on the retailer's listed host.
- The page policy allows scripts, styles, images and data only from the site itself. `frame-ancestors` needs a response header; see `docs/hosting/_headers`.
- `scripts/lib/safe-fetch.mjs` blocks other hosts, unsafe redirects, private addresses, long waits, large responses and unexpected content types.

## AI

There is none. `future/ai-contract.mjs` is the gate a later assistant must pass: catalog ids only, passes the compatibility rules, stays within budget. Before connecting a provider, the project needs a server, a key held only there, rate and spend limits, a privacy review, an "AI-generated" label and owner approval.
