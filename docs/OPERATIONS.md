# Operations

## Release

1. Open a pull request. CI and CodeQL must pass and an owner must approve.
2. Run `npm run check:launch`. It must pass before a public launch.
3. Merge. GitHub Pages publishes `main`.
4. Open the home page, one product page and the three legal pages.

Development runs on a local copy. Staging needs the host described in [HOSTING.md](HOSTING.md); until then, reviewers run the branch locally.

## Price update workflow

It has not been run yet, because no source is authorised. Before the first run, turn on **Settings > Actions > General > Allow GitHub Actions to create and approve pull requests**. GitHub does not start CI on a pull request opened this way: close and reopen it to run the checks before approving.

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

After launch an owner sets up an external uptime and certificate check for the home page and `data/catalog.json`, with alerts to two people. GitHub emails about failed workflows. The site collects no error reports from visitors.

Weekly: review Dependabot and CodeQL alerts. Monthly: sample 20 retailer links, check the certificate date and confirm the owners' access list.

## Incident

1. **Contain.** Stop the harm first: roll back, disable a workflow or publish a maintenance page.
2. **Record** what happened, when, and what was affected. Keep logs. Do not put evidence in this public repository.
3. **Rotate** any exposed key, with the owners' approval.
4. **Assess** whether personal data was involved, and ask a lawyer about reporting to the Privacy Protection Authority.
5. **Fix and test**, then write a short summary with one prevention step.

Wrong price or compatibility result: set the record aside, correct it, and check similar records. Accessibility, legal or takedown request: log the date received and assign one owner the same day.

## Data governance

The site holds no user accounts or personal data. The theme choice stays in the visitor's browser. The host processes IP addresses. Before adding analytics, forms, accounts, email or AI, list the data, purpose, recipients, storage time and deletion method, update the privacy page and get a legal review.

Two people should hold access to GitHub, the domain and DNS, each with two-factor sign-in. Remove access the day someone leaves.
