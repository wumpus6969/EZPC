# Catalogue quality

`scripts/lib/quality.mjs` decides which products the public site and the assistant work with. It is a set of plain rules on
stored facts. It uses no network and no language model, and it runs again each time the data is read: in every price update,
in `npm run build` and on the server. So a product returns by itself when its facts change, and a price update cannot bring
back a product that a rule or a person left out.

Nothing is deleted. `data/catalog/` and `data/prices.json` keep every product and offer, and the shops go on being read.

## Order of the checks

1. **Import** (`scripts/scan.mjs`): the shop is allowed and enabled, the link is on its own host, the price is in the range
   of its category, and the name is the product itself, not something made for it (`otherThing` in `scripts/lib/shop-item.mjs`).
2. **Identity** (`scripts/lib/offers.mjs`): shop item, barcode, part number, exact model. A different memory, storage, chip or
   version is never joined. A price far from the other shops, or a sudden change, waits for a person.
3. **The same product in several shops**: a new product needs two shops with one part number, or with the same words at a
   similar price. When the catalogue may already have it, the run lists the pair and adds nothing.
4. **Relevance** (`judge`): the rules below.
5. **Price and stock**: only a price read in the last 24 hours is shown as a price. Out of stock and broken links are not offered.
   An offer under 70% of what three or more other shops ask is held (`doubtful`) until the prices agree.

## What is left out

| Reason | Rule |
|---|---|
| `accessory` | Lighting, filters, brackets and displays for a case |
| `not-the-product` | A cover, a stand, a licence, a bundle or a spare part inside a product category |
| `used-only` | Every offer is for a used item |
| `business` | Routers, screens, storage and power supplies made for companies and server rooms |
| `old` | One shop only, and too old for a new purchase: Intel 2nd to 9th generation, GT and GTX cards, phones without apps |
| `better-for-less` | One shop only, and a newer processor of the same line and socket costs less, or a current card of the same class costs about the same |
| `unclear-model` | One shop only, and no part number, barcode or number in the name. Waits for a person (`review`) |
| `by-hand` | A person decided |

AM4, LGA1200 and DDR4 parts are not old: people upgrade with them. A model that two shops sell is never left out for its age.

Each product that is on sale also has a group: **A** several shops, a computer part, a phone or a popular product;
**B** one shop, where another offer is wanted; **C** left out.

## Settle a case by hand

`data/quality-decisions.json`:

- `products`: `"<id>": { "state": "show" | "hide" | "review", "reason": "…", "on": "2026-12-31" }` wins over every rule.
- `names`: what a shop calls a product → its id, or `new`. The run prints the pairs that wait.
- `merged`: the old id of a duplicate → the product that replaced it. Old links go on working.

A low price or a single shop is never a reason to leave a product out. On 31 December 2026 the 361 keyboards, mice and headphones below ₪200 with one shop were read one by one: 309 stay and 52 are left out (the same model and colour listed twice, football editions of the same mouse, call-centre headsets, no recognisable model, or an older model that costs as much as its successor).

## Facts confirmed by the maker

`node scripts/verify-specs.mjs` compares products with the official page of the exact model (ASUS, Intel), and runs every Sunday for products that still have unconfirmed facts. It records the page and the date, corrects a shop's value, never replaces another maker's value, and leaves out whatever the page does not say. A maker joins through a file in `scripts/makers/`. These makers refuse automated reading, so they are not read: Gigabyte, MSI, Corsair, Kingston, Noctua, G.Skill (31 December 2026).

## Files

- `data/quality.json`: the counts and every product that is left out, with the reason. Written by the build. The counts are also in the summary of each run.
- `data/archive.json`: full records that were taken out of the catalogue, with their offers and the reason. To bring one back, move `product` to its catalogue file and `offers` to `prices.json`.

These files are kept in the repository and are not published on the site (`_config.yml`).
