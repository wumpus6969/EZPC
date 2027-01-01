# Operations

## Release

1. Open a pull request. CI and CodeQL must pass and an owner must approve.
2. Run `npm run check:launch`. It must pass before a public launch.
3. Merge. GitHub Pages publishes `main`.
4. Run `node scripts/check-site.mjs`, then open the home page, the builder, one product and the legal pages.

Development runs on a local copy. Staging needs the host described in [HOSTING.md](HOSTING.md); until then, reviewers run the branch locally.

## Coming-soon screen

`comingSoon` in `data/features.json` holds the SHA-256 of a long random code. While it is set, every page except contact, privacy, terms and methodology shows the coming-soon screen (`content/soon.mjs`, `js/soon.js`, `assets/soon.css`), and only those four and the home page are open to search engines.

- **Enter**: `https://ezpc.co.il/#code=<code>` once in each browser, or the code under "Team entrance". The owners hold the code. Never write it in this repository, an issue or a pull request.
- **Launch**: set `"comingSoon": false`, run `npm run build`, and merge. The sitemap and the search engine tags return by themselves.
- **New code**: write another SHA-256 and build. The old code stops working everywhere.
- **What it does not do**: the pages, the data and the code are public files, so a technical person can get around it. It is a curtain, not a lock.
- Price updates, the monitor and the assistant's server read `data/`, which stays reachable.
- `http://127.0.0.1:4173` is always open, for the tests. `http://localhost:4173` shows the screen.

## Price updates

Popular categories are read every 6 hours and everything once a day. The full run also opens 150 product pages, the ones checked longest ago, to confirm that each link still leads to the same product. `data/update-policy.json` lists what counts as popular.

GitHub starts scheduled runs hours late and leaves some out. So there is a time slot every two hours, and each run asks `scripts/next-scope.mjs` what is due by the last scans in `data/status.json`. When nothing is due, it reads no shop. A run started by hand reads everything, or only the shops named in its `shops` field, such as `gamingpc,cserv`.

There are two ways to run it. Use one, not both, so that a shop is not read twice:

- **On the server** (recommended): `EZPC_UPDATES=1`, see [HOSTING.md](HOSTING.md).
- **On GitHub:** `.github/workflows/update-data.yml`. The job that reads shops cannot write to the repository. A second job checks the data, builds the pages and commits. Every update adds about half a megabyte to the history, so this suits the first weeks only.

To start the GitHub job, set the repository variable `EZPC_PRICES_ENABLED` to `true`. This lets the job commit `data/` and generated pages to `main` without a review. If `main` is protected, allow the job in the branch rule. To stop it, delete the variable. After its commit the job asks GitHub Pages for a new build, because a push made with the workflow token does not start one. It then waits until the public site shows the new data, and fails if it does not.

| Exit code | Meaning |
| --- | --- |
| 0 | Published |
| 1 | A retailer failed or refused. Its old prices stay and go out of date |
| 2 | No retailer is enabled |
| 3 | Published, with records or links to review |

Each shop is watched by itself. A shop that was refused, failed, has no successful read in 24 hours, has no current offer, or lost more than 30% of its offers gets its own issue, "Shop … needs attention". The issue closes by itself when the shop was read again without a problem. It stays open while the shop is turned off. A failure of the whole update opens "Price update needs attention". GitHub emails both to everyone who watches the repository. Records that wait for review (code 3) are in the summary and open no issue.

The rules of [CATALOG-QUALITY.md](CATALOG-QUALITY.md) run in every update.

Each run writes a summary on its page: last and next run, shops that failed, current offers, products in two or more shops, expired prices and broken links (`node scripts/health.mjs`). Nothing is published when more than a quarter of the offers would disappear. When more than half of one shop's offers are not seen, none of them is removed. The dashboard shows the details: `npm start`, then `/admin/`.

## Roll back

```sh
git switch main && git pull
git switch -c rollback-<date>
git revert -m 1 <merge commit>    # use plain `git revert <commit>` for a squash merge
npm test
git push -u origin rollback-<date>
```

Open a pull request and merge it. Do not force-push. The site before this work contains invented discounts, so after a rollback past it, publish a maintenance page.

## Backup

The code and all data are in Git. Once a month an owner runs `git clone --mirror https://github.com/wumpus6969/EZPC` and keeps the copy outside GitHub. To restore, push the mirror to a new repository and connect the site to it. Domain and DNS settings are not in Git; keep an export of them.

## Monitoring

`.github/workflows/monitor.yml` checks the public site daily (home page, 404, HTTPS, price age, and the last successful read of each shop) and part of the manufacturer links weekly. It opens a GitHub issue on failure and closes it after a check without a problem, when no shop has an open issue. Turn it on with the repository variable `EZPC_MONITOR_ENABLED` = `true`, after HTTPS works. Also set up an outside uptime check with alerts to two people.

Weekly: review Dependabot, CodeQL alerts and held records. Monthly: check the certificate date and who has access.

## Incident

1. **Contain.** Stop the harm first: roll back, disable a workflow or publish a maintenance page.
2. **Record** what happened, when, and what was affected. Keep logs. Do not put evidence in this public repository.
3. **Rotate** any exposed key, with the owners' approval.
4. **Assess** whether personal data was involved, and ask a lawyer about reporting to the Privacy Protection Authority.
5. **Fix and test**, then write a short summary with one prevention step.

Wrong price or compatibility result: set the record aside, correct it, and check similar records. Accessibility, legal or takedown request: log the date received and assign one owner the same day.

## Data governance

The site holds no user accounts or personal data. The theme, build, saved and compared products stay in the visitor's browser. The host processes IP addresses. Before adding analytics, forms, accounts or email, or turning on the assistant, list the data, purpose, recipients, storage time and deletion method, update the privacy page and get a legal review.

Two people should hold access to GitHub, the domain and DNS, each with two-factor sign-in. Remove access the day someone leaves.

## Security checks

`.github/workflows/security.yml` runs on every pull request, on `main` and every day: keys in the files and the whole history (gitleaks, rules in `.gitleaks.toml`), packages with known weaknesses, signatures of packages, and `tests/unit/security.test.mjs`. CodeQL runs next to it. The price job hides every part of a shop's key in its log and stops before anything is published when a key stands in the data or the log (`scripts/check-leaks.mjs`).

A shop's key is one secret, `FEED_<SHOP>`. To replace it: ask the shop for a new link, change that secret under Settings > Secrets and variables > Actions, run **Update prices** with the id of that shop, and ask the shop to cancel the old link. No other shop is affected. When something has leaked: [INCIDENT-RESPONSE.md](INCIDENT-RESPONSE.md).
