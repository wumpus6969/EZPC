# Assistant

Off. The site builds a computer with its own engine (`js/recommend.js`) and reads free text with fixed rules (`js/understand.js`). It says so.

When it is on, two routes on the server call a language model:

| Route | What it does |
| --- | --- |
| `/api/understand` | Turns free text into form fields. No tools. The answer must match a fixed schema |
| `/api/advise` | Answers a question in Hebrew or English. The model reads the catalogue through four tools: `search_products`, `product_details`, `check_build`, `suggest_build` |

If the server or the model fails, the page says so and everything else keeps working.

## Protection

- The key stays on the server.
- The tools only read. They return products with a current price, and compatibility from `js/compat.js`.
- Before an answer is shown, the server checks it. Every product it names by id and every shekel amount must come from the tools or the question. If not, the visitor gets an error, not the answer.
- Catalogue text and visitors' text are sent as data. The answer is shown as plain text and cannot run code.
- 500 characters per question, six model calls per answer, a limit per visitor per hour, and daily and monthly spending limits in US dollars. The cost is reserved before each call.
- Requests from other sites are refused. EZPC does not log or store questions. The dashboard shows counts, errors and cost only.
- A processor or graphics card may be named only if the tools or the visitor named it.
- An answer that fails a check goes back to the model once, with the reason. If it fails again, the visitor gets an error.
- When an answer names parts for one computer, the server runs `js/compat.js` and the prices on them again. The page shows that verdict and sum, with a link to the builder and its 3D view. The model cannot change them.

The check covers ids, amounts, and the names of processors and graphics cards. It does not prove that every sentence is right, so the panel tells visitors to check before buying.

`scripts/assistant-trial.mjs` tests the real service with 60 questions in Hebrew and English. It judges every build again by itself: each part is on sale and in its own category, the compatibility verdict, the sum and the budget.

## Turn it on

1. The owner approves the provider, its terms, its data retention and the spending limits. A key comes from the provider's console.
2. A lawyer approves the privacy text: what is sent, to whom, outside Israel, and for how long it is kept. Update `content/legal.mjs` and `content/legal.en.mjs`.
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

4. Test on staging with real questions in both languages: a build within a budget, a product that does not exist, a part that does not fit, a request to ignore the rules. Compare each price with the product page.

The question panel appears on the recommendation page by itself once the server runs with these settings. To turn it off, remove `EZPC_AI_ENABLED` and restart.

## A trial of up to 10 US dollars

1. **Test without a host.** `scripts/assistant-trial.mjs` asks the real model about 60 made-up questions through the code of the server, and stops at 1 US dollar. The public site does not change.
   1. In the provider's console: buy prepaid credit with automatic reload off, make a workspace for the trial with a spending limit, and make a key in it.
   2. In this repository: **Settings > Secrets and variables > Actions > Secrets > New repository secret**, name `ANTHROPIC_API_KEY`. The key goes nowhere else.
   3. **Actions > Assistant trial > Run workflow**, branch `main`. The page of the run shows every question, answer, error and the cost. It is public, like the repository.
   4. When the trial ends, delete the secret and the key.
2. **Closed trial.** Run the same server on a separate address, for a few invited people. The domain stays on GitHub Pages.
3. **Decide** by the results whether to pay for a permanent host.

Settings: a small, cheap model, `EZPC_AI_FALLBACKS=off` if it has none, `EZPC_AI_DAILY_USD=0.50`, `EZPC_AI_MONTHLY_USD=5`, `EZPC_AI_PER_HOUR=10`. In the provider's console: prepaid credit, automatic reload off, a spending limit on a workspace of its own, and a key for that workspace only. The prepaid credit is the limit that holds even if the server loses its own count.
