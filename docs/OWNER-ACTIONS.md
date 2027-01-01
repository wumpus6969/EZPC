# Owner actions

Ordered by urgency. Record completed launch items in `docs/launch-gates.json`.

## Now

1. Turn on the monitor and give the price job a push. The price job itself is on (`EZPC_PRICES_ENABLED`).
   1. In this repository open **Settings > Secrets and variables > Actions**, tab **Variables**. **New repository variable**: name `EZPC_MONITOR_ENABLED`, value `true`.
   2. Open **Actions > Monitor > Run workflow**, branch `main`.
   3. When no run of **Actions > Update prices** has started for 12 hours, press **Run workflow** there, branch `main`. The job `publish` must be green and its log must say "The site shows the update of".
   4. On the repository page choose **Watch > All Activity**, so that GitHub emails you when an issue opens.
2. To stop the updates, delete the variable `EZPC_PRICES_ENABLED`.
3. Turn on two-factor sign-in for every account on GitHub, the domain registrar and DNS.
4. In GitHub, protect `main`: require a pull request, one approval, passing CI, and block force pushes.
5. Turn on secret scanning, push protection and private vulnerability reporting.
6. Say who owns the affiliate ids that were in the old links. They are removed from the site.

## Before launch

7. Send the logo as SVG, or a PNG at least 1000 pixels wide, in light and dark versions. Until then the site shows the name as text.
8. Write to the ten connected shops, and to TechTalk and LabTop, which refuse the reader, that their prices are shown, and ask for approval in writing. Join [KSP's affiliate program](https://ksp.co.il/affiliate/) and ask for a product file. Then contact the other shops in [RETAILERS.md](RETAILERS.md).
9. Choose a host for the server, approve its terms and monthly cost, and connect it to this repository ([HOSTING.md](HOSTING.md), [ASSISTANT.md](ASSISTANT.md)). The assistant cannot run without it, and it also ends the dependence on the GitHub schedule.
10. Provide the operator's legal name, registration number, address, email and phone.
11. Answer the messages of the contact form (`js/contact.js`) in the EZPC mailbox. The form sends through `docs/contact-form.gs`, which runs in the Google account of that mailbox (at most 60 messages a day). If it stops, the visitor is offered their own mail program. Ask an accountant whether the business is exempt from an accessibility statement; it was taken down on 31 Dec 2026.
12. For the assistant: put the API key in the secrets of the host, set a spending limit in the provider account too, and approve the privacy text ([ASSISTANT.md](ASSISTANT.md)).
13. Send the addresses of the TikTok and Instagram accounts, and of the partner Klut, if you want links to them on the site. The three videos are on the home page (`content/videos.mjs`).
14. Ask makers or shops for permission to use product photos.
15. Review the "to check" list on the dashboard and the specifications that only a shop stated.

## Professional reviews

| Who | What |
| --- | --- |
| Israeli lawyer | Operator identity, terms, privacy, consumer disclosures, retailer data and links, the specifications database licence, brand names |
| Accessibility professional | Manual test with screen readers, statement, whether an exemption applies |
| Accountant | Business and VAT registration, affiliate income, insurance |
| Trademark professional | "EZPC" in Israel and target markets |
| Security tester | Independent test before accounts or payments are added |
