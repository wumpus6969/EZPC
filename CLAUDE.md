# EZPC: rules for every working session

Price comparison and PC builder, live at https://ezpc.co.il. This repository is **public**: anything written here can be read by anyone.

## Project memory

The state of the project, tasks, decisions and the log of deployments are in one **private** repository, never here: https://github.com/wumpus6969/ezpc-memory, owned by the same account as this one. Do not create another, and do not make it public. GitHub shows "not found" both when it is missing and when the session has no access. A session that cannot open it says so and asks an owner for access. It does not copy its content into this repository, an issue, a pull request or the site.

**Before a task**
1. `git fetch`, then start from the newest `main`. Pull `wumpus6969/ezpc-memory` and read `PROJECT_STATE.md`, `TASKS.md` and `KNOWN_ISSUES.md`.
2. Look at the newest commits and the open pull requests. Check in `TASKS.md` that no other session works on the same thing.
3. Check what is really live: https://ezpc.co.il/data/status.json and the last runs under Actions.
4. Write the task, the session and the branch in `TASKS.md` as in progress, and push that.

**After every meaningful change, also an unfinished one**, add an entry to `CHANGELOG.md`: date and time, session, task, what changed, files and systems, tests and results, faults, what is open, commit and pull request, published or not, and advice for the next session. Update `TASKS.md` and `PROJECT_STATE.md`. A publication also goes to `DEPLOYMENT_LOG.md`, a decision of an owner to `DECISIONS.md`.

**Two sessions at once**: one branch for each task. Never overwrite or revert someone else's work, never force-push a shared branch, look for conflicts before merging. When two decisions of the owners contradict each other, stop and ask them.

**Never write down**, in either repository: keys, passwords, sign-in tokens, personal details of visitors, or whole business letters.

## Working here

- Node 22, no build tools. `npm run build` generates the HTML pages from `scripts/build-pages.mjs`, `content/` and `data/`. Do not edit generated pages by hand.
- Checks: `node scripts/build-pages.mjs --check`, `node scripts/check-data.mjs`, `node --test tests/unit/*.test.mjs`, `npx playwright test --project desktop --trace off`.
- `main` is what the public sees, within minutes. Changes arrive by a pull request with green checks. The price job commits to `main` too, so merge the newest `main` and build again before a pull request.
- After a merge, open the live page and check the change there. The way back is a revert through a pull request.

## Rules that do not bend

- Never invent or guess a price, stock, warranty, specification, address or partnership. Unknown is shown as unknown.
- A price gets a new time only after it was really read. Prices older than 24 hours are not shown.
- Compatibility is promised only when the needed facts are known.
- Respect `robots.txt`, limits and refusals of shops and makers. No way around a block.
- Products are hidden through rules or `data/quality-decisions.json`, not deleted.
- Hebrew and English, light and dark, keyboard and screen reader all keep working.
- No paid service, agreement, message to a shop or legal statement without the approval of the owners.
- Keys live only in the secrets of the host or of GitHub.

More: [architecture](docs/ARCHITECTURE.md), [operations](docs/OPERATIONS.md), [catalogue quality](docs/CATALOG-QUALITY.md), [assistant](docs/ASSISTANT.md), [owner actions](docs/OWNER-ACTIONS.md).
