# Owner actions

Ordered by urgency. Record completed launch items in `docs/launch-gates.json`.

## Now

1. Review and merge the urgent pull request (#1). It removes invented discounts from the live site.
2. Review the product branch, then merge the pull requests in order: #2, #3, and the production one.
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
