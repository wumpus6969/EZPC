# Hosting

GitHub says Pages is "not intended for or allowed to be used as a free web-hosting service to run your online business, e-commerce site, or any other website that is primarily directed at either facilitating commercial transactions" ([limits page](https://docs.github.com/en/pages/getting-started-with-github-pages/github-pages-limits), read 30 December 2026). EZPC links to shops and may earn money later, so it should move before a commercial launch.

## Two options

| | Static host | Server (`server/`, `Dockerfile`) |
| --- | --- | --- |
| Shop, builder, comparison, guides | Yes | Yes |
| Security headers | `docs/hosting/_headers` | Built in |
| Dashboard at `/admin/` | No, only locally with `npm start` | Yes, with a password |
| Assistant | No | Yes, when turned on |

Start with a static host that allows commercial use. Move to the server when you want the online dashboard or the assistant. No host was bought or checked for price; the owner chooses and approves its terms.

## Static host

Publish the HTML pages and folders, `assets/`, `js/`, `data/`, `robots.txt`, `sitemap.xml`, and `_headers` at the root. The `exclude` list in `_config.yml` names what must stay out.

## Server

`docker build -t ezpc . && docker run -p 8080:8080 -v ezpc-data:/data --env-file .env ezpc`

Put it behind the host's HTTPS proxy. Health check: `/healthz`. The files are part of the image, so a price update needs a new deployment.

| Variable | Use |
| --- | --- |
| `EZPC_ADMIN_PASSWORD` | Turns on `/admin/`. 16 characters or more |
| `EZPC_TRUST_PROXY=1` | Only behind one proxy that adds the visitor's address |
| `EZPC_ORIGIN` | `https://ezpc.co.il` |
| `EZPC_AI_*`, `ANTHROPIC_API_KEY` | See [ASSISTANT.md](ASSISTANT.md) |

## Move the domain

1. Create the account with two-factor sign-in.
2. Test the preview address: `node scripts/check-site.mjs https://preview-address`, and `curl -I` for the headers.
3. Export the current DNS records and lower their TTL a day ahead.
4. Point the domain to the new host. Wait for the certificate, then check that `http://` redirects.
5. Keep Pages configured for a week as the way back, then turn it off.
6. Update the host named in `content/legal.mjs` and run `npm run build`.
