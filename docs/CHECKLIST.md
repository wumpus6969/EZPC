# Implementation checklist

State of the production branch. Update it when something changes.

| Area | Done in the code | Waits for |
| --- | --- | --- |
| Shops | Twelve shops, matching, link check | Approval from more shops |
| Updates | Server schedule and GitHub job (on), retries, alerts by issue | Steady starts by GitHub, or a host |
| Site | New design, Hebrew and English, light and dark | Logo, photos, videos, social addresses |
| Builder and recommendations | Price-based engine, compatibility checks | Maker confirmation of specifications |
| Specifications | Weekly check against ASUS and Intel pages, source and date of each fact | Makers that allow reading or give files |
| Assistant | Own page, ten tools, answer checks, limits, stop button | Host, key, privacy approval, new trial run |
| Dashboard | Counts, shops, links, review lists, AI cost | A host |
| Tests | Unit; browser tests in four CI jobs, including Firefox and WebKit | Real phones, screen readers |
| Launch | `npm run check:launch`, [launch-gates.json](launch-gates.json) | [OWNER-ACTIONS.md](OWNER-ACTIONS.md) |
