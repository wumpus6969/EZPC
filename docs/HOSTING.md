# Hosting

GitHub says Pages is "not intended for or allowed to be used as a free web-hosting service to run your online business, e-commerce site, or any other website that is primarily directed at either facilitating commercial transactions" ([limits page](https://docs.github.com/en/pages/getting-started-with-github-pages/github-pages-limits), read 30 December 2026). EZPC links to shops and may earn money later, so it should move before a commercial launch.

## Two options

| | Static host | Server (`server/`, `Dockerfile`) |
| --- | --- | --- |
| Shop, builder, comparison, guides | Yes | Yes |
| Security headers | `docs/hosting/_headers` | Built in |
| Dashboard at `/admin/` | No, only locally with `npm start` | Yes, with a password |
| Assistant | No | Yes, when turned on |
| Price updates | A GitHub job that commits to `main` | On the server, without write access to the repository |

Recommended: the server, on any host that runs a container with HTTPS and a persistent disk. Prices then update without commits, and the dashboard and assistant are available. A static host is enough for a first launch without them. No host was bought; the owner chooses and approves its terms.

**In between:** the site stays on Pages and only the assistant runs on a small server ([ASSISTANT.md](ASSISTANT.md), "Next to GitHub Pages"). This is the smallest step that turns the assistant on. It does not solve the limit of Pages above.

### Hosts for the assistant's server

Read on the providers' own pages on 31 December 2026, before tax. The server used about 165 MB of memory in a test without load. The language model is paid separately.

| Host | Price | Disk that survives restarts | Sleeps | Card |
| --- | --- | --- | --- | --- |
| [Railway](https://docs.railway.com/pricing/plans), first 30 days | $0, with $5 of use | 0.5 GB | No | No |
| Railway Free, after that | $0, with $5 of use a month | 0.5 GB | After 5 to 10 minutes | No |
| Railway Hobby | $5 a month, with $5 of use | 5 GB | No | Yes |
| [Render Free](https://render.com/docs/free) | $0 | None: the spending count is lost | After 15 minutes | No |
| [Render](https://render.com/pricing), smallest paid | $7.25 a month with a 1 GB disk | Yes | No | Not checked |
| [Fly.io](https://docs.fly.io/about/pricing), 512 MB | From $3.84 a month with a 1 GB disk, more in Europe | Yes | No | Yes, after a short trial |
| [Oracle Always Free](https://docs.oracle.com/en-us/iaas/Content/FreeTier/freetier_topic-Always_Free_Resources.htm) | $0 | Up to 200 GB | No, but idle machines may be taken back | Not checked |
| [Hetzner CX23](https://www.hetzner.com/cloud/cost-optimized/) | €5.99 a month, listed as unavailable | 40 GB | No | Not checked |

**Recommended: Railway.** It builds the `Dockerfile` from this repository, gives HTTPS and a disk, and starts free. Oracle and Hetzner are bare machines that someone must secure and update. On Railway set `RAILWAY_RUN_UID=0`, because its disk belongs to root.

A host that sleeps is fine for tests only. The page waits four seconds for `/healthz`, so the first visitor after a sleep may read that the assistant is off. Move to Hobby before the public Beta.

## When GitHub does not start the price job

GitHub may delay scheduled jobs or leave them out when it is busy ([docs](https://docs.github.com/en/actions/how-tos/troubleshoot-workflows)). The job is therefore scheduled every 20 minutes and each run reads only what is due. If that is still not enough, in this order: the server's own schedule (`EZPC_UPDATES=1`, no extra cost once there is a server), or an outside timer that starts the GitHub job with a token that an owner creates for this repository only.

## Static host

On 2 January 2027 the published files were about 1,750, the largest 13.7 MB. The price job publishes more than 500 times a month, so upload the files from the job instead of letting the host build on every commit. The whole browser suite passed on that day against `server/index.mjs`, which sends the same headers as `docs/hosting/_headers`.

Publish the HTML pages and folders, `assets/`, `js/`, `data/`, `robots.txt`, `sitemap.xml`, and `_headers` at the root. The `exclude` list in `_config.yml` names what must stay out.

## Server

`docker build -t ezpc . && docker run -p 8080:8080 -v ezpc-data:/data --env-file .env ezpc`

Put it behind the host's HTTPS proxy. Health check: `/healthz`. The server runs as one instance: its schedule and database are on one disk.

With `EZPC_UPDATES=1` it copies `data/` to the disk at the first start, reads the shops every 6 or 24 hours and rebuilds the data files. Data that fails the checks is not published. Reviewed changes to the catalogue in a later image do not replace the copy on the disk; to take them over, stop the server, back up the disk, remove `EZPC_DATA_DIR` and start.

| Variable | Use |
| --- | --- |
| `EZPC_ADMIN_PASSWORD` | Turns on `/admin/`. 16 characters or more |
| `EZPC_TRUST_PROXY=1` | Only behind one proxy that adds the visitor's address |
| `EZPC_ORIGIN` | `https://ezpc.co.il` |
| `EZPC_UPDATES=1` | Turns on scheduled updates. Needs `EZPC_DATA_DIR` |
| `EZPC_DATA_DIR` | `/data/catalogue`, on the persistent disk |
| `EZPC_AI_*`, `ANTHROPIC_API_KEY` | See [ASSISTANT.md](ASSISTANT.md) |

## Staging, backup and rollback

- **Staging:** a second container from the pull request, with its own disk, a password at the proxy and no production keys.
- **Backup:** a daily snapshot of `/data`, kept for 14 days. Restore one to staging before launch:

  ```sh
  docker run --rm --entrypoint tar -v ezpc-data:/data ezpc cz -C /data . > backup.tgz
  docker run --rm -i -u root --entrypoint tar -v ezpc-restored:/data ezpc xz -C /data < backup.tgz
  ```

- **Rollback:** start the previous image. Keep the last three. For bad data, restore the last snapshot.

## Move the domain

1. Create the account with two-factor sign-in.
2. Test the preview address: `node scripts/check-site.mjs https://preview-address`, and `curl -I` for the headers.
3. Export the current DNS records and lower their TTL a day ahead.
4. Point the domain to the new host. Wait for the certificate, then check that `http://` redirects.
5. Keep Pages configured for a week as the way back, then turn it off.
6. Update the host named in `content/legal.mjs` and `content/legal.en.mjs` and run `npm run build`.
