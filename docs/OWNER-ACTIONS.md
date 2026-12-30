# Owner actions

Ordered by urgency. Record completed launch items in `docs/launch-gates.json`.

## Now

1. Turn on the price updates and the monitor. Without them every price disappears 24 hours after it was last read.
   1. In this repository open **Settings > Secrets and variables > Actions**, tab **Variables** (not Secrets).
   2. **New repository variable**: name `EZPC_PRICES_ENABLED`, value `true`. Then a second one: `EZPC_MONITOR_ENABLED`, value `true`.
   3. Open **Actions > Update prices > Run workflow**, branch `main`. It takes up to an hour or two. In the run, the job `publish` must be green and its log must say "The site shows the update of".
   4. Open **Actions > Monitor > Run workflow**, branch `main`.
   5. On the repository page choose **Watch > All Activity**, so that GitHub emails you when an issue opens.
   6. A red run with an issue "Shop … needs attention" means that one shop failed. The others were published.
2. To stop the updates, delete the variable `EZPC_PRICES_ENABLED`.
3. Turn on two-factor sign-in for every account on GitHub, the domain registrar and DNS.
4. In GitHub, protect `main`: require a pull request, one approval, passing CI, and block force pushes.
5. In **Settings > Pages**, turn on **Enforce HTTPS**. Check that `http://ezpc.co.il` redirects.
6. Turn on secret scanning, push protection and private vulnerability reporting.
7. Say who owns the affiliate ids that were in the old links. They are removed from the site.

## Before launch

8. Send the logo as SVG, or a PNG at least 1000 pixels wide, in light and dark versions. Until then the site shows the name as text.
9. Write to the twelve connected shops that their prices are shown, and ask for approval in writing. Join [KSP's affiliate program](https://ksp.co.il/affiliate/) and ask for a product file. Then contact the other shops in [RETAILERS.md](RETAILERS.md).
10. Choose a host that runs the server and approve its terms and cost ([HOSTING.md](HOSTING.md)). Then turn on price updates: without them every price expires after 24 hours and the lists are empty.
11. Provide the operator's legal name, registration number, address, email and phone.
12. Name a person for accessibility and privacy requests.
13. Decide on the assistant: provider account, spending limits, privacy approval ([ASSISTANT.md](ASSISTANT.md)).
14. Send original video files with captions, and the addresses of the TikTok and Instagram accounts, if you want them on the site.
15. Ask makers or shops for permission to use product photos.
16. Review the "to check" list on the dashboard and the specifications that only a shop stated.

## Professional reviews

| Who | What |
| --- | --- |
| Israeli lawyer | Operator identity, terms, privacy, consumer disclosures, retailer data and links, the specifications database licence, brand names |
| Accessibility professional | Manual test with screen readers, statement, whether an exemption applies |
| Accountant | Business and VAT registration, affiliate income, insurance |
| Trademark professional | "EZPC" in Israel and target markets |
| Security tester | Independent test before accounts or payments are added |
