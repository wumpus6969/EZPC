# Operations

## Release

1. Open a pull request. CI and CodeQL must pass and an owner must approve.
2. Run `npm run check:launch`. It must pass before a public launch.
3. Merge. GitHub Pages publishes `main`.
4. Run `node scripts/check-site.mjs`, then open the home page, the builder, one product and the legal pages.

Development runs on a local copy. Staging needs the host described in [HOSTING.md](HOSTING.md); until then, reviewers run the branch locally.

## Price updates

`.github/workflows/update-data.yml` scans popular categories every 6 hours and everything once a day. `data/update-policy.json` lists what counts as popular. It has not run yet.

To start it, connect a retailer ([RETAILERS.md](RETAILERS.md)), then set the repository variable `EZPC_PRICES_ENABLED` to `true`. This lets the job commit `data/` and generated pages to `main` without a review. If `main` is protected, allow the job in the branch rule. To stop it, delete the variable.

| Exit code | Meaning |
| --- | --- |
| 0 | Published |
| 1 | A retailer failed or refused. Its old prices stay and go out of date |
| 2 | No retailer is enabled |
| 3 | Published, with records to review |

Any code except 0 opens or updates a GitHub issue. The dashboard shows the details: `npm start`, then `/admin/`.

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

`.github/workflows/monitor.yml` checks the public site daily (home page, 404, HTTPS, price age) and part of the manufacturer links weekly. It opens a GitHub issue on failure. Turn it on with the repository variable `EZPC_MONITOR_ENABLED` = `true`, after HTTPS works. Also set up an outside uptime check with alerts to two people.

Weekly: review Dependabot, CodeQL alerts and held records. Monthly: check the certificate date and who has access.

## Incident

1. **Contain.** Stop the harm first: roll back, disable a workflow or publish a maintenance page.
2. **Record** what happened, when, and what was affected. Keep logs. Do not put evidence in this public repository.
3. **Rotate** any exposed key, with the owners' approval.
4. **Assess** whether personal data was involved, and ask a lawyer about reporting to the Privacy Protection Authority.
5. **Fix and test**, then write a short summary with one prevention step.

Wrong price or compatibility result: set the record aside, correct it, and check similar records. Accessibility, legal or takedown request: log the date received and assign one owner the same day.

## Data governance

The site holds no user accounts or personal data. The theme, build, saved and compared products stay in the visitor's browser. The host processes IP addresses. Before adding analytics, forms, accounts, email or AI, list the data, purpose, recipients, storage time and deletion method, update the privacy page and get a legal review.

Two people should hold access to GitHub, the domain and DNS, each with two-factor sign-in. Remove access the day someone leaves.
