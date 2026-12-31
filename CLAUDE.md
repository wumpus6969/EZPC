# EZPC: rules for every working session

Price comparison and PC builder, live at https://ezpc.co.il. This repository is **public**: anything written here can be read by anyone.

## Project memory

The shared memory is one file in this repository: [`PROJECT.txt`](PROJECT.txt). There is no other repository for it, and no second memory is made. It is the source of truth, not the memory of a conversation: read it again in a new session and after a context compaction.

Two permanent sessions share the work: **A** is Claude of `haviv6969`, **B** is Claude of `wumpus6969`. Know which one you are before you write.

**Before a task**
1. `git fetch`, start from the newest `main`, and read `PROJECT.txt`.
2. Look at the newest commits and the open pull requests, and check in the file that no other session works on the same thing.
3. Check what is really live: https://ezpc.co.il/data/status.json and the last runs under Actions.
4. Give the task an id if it has none, mark it `IN PROGRESS` with the session, the start time and the branch, and push that before the real work, so the other session sees it.

**Tasks** have an id, priority (P0 to P3), session, dependencies, status, date and next step. Statuses: `TODO`, `IN PROGRESS`, `TESTING`, `BLOCKED`, `WAITING FOR OWNER`, `READY FOR REVIEW`, `DONE` (checked, not only written), `DEPLOYED` (seen on the live site). A blocked task says why, so the other session can go on with it.

**After every meaningful change, also an unfinished one**, add an entry at the top of section 11 of `PROJECT.txt`: Israel time, session, goal and change, files and systems, tests and results, pull request or commit, live or not, what is open, advice for the other session. Update only the sections that changed and keep the 11 sections. Do it in the same pull request as the change, or in one of its own when the work is unfinished. When two sessions changed the file, keep the entries of both. Never delete the history of the other session.

**Two sessions at once**: one branch for each task. Never overwrite or revert someone else's work, never force-push a shared branch, look for conflicts with the newest `main` before merging. Do not undo an earlier fix without a written reason. When two decisions of the owners contradict each other, stop and ask them.

**Never write down**, because everyone can read this repository: keys, passwords, sign-in tokens, personal details, letters to or from shops, trust grades of shops, affiliate terms, financial details, technical details that help an attack, or other internal business information. Tell the owners those directly; the file may say only that a confidential task exists.

## Working here

- Node 22, no build tools. `npm run build` generates the HTML pages from `scripts/build-pages.mjs`, `content/` and `data/`. Do not edit generated pages by hand.
- Checks: `node scripts/build-pages.mjs --check`, `node scripts/check-data.mjs`, `node --test tests/unit/*.test.mjs`, `npx playwright test --project desktop --trace off`.
- `main` is what the public sees, within minutes. Changes arrive by a pull request with green checks. The price job commits to `main` too, so merge the newest `main` and build again before a pull request.
- After a merge, open the live page and check the change there, with Hebrew, English, accessibility and mobile intact, and write the result in `PROJECT.txt`. Never skip a check or an approval to publish faster. The way back is a revert through a pull request.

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
