# Implementation checklist

State of the production branch. Update it when something changes.

| Area | Done in the code | Waits for |
| --- | --- | --- |
| Shops | 1PC and אבי סופר adapters, matching, link check | Approval from more shops |
| Updates | Server schedule and GitHub job | A host, or `EZPC_PRICES_ENABLED` |
| Site | New design, Hebrew and English, light and dark | Logo, photos, videos, social addresses |
| Builder and recommendations | Price-based engine, compatibility checks | Maker confirmation of specifications |
| Assistant | Server routes, tools, answer checks, limits, panel | Key, spending limits, privacy approval, live test |
| Dashboard | Counts, shops, links, review lists, AI cost | A host |
| Tests | Unit; browser tests in four CI jobs, including Firefox and WebKit | Real phones, screen readers |
| Launch | `npm run check:launch`, [launch-gates.json](launch-gates.json) | [OWNER-ACTIONS.md](OWNER-ACTIONS.md) |
