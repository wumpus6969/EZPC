# Owner actions

Ordered by urgency. Record completed launch items in `docs/launch-gates.json`.

## Now

1. Review and merge the urgent pull request, then the main one.
2. Turn on two-factor sign-in for every account on GitHub, the domain registrar and DNS.
3. In GitHub, protect `main`: require a pull request, one approval, passing CI, and block force pushes.
4. In **Settings > Pages**, turn on **Enforce HTTPS**. Check that `http://ezpc.co.il` redirects.
5. Turn on secret scanning, push protection and private vulnerability reporting.
6. Say who owns the affiliate ids that were in the old links. They are removed from the site.

## Before launch

7. Provide the operator's legal name, registration number, address, email and phone.
8. Name a person for accessibility and privacy requests.
9. Choose a host and approve its terms and cost.
10. Contact the shops in [RETAILERS.md](RETAILERS.md), BUG first. Without one connected shop there are no live prices.
11. Send the logo file if there is one. The site uses the "EZPC" wordmark.
12. Have the remaining specifications checked on manufacturer pages. `npm run check:launch` shows how many are left.
13. Decide on alerts by email. They need accounts or stored addresses, consent and a privacy review, so they are not built.

## Professional reviews

| Who | What |
| --- | --- |
| Israeli lawyer | Operator identity, terms, privacy, consumer disclosures, retailer data and links, brand names |
| Accessibility professional | Manual test with screen readers, statement, whether an exemption applies |
| Accountant | Business and VAT registration, affiliate income, insurance |
| Trademark professional | "EZPC" in Israel and target markets |
| Security tester | Independent test before accounts, payments or AI are added |
