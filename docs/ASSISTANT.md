# Assistant

Off on the public site until a host and a key exist. The page `/assistant/` then says so. The site builds a computer with its own engine (`js/recommend.js`) and reads free text with fixed rules (`js/understand.js`). It says so.

When it is on, two routes on the server call a language model:

| Route | What it does |
| --- | --- |
| `/api/understand` | Turns free text into form fields. No tools. The answer must match a fixed schema |
| `/api/advise` | Answers a question in Hebrew or English. The model reads the catalogue, the engines and the guides through ten tools: `search_products`, `product_details`, `product_offers`, `compare_products`, `recommend_devices`, `check_build`, `suggest_build`, `upgrade_options`, `read_guide`, `open_page` |

If the server or the model fails, the page says so and everything else keeps working.

## Protection

- The key stays on the server.
- The tools only read. They return products with a current price, and compatibility from `js/compat.js`.
- Before an answer is shown, the server checks it. Every product it names by id and every shekel amount must come from the tools or the question. If not, the visitor gets an error, not the answer.
- Catalogue text and visitors' text are sent as data. The answer is shown as plain text and cannot run code.
- 500 characters per question, seven model calls per answer, a limit per visitor per hour, and daily and monthly spending limits in US dollars. The cost is reserved before each call.
- Requests from other sites are refused. EZPC does not log or store questions. The dashboard shows counts, errors and cost only.
- A processor or graphics card may be named only if the tools or the visitor named it.
- A price written after a product must not be the price of another one, and a measurement such as 650W must stand in what the tools returned.
- A product may be called the cheapest only when a tool showed it to be the cheapest of a list. When two products are compared, the one that is called cheaper must cost less. The answer must be in the language that was asked for.
- The page draws the cards, tables, shops and builds itself from the site's data. `open_page` can only offer addresses from a fixed list, as a button.
- **Stop at once:** the button on the server's `/admin/`. It holds after a restart. `/healthz` tells the pages, which then lead to the other tools.
- At most 12 questions are answered at the same time. After five failures of the provider in a row it is left alone for a minute.
- The dashboard shows the cost, how questions ended and the time that answers took.
- An answer that fails a check goes back to the model once, with the reason. If it fails again, the visitor gets an error.
- When an answer names parts for one computer, the server runs `js/compat.js` and the prices on them again. The page shows that verdict and sum, with a link to the builder and its 3D view. The model cannot change them.

The check covers ids, amounts, and the names of processors and graphics cards. It does not prove that every sentence is right, so the panel tells visitors to check before buying.

`scripts/assistant-trial.mjs` tests the real service with about 70 questions in Hebrew and English. It judges every build again by itself: each part is on sale and in its own category, the compatibility verdict, the sum and the budget. The report shows what the model asked the tools. A yes in the report is not proof: read the answers too.

## Retention

The owners decided on 1 January 2027 that EZPC keeps no conversations, and that the assistant stays off until the provider does not keep them either.

- **Browser:** the conversation lives in the open page only. It is not written to storage or to an address.
- **Server:** daily totals only (`server/limits.mjs`). The log has error codes only. Addresses are a keyed hash in memory for up to one hour.
- **Anthropic:** without a special arrangement, inputs and outputs may be kept for up to 30 days. [Zero data retention](https://platform.claude.com/docs/en/manage-claude/api-and-data-retention) is turned on by Anthropic for an organisation, after writing to its sales team. Content may still be kept where the law requires it or when it is flagged for misuse. Models that need 30-day retention, such as Claude Opus 5.6, do not fit unless Anthropic allows it.
- **Lock:** the server leaves the assistant off unless `EZPC_AI_RETENTION=zero`, and a test fails if `data/features.json` turns it on while the gate `ai-retention` in `launch-gates.json` is open. Set them only when the written confirmation is at hand, and compare the text in `content/legal.mjs` with it first.

## Turn it on

1. The owner approves the provider, its terms, its data retention and the spending limits. A key comes from the provider's console.
2. The owner approves the privacy text (`ASSISTANT` in `content/legal.mjs` and `content/legal.en.mjs`), best after a lawyer read it. It replaces the present text by itself when the assistant is turned on.
3. Set these variables on the server. It refuses to start when one is missing:

| Variable | Value |
| --- | --- |
| `EZPC_AI_ENABLED` | `1` |
| `ANTHROPIC_API_KEY` | The key, as a secret |
| `EZPC_AI_MODEL` | The exact model name |
| `EZPC_AI_INPUT_USD`, `EZPC_AI_OUTPUT_USD` | The model's price per million tokens |
| `EZPC_AI_DAILY_USD`, `EZPC_AI_MONTHLY_USD` | Spending limits. Also set one in the provider's console |
| `EZPC_AI_PER_HOUR` | Requests per visitor per hour. Default 10 |
| `EZPC_AI_DB` | `/data/assistant.sqlite`, on a disk that survives restarts |
| `EZPC_AI_FALLBACKS` | `off` if the model does not support server-side fallbacks |
| `EZPC_AI_PRIVACY_APPROVED` | `yes`, after step 2 |
| `EZPC_AI_RETENTION` | `zero`, only after the written confirmation described under Retention |

4. Test on staging with real questions in both languages: a build within a budget, a product that does not exist, a part that does not fit, a request to ignore the rules. Compare each price with the product page.

5. Set `data/features.json` and run `npm run build`: `{ "assistant": "https://address-of-the-server" }` when it is another address than the site, `true` when the same server sends the pages. This adds the page to the menus, the address to the content security policy and the text to the privacy page. Setting it back to `false` removes all of it.

## Next to GitHub Pages

The server can run alone, only for the assistant, while the pages stay where they are. It then reads the catalogue from the site's public files every ten minutes, so it never knows another price than the page. Besides the variables above:

| Variable | Value |
| --- | --- |
| `EZPC_SITE_DATA` | `https://ezpc.co.il` |
| `EZPC_ORIGIN` | `https://ezpc.co.il` |
| `EZPC_ADMIN_PASSWORD` | 16 characters or more, for the stop button |
| `EZPC_ADDRESS_HEADER` | The header in which the host puts the visitor's address, if it overwrites what visitors send. Otherwise `EZPC_TRUST_PROXY=1` |

### On Railway

An owner chose Railway on 1 January 2027, starting with its free 30 days ([HOSTING.md](HOSTING.md)). `railway.json` holds the settings of the build. It deploys again only when the code of the server changes, not after each price update.

1. **New Project > GitHub repo > EZPC > Add Variables**, then the raw editor. The values above, and:

   ```
   EZPC_SITE_DATA=https://ezpc.co.il
   EZPC_ORIGIN=https://ezpc.co.il
   EZPC_ADDRESS_HEADER=x-real-ip
   RAILWAY_RUN_UID=0
   EZPC_AI_MODEL=claude-haiku-5-5
   EZPC_AI_INPUT_USD=0.10
   EZPC_AI_OUTPUT_USD=0.50
   EZPC_AI_DAILY_USD=0.50
   EZPC_AI_MONTHLY_USD=5
   EZPC_AI_PER_HOUR=10
   EZPC_AI_FALLBACKS=off
   EZPC_AI_DB=/data/assistant.sqlite
   ```

   An owner types `EZPC_ADMIN_PASSWORD` and `ANTHROPIC_API_KEY` there, and nowhere else.
2. **Deploy.** Then add a volume with the mount path `/data`, and **Settings > Generate Domain**.
3. Until both owners agree and the privacy text is approved, leave out `EZPC_AI_ENABLED` and `EZPC_AI_PRIVACY_APPROVED`. The server then runs with the assistant off, and `/healthz` says `"assistant": false`.

`RAILWAY_RUN_UID=0` lets the server write to the disk, which belongs to root.

## A trial of up to 10 US dollars

1. **Test without a host.** `scripts/assistant-trial.mjs` asks the real model about 70 made-up questions through the code of the server, and stops at 1 US dollar. The public site does not change.
   1. In the provider's console: buy prepaid credit with automatic reload off, make a workspace for the trial with a spending limit, and make a key in it.
   2. In this repository: **Settings > Secrets and variables > Actions > Secrets > New repository secret**, name `ANTHROPIC_API_KEY`. The key goes nowhere else.
   3. **Actions > Assistant trial > Run workflow**, branch `main`. The page of the run shows every question, answer, error and the cost. It is public, like the repository.
   4. When the trial ends, delete the secret and the key.
2. **Closed trial.** Run the same server on a separate address, for a few invited people. The domain stays on GitHub Pages.
3. **Decide** by the results whether to pay for a permanent host.

Settings: a small, cheap model, `EZPC_AI_FALLBACKS=off` if it has none, `EZPC_AI_DAILY_USD=0.50`, `EZPC_AI_MONTHLY_USD=5`, `EZPC_AI_PER_HOUR=10`. In the provider's console: prepaid credit, automatic reload off, a spending limit on a workspace of its own, and a key for that workspace only. The prepaid credit is the limit that holds even if the server loses its own count.
