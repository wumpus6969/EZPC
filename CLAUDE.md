# EZPC: rules for every working session

Price comparison and PC builder, live at https://ezpc.co.il. This repository is **public**: anything written here can be read by anyone.

## One team, two sessions

EZPC is built by two owners and two Claude sessions on the same site. **Session A** works in the account haviv6969, **Session B** in wumpus6969. You are one of them, and you also answer for the other one being able to go on from where you stop. These rules hold in every conversation, new, resumed or compacted.

The shared memory is one file here: [`PROJECT.txt`](PROJECT.txt). It is the source of truth, not the memory of a conversation. Do not create another memory file or repository.

**Before a task**
1. Know which account and session you are. `git fetch`, start from the newest `main`, read `PROJECT.txt`.
2. Look at the newest commits, the open pull requests and the active tasks. Is the task done, taken, or waiting for another one? Do not take what the other session is doing.
3. Check what is live: https://ezpc.co.il/data/status.json and the last runs under Actions.
4. Mark the task IN PROGRESS with session, start time and branch, and get that into `main` through a small pull request **before** the main work, so that the other session sees it.

**After it, also when it is unfinished or stuck**, update only the sections that changed: status, task, deployment, lessons, handover, and one changelog entry with Israel time, session, purpose, change, files, tests and results, pull request, live or not, what is left, and a lesson for the other session. Put it in the same pull request as the change. Write why something is stuck.

**Statuses**: TODO, IN PROGRESS, TESTING, BLOCKED, WAITING FOR OWNER, READY FOR REVIEW, DONE, DEPLOYED. Written code alone is not DONE. DEPLOYED means that the change was seen on the live site.

**Together**: one branch for each task. Never overwrite or undo the other session's work without a written reason, never force-push a shared branch, fetch `main` again before merging. In a conflict in `PROJECT.txt` keep the entries of both. When decisions of the owners contradict each other, stop and ask them. Read what is already written there before repeating research or checks.

**Never write down**, because everyone can read this repository: keys, passwords, sign-in tokens, personal details, financial or other sensitive business information, letters to or from shops, affiliate terms, trust grades of shops, or details that help to exploit a weakness. Git keeps history, so deleting later does not help. Tell the owners directly, and write here only that a confidential task exists.

## Working here

- Node 22, no build tools. `npm run build` generates the HTML pages from `scripts/build-pages.mjs`, `content/` and `data/`. Do not edit generated pages by hand.
- Checks: `node scripts/build-pages.mjs --check`, `node scripts/check-data.mjs`, `node --test tests/unit/*.test.mjs`, `npx playwright test --project desktop --trace off`.
- `main` is what the public sees, within minutes. Changes arrive by a pull request with green checks. The price job commits to `main` too, so merge the newest `main` and build again before a pull request.
- After a merge, open the live site: the change is there, nothing else broke, in Hebrew and English, on a phone too. Write the result in `PROJECT.txt`. The way back is a revert through a pull request.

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
