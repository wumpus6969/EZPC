# Retailers

Checked 30 December 2026. **Two shops are connected.** The dashboard and `data/status.json` show how many offers each has.

| Retailer | What we found | Code | Needed to connect |
| --- | --- | --- | --- |
| [1PC](https://1pc.co.il) | `robots.txt` allows `/web/`. The [terms](https://1pc.co.il/web/page/shipping#terms) do not restrict reading or linking. | `onepc.mjs`, on | Tell the shop and ask for written approval |
| [אבי סופר](https://www.soferavi.co.il) | `robots.txt` allows everything except `/shop/`, which is not read. The [terms](https://www.soferavi.co.il/תקנון/) do not restrict reading or linking. | `avisofer.mjs`, on | Tell the shop and ask for written approval |
| BUG | Sent 46 prices in the first version, now expired. Terms and `/llms.txt` allow use with a link back. The site firewall answered EZPCBot with a browser challenge. | Written. Tested on 4 received pages, not live | BUG allows the scanner by user agent or IP address, or sends a feed |
| KSP | `robots.txt` allows the catalog. Pages return 403 to automated visits. | Feed adapter, not run live | Written access or a feed |
| Ivory | Terms 2.1.1 to 2.1.3, 2.1.7, 12.1 and 15.3 forbid crawlers, copying, commercial use and building a database. | Feed adapter, not run live | Written consent or a feed |
| TMS | Terms 9 forbid copying or using content without written consent. | Feed adapter, not run live | Written consent or a feed |
| Plonter | Every automated visit is blocked, `robots.txt` included. | Feed adapter, not run live | Written access or a feed |
| StartPC | No current, dated price list on the site. | Feed adapter, not run live | A feed |
| מחסני חשמל | Every automated visit is blocked, `robots.txt` included. | Feed adapter, not run live | Written access or a feed |
| Amazon | The approved route is the Creators API, for affiliates only. | Not written | An Associates account with 10 qualifying sales in 30 days, and a key |
| Newegg | Pages return 403 to automated visits. | Feed adapter, not run live | Affiliate program and its product feed |
| B&H | Pages return 403 to automated visits. | Feed adapter, not run live | Affiliate program and its product feed |
| Best Buy | Official products API. | Written from the API documentation, not run live | An API key and accepted terms. Check delivery to Israel first |
| eBay | Official Browse API. Its licence limits showing results beside other sellers. | Not written | Developer account, commercial approval, licence review |
| RNH PC, PCMaster, Office Depot, טרקלין חשמל, iDigital, WiseBuy | Their terms require written consent. | Feed adapter fits | Written consent or a feed |
| שקם אלקטריק, iStore, Last Price, ALM | The site refused an automated visit. | None | Written access or a feed |

A refusal (HTTP 401, 403 or 429, or a challenge page) stops the scan. The scanner does not solve challenges, change its name or route around a block, and nobody should make it do so.

## Connect a retailer

**With permission to read pages**

1. Save the written permission. Set `access.status` to `approved` and `access.evidence` to where it is kept, in `data/retailers.json`.
2. Set `adapter` and `enabled: true`. For BUG the adapter exists. For another shop, write one like `scripts/retailers/bug.mjs`.
3. Try it: `npm run scan -- --retailer bug --limit 3`. Compare the results with the live pages.
4. Run the full scan, then `npm run build && npm test`.

**With a product file (Google Merchant XML, CSV or JSON)**

1. Record the permission as above. Set `"adapter": "feed"` and add:
   `"feed": { "secret": "FEED_KSP", "hosts": ["files.example.com"], "categoryMap": { "their category text": "cpu" } }`
2. Store the file's address as a repository secret with that name.
3. Continue from step 3 above.

## How offers are matched

The same shop item, then barcode, then maker and part number. A similar name is never enough. A different storage size, two candidates or a price change above 35% holds the record for a person to check. The dashboard lists held records.

A product that is not in the catalogue is added with the facts the shop states. Those count as "stated by the store", not as verified by the maker. Colours of one model stay separate products and are shown together.

Shop photos are not copied. Neither shop gave permission.

## Message to a shop

> שלום, אנחנו מפתחים את EZPC, אתר ישראלי להשוואת מוצרי מחשב ומובייל. נשמח להציג את המוצרים שלכם עם קישור ישיר לעמוד המוצר אצלכם. נוכל לקבל קובץ מוצרים (Google Merchant, CSV או API) עם שם, ברקוד או מק״ט יצרן, מחיר, זמינות, משלוח ואחריות? אם נוח לכם יותר, נבקש אישור בכתב לקרוא את עמודי המוצר פעם ביום בקצב נמוך. המחיר יוצג עם שם החנות ושעת הבדיקה, ונסיר מוצרים לפי בקשתכם.

For BUG, add: הסורק שלנו מזדהה בשם EZPCBot וקיבל אתגר מחומת האתר. נבקש להוסיף אותו לרשימת המורשים.
