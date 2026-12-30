# Assistant

Off. The site reads requests with fixed rules in the browser (`js/understand.js`) and says so.

When it is on, `server/assistant.mjs` sends the visitor's text to a language model. The answer is only a filled-in form: use, budget, resolution, system. The products, the compatibility check and the budget check always come from the catalog and `js/recommend.js`. If the server or the model fails, the page goes back to the fixed rules.

## Protection

- The key stays on the server. The browser never sees it.
- The model has no tools and no access to data. Its answer must match a fixed schema, and unknown values are dropped.
- 500 characters per request, a limit per visitor per hour, and daily and monthly spending limits in US dollars. The cost is reserved before each call.
- Requests from other sites are refused. Visitors' text is not logged or stored by EZPC.

The code was tested with the official SDK against a local stand-in, not against the real service. Test quality with real Hebrew requests before opening it to visitors.

## Turn it on

1. Owner approves the provider, its terms, its data retention and the spending limits. A key comes from the provider's console.
2. A lawyer approves the privacy text: what is sent, to whom, outside Israel, and for how long it is kept. Update `content/legal.mjs`.
3. Set these variables on the server:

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

The server refuses to start when one is missing. To turn it off, remove `EZPC_AI_ENABLED` and restart.
