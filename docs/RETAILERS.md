# Retailers

Checked 30 December 2026, well-known shops again on 1 January 2027. **Thirteen shops are connected.** The dashboard and `data/status.json` show how many offers each has.

GamingPC and CServ sent a product file and approved in writing that its data is shown. No other shop below gave written approval. They are read because `robots.txt` allows the pages and we found no restriction in their terms. Tell each one and ask for approval; remove a shop when it asks (`"enabled": false`).

| Connected shop | Source that is read | Adapter |
| --- | --- | --- |
| [1PC](https://1pc.co.il) | Category and product pages under `/web/`. [Terms](https://1pc.co.il/web/page/shipping#terms) | `onepc.mjs` |
| [אבי סופר](https://www.soferavi.co.il) | Category and product pages, without `/shop/`. [Terms](https://www.soferavi.co.il/תקנון/) | `avisofer.mjs` |
| NVD, דיגיטל האוס, KobiPC | WooCommerce Store API, public and [documented](https://github.com/woocommerce/woocommerce/tree/trunk/docs/apis/store-api) | `woo.mjs` |
| אי.סי מחשבים אילת | The same. The list price has no VAT, so 18% is added, as on the shop's own pages. Delivery is ₪70 | `woo.mjs` |
| NEXUS, Future Rigs, Mobile Point | Sitemap, then the schema.org data of each product page | `jsonld.mjs` |
| [DotPC](https://dotpc.co.il) | The same. The listed price is for cash or a bank transfer, so 2.5% is added, as the shop's own page does for a credit card (`cardFee`). We found no terms on the site. Delivery is ₪50, free above ₪3,999 | `jsonld.mjs` |
| GamingPC, CServ | A product file from the shop, in stock only. Its address is private: secrets `FEED_GAMINGPC` and `FEED_CSERV`. The two files hold the same products and prices, so the shops count as one (`samePricesAs`) | `feed.mjs`, `byPartNumber` |
| BAR Digital | Category pages, then the part number on the product page | `modulus.mjs` |

DigitalPhone also has a public Store API, but every price in it is empty, so it is off.

| Not connected | What we found | Code | Needed to connect |
| --- | --- | --- | --- |
| TechTalk, LabTop | `robots.txt` and the terms allow reading. Since 30 December 2026 both answer the price job with 403, so they are turned off. | Written and used live before the refusal (`woo.mjs`, `jsonld.mjs`) | The shop allows EZPCBot, or sends a feed. Then `status` in `data/retailer-access.json` and `enabled` go back |
| BUG | `robots.txt` and [llms.txt](https://www.bug.co.il/llms.txt) allow reading. It answered with a browser challenge on 30 December 2026, with normal pages on 1 January 2027, and then refused the price job with 403 the same evening, so it is turned off. | Written and tried on a copy (`bug.mjs`) | Access for the scanner or a feed |
| KSP | `robots.txt` allows the catalog. Pages return 403 to automated visits. An [affiliate program](https://ksp.co.il/affiliate/) exists; joining is by a form and needs approval. | Feed adapter, not run live. Affiliate links are ready (below) | Join the program, then ask for a feed or access |
| Ivory | Terms 2.1.1 to 2.1.3, 2.1.7, 12.1 and 15.3 forbid crawlers, copying, commercial use and building a database. | Feed adapter, not run live | Written consent or a feed |
| TMS (wellcom.co.il leads to this shop) | Terms 9 forbid copying or using content without written consent. | Feed adapter, not run live | Written consent or a feed |
| Plonter | Every automated visit is blocked, `robots.txt` included. | Feed adapter, not run live | Written access or a feed |
| StartPC | No current, dated price list on the site. | Feed adapter, not run live | A feed |
| מחסני חשמל | Every automated visit is blocked, `robots.txt` included. | Feed adapter, not run live | Written access or a feed |
| Amazon | The approved route is the [Creators API](https://affiliate-program.amazon.com/creatorsapi/docs/en-us/introduction), for affiliates only. [Policies](https://affiliate-program.amazon.com/help/operating/policies/): prices may be kept for 24 hours, pictures not at all. | `amazon.mjs`, written from the documentation and tested on made-up answers, not run live | An Associates account with final acceptance after qualifying sales, its keys, and the server (below) |
| Newegg | Pages return 403 to automated visits. The [affiliate program](https://promotions.newegg.com/affiliate_program/affiliate.html) runs on Rakuten Advertising and has a product catalog. | `rakuten.mjs`, written from the documentation and tested on made-up answers, not run live | Approval for the program and Rakuten keys |
| B&H | Pages return 403 to automated visits. | Feed adapter, not run live | Affiliate program and its product feed |
| Best Buy | Official products API. | Written from the API documentation, not run live | An API key and accepted terms. Check delivery to Israel first |
| eBay | Official Browse API. Its licence limits showing results beside other sellers. | Not written | Developer account, commercial approval, licence review |
| RNH PC, PCMaster, Office Depot, טרקלין חשמל, iDigital, WiseBuy, Player1, MK Electronics, Slothy, ליאור חשמל, tnage, King Games, iComp, CFix, Senetic, MDS, STO, Osher4U, Ofek PC, PC365, ShopElectrons, קרביץ, המשביר 365, ACE, Game Storm, חשמל נטו, P1000, Ronlight, Xiaomi Israel, Samsung Israel, JOY Mobile, XGaming, TM Mor, מסופט, Playzone, White Tiger, פלאפון | Their terms forbid automated tools, copying or commercial use without written consent. | Feed adapter fits | Written consent or a feed |
| שקם אלקטריק, iStore, Last Price, ALM, CWC, PC-Online, Carmel PC, Dynamica, eLine, LCDeal, שופרסל, Wallashops, Spider3D, Semicom, CMS, Lenovo, Yahav PC, Mini Line, Touch Store, ענקי המחשב, PlayNow, VGames, סלקום, Brimag, PC Deal, Gaming Store, דומינטור, פי.סי סנטר, MRCellular | The site refused an automated visit. | None | Written access or a feed |

A refusal (HTTP 401, 403 or 429, or a challenge page) stops the scan. The scanner does not solve challenges, change its name or route around a block, and nobody should make it do so.

## Connect a retailer

**With permission to read pages**

1. Save the written permission. In `data/retailer-access.json` set `status` to `approved` and `evidence` to where it is kept.
2. Set `adapter` and `enabled: true`. Write an adapter like `scripts/retailers/bug.mjs`.
3. Try it: `npm run scan -- --retailer bug --limit 3`. Compare the results with the live pages.
4. Run the full scan, then `npm run build && npm test`.

**With a product file (Google Merchant XML, CSV or JSON)**

1. Record the permission as above. Set `"adapter": "feed"` and add:
   `"feed": { "secret": "FEED_KSP", "hosts": ["files.example.com"], "categoryMap": { "their category text": "cpu" } }`
   A file without categories takes `"byPartNumber": true` instead of `categoryMap`: the maker's part number, or else the name, decides. The columns are `sku, name, mpn, brand, price_ils_incl_vat, in_stock, url`. What the shop confirmed for the whole file goes in `stated`: `condition` and `shipping`.
2. Store the file's address as a repository secret with that name. Add the name to `.github/workflows/update-data.yml` too.
3. Continue from step 3 above.

**Amazon**

1. Get an Associates account with final acceptance, then create an application under Tools > Creators API.
2. Run the server (docs/HOSTING.md) with `EZPC_DATA_DIR`, `AMAZON_CLIENT_ID`, `AMAZON_CLIENT_SECRET` and `AMAZON_PARTNER_TAG`. The scan refuses to run without `EZPC_DATA_DIR`: a price in a commit is kept for good, and the programme allows 24 hours.
3. Set `status` to `approved` in `data/retailer-access.json`, and in `data/retailers.json` `enabled: true` and `"affiliate": { "approvedOn": "…", "hosts": ["www.amazon.com"] }`. Links then use the address that the API returned.
4. The version of the keys decides the token address. The code uses 3.1 (North America).

**Newegg**

1. Join the program through Rakuten Advertising and get Newegg's approval. Ask whether its prices may be stored; if not, set `"cacheOnly": true`.
2. Add the secrets `RAKUTEN_CLIENT_ID`, `RAKUTEN_CLIENT_SECRET` and `RAKUTEN_ACCOUNT_ID`.
3. In `data/retailers.json` add `"rakuten": { "advertiserId": "…" }`, `"affiliate": { "approvedOn": "…", "hosts": ["click.linksynergy.com"] }` (check the host in a real link), `status` in `data/retailer-access.json` and `enabled: true`.
4. Try it: `npm run scan -- --retailer newegg --limit 5`.

Both ask about products that are already in the catalog and accept an answer only with the same barcode or part number. An offer from abroad stays out of the comparison until delivery to Israel and all costs are known (`landed` in `js/pricing.js`).

## Affiliate links

Affiliate links are off for every shop. After an agreement is approved, add this to the shop in `data/retailers.json`:

`"affiliate": { "approvedOn": "2027-01-15", "link": "https://…{url}…", "hosts": ["the link's host"] }`

`{url}` is replaced by the product's address. Copy the format from the agreement, do not guess it. The button is then marked "קישור שותפים", the page explains the commission, and the order of offers does not change. Update the texts in `content/legal.mjs` and `content/methodology.mjs`, which say there are no affiliate links.

## How offers are matched

1. The same shop item, then barcode, then maker and part number.
2. A phone or tablet: the exact model with the same storage, and the same memory when both state it.
3. A longer name: every word of our model must be in it, and every other word must be on a list of plain specifications (`PLAIN` in `scripts/lib/offers.mjs`). "ICE", "PLUS" or "V2" is not on the list, so it is another product.

Used, refurbished and surplus goods, bundles and changed computers are left out. The record is held for a person when the storage differs, when two products fit, when the price moved by more than 35%, or when a match by name costs over 40% less than elsewhere. The dashboard lists held records.

1PC and אבי סופר add products to the catalogue. For the other shops a product is added when two of them state the same barcode or part number, or use the same words at a similar price; Mobile Point also adds phones and tablets. Facts count as "stated by the store", not as verified by the maker.

Which products are then shown is decided in [CATALOG-QUALITY.md](CATALOG-QUALITY.md).

Shop photos are not copied. No shop gave permission.

## Message to a shop

> שלום, אנחנו מפתחים את EZPC, אתר ישראלי להשוואת מוצרי מחשב ומובייל. נשמח להציג את המוצרים שלכם עם קישור ישיר לעמוד המוצר אצלכם. נוכל לקבל קובץ מוצרים (Google Merchant, CSV או API) עם שם, ברקוד או מק״ט יצרן, מחיר, זמינות, משלוח ואחריות? אם נוח לכם יותר, נבקש אישור בכתב לקרוא את עמודי המוצר פעם ביום בקצב נמוך. המחיר יוצג עם שם החנות ושעת הבדיקה, ונסיר מוצרים לפי בקשתכם.

## Shops that may refuse the production host

On 30 December 2026 KobiPC, NVD and דיגיטל האוס answered normally from one network address and with a bot-protection waiting page from another. The reader now treats that page as a refusal: it stops, keeps the last known prices until they expire, and reports the shop as failed. It does not try again from elsewhere. Before relying on these three shops, get their written approval and ask them to allow EZPCBot, or get a product feed.
