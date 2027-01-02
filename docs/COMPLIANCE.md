# Compliance log

Engineering notes, not legal advice. "Read" means the official text was opened on the date shown. "Summary only" means a search summary was seen and the source still has to be read.

| Topic | Source and provision | Checked | Applies | Implemented | Still uncertain |
| --- | --- | --- | --- | --- | --- |
| Website accessibility | [Service accessibility regulations, 2013](https://www.gov.il/BlobFolder/guide/accommodating_service_providing_rules/he/sitedocs_service_acessibility_regulations.pdf), reg. 35A(a): Israeli Standard 5568, level AA | Read 30 Dec 2026; the text includes amendments to 26 Oct 2017 | Likely, if the site is a public service | WCAG 2.2 AA used as the engineering target, automated and keyboard tests | Later amendments; current edition of the standard; professional audit |
| Correction after notice | Same, reg. 35A(d): not a breach unless the notice is ignored for a reasonable time, up to 60 days. An alternative must be offered as soon as possible | Read | Likely | Request process in OPERATIONS.md, contact form | Named person |
| Accessibility statement | Same, reg. 35E: prominent place, adjustments made, contact details, coordinator if one is required | Read | Likely | `/accessibility/` and `/en/accessibility/` (`content/legal.mjs`), linked from every page. It states a goal, not full conformance. A browser test checks what it names | Whether the site is exempt or has to publish one: accountant and accessibility professional |
| Exemptions | Same, reg. 35F(g): exempt dealer, or average yearly turnover up to NIS 100,000. Reg. 35F(a)-(c): technical exemption up to three years | Read | Depends on the business | None claimed | Accountant and accessibility professional |
| Video | Same, regs. 35A(a) and 35D: captions rules | Read in part | Likely; four videos are published | Hebrew captions are part of the picture. No English captions, no transcript, no audio description | Duty depends on turnover |
| Privacy notice | [Amendment 13 guide](https://www.gov.il/BlobFolder/reports/guide_tikon13_professional/he/tikun%2013%20_170825.pdf), Privacy Protection Law s. 11, 13, 14: whether disclosure is required and the result of refusing, purpose, recipients, access and correction | Read 30 Dec 2026 | The contact form asks for an e-mail address and a message, so the notice is relevant | `/privacy/` | Name and contact details of the operator; lawyer to review |
| Privacy officer | Same guide, chapter on the privacy protection officer | Read in part | Unlikely now | Future gate | Reassess with accounts or marketing |
| Price before a discount | [Consumer authority table, joined to the 30 Apr 2013 guideline](https://www.gov.il/BlobFolder/policy/cpfta_prcedure3/he/docs_cpfta_tavlathevdelim.pdf): show the earlier price with the reduced price or rate | Read 30 Dec 2026 | Yes, for any advertised discount | No discounts shown; an earlier price needs dated evidence for the same offer | Whether newer guidance replaced it |
| Misleading information | Consumer Protection Law, 1981, s. 2 and 15 | Summary only | Yes | Claims removed, sources and times shown, retailer named | Lawyer to read the current law |
| Import VAT and customs | Tax Authority import guide | Summary only; sources conflict on the limit (USD 75 or 150) | Yes, for orders from abroad | Shown as unknown; no rate in `cost-rules.json` | Read the current order before entering a rule |
| Disclosure of paid links | Consumer Protection Law, 1981 | Summary only | Not now; no affiliate links | Statement in the terms | Wording if links become paid |
| GitHub Pages use | [GitHub Pages limits](https://docs.github.com/en/pages/getting-started-with-github-pages/github-pages-limits) | Read 30 Dec 2026 | Yes | Migration plan in HOSTING.md | Owner's choice of host |
| Reuse of a specifications database | BuildCores OpenDB licence file, ODC-By 1.0 | Read 30 Dec 2026 | Yes | Credit on `/methodology/`, one commit only, see ASSETS.md | Lawyer to confirm |
| Page security policy | [W3C CSP Level 3](https://www.w3.org/TR/CSP3/): `frame-ancestors` is not supported in a meta element | Read 30 Dec 2026 | Yes | Meta policy without it; header file ready | Needs a host with headers |
| Retailer data and links | Each retailer's terms | Read or attempted 30 Dec 2026, see RETAILERS.md | Yes | Two shops whose terms and robots.txt do not restrict reading are enabled; the scanner stops when refused | Lawyer to confirm; written permission is safer |

## Gates for future features

| Before adding | Required |
| --- | --- |
| Accounts | Server-side authorisation on every request, secure sessions, tests that one user cannot read another's data, deletion process, privacy review |
| Uploads or saved builds | Size and type limits, ownership checks, deletion |
| Payments | A hosted payment page, no card data on EZPC, consumer cancellation terms, accountant and lawyer review |
| Affiliate links | Confirmed account ownership and program terms, a label beside each link, no effect on order without saying so |
| Newsletter or marketing | Consent record, easy removal, legal review of the anti-spam rules |
| Analytics | Need and data list first, then consent if required |
| AI | Conditions in ASSISTANT.md |
