# Hosting

GitHub says Pages is "not intended for or allowed to be used as a free web-hosting service to run your online business, e-commerce site, or any other website that is primarily directed at either facilitating commercial transactions" ([limits page](https://docs.github.com/en/pages/getting-started-with-github-pages/github-pages-limits), read 30 December 2026). EZPC links to retailers and may earn money later, so it should move before a commercial launch. Pages also cannot send custom security headers.

| | GitHub Pages | Cloudflare Pages | Netlify |
| --- | --- | --- | --- |
| Commercial use | Not for this purpose | Confirm in current terms | Confirm in current terms and plan |
| Response headers | No | `_headers` file | `_headers` file |
| Preview per pull request | No | Yes | Yes |
| Price | Free | Confirm current plan | Confirm current plan |

**Recommendation:** Cloudflare Pages, after an owner confirms its terms and price. The table's Cloudflare and Netlify columns come from general knowledge and were not checked against their sites.

## Move

1. An owner creates the account with two-factor sign-in and approves terms and cost.
2. Publish only the site: `*.html`, `*.css`, `js/`, `assets/`, `data/`, plus `docs/hosting/_headers` at the root.
3. Test the preview address: pages load, `curl -I` shows every header, an unknown path returns 404.
4. Export the current DNS records and lower their TTL a day ahead.
5. Point the domain to the new host. Wait for the certificate, then check that `http://` redirects to `https://`.
6. Keep Pages configured for a week as the way back, then turn it off.
7. Update the host named in `privacy.html`.

Do not add HSTS preload until every subdomain supports HTTPS.
