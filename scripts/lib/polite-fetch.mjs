// Reads public pages of one permitted retailer: robots.txt first, one request at a time, a fixed
// pause between requests, an honest user agent, and a full stop when the site refuses.
// There is no retry with another identity, no proxy rotation and no challenge solving.
import { parseRobots, robotsRules } from "./robots.mjs";

export const AGENT = "EZPCBot";
const USER_AGENT = `${AGENT}/1.0 (+https://ezpc.co.il/methodology/; price comparison; low rate)`;
const MAX_BYTES = 6_000_000;
const CHALLENGE = /_Incapsula_Resource|cf-challenge|Attention Required! \| Cloudflare|g-recaptcha-response|captcha-delivery|Are you a human/i;

export class RefusedError extends Error { name = "RefusedError"; }
export class PageError extends Error { name = "PageError"; }
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

export async function openRetailer(host, { delayMs = 1500, timeoutMs = 30_000, fetchFn = fetch, sleep = wait } = {}) {
  const origin = `https://${host}`;
  let last = 0;
  let requests = 0;
  async function request(path, attempt = 1) {
    const pause = last + delayMs - Date.now();
    if (last && pause > 0) await sleep(pause);
    last = Date.now();
    requests += 1;
    let response;
    try {
      response = await fetchFn(origin + path, { headers: { "user-agent": USER_AGENT, "accept-language": "he,en;q=0.7" }, redirect: "manual", signal: AbortSignal.timeout(timeoutMs) });
    } catch (error) {
      if (attempt >= 3) throw new PageError(`${path}: ${error.name}`);
      await sleep(delayMs * 2 ** attempt);
      return request(path, attempt + 1);
    }
    if ([401, 403, 429, 451].includes(response.status)) throw new RefusedError(`${host} refused the request (HTTP ${response.status})`);
    if (response.status >= 500 && attempt < 3) {
      await sleep(delayMs * 2 ** attempt);
      return request(path, attempt + 1);
    }
    if (response.status !== 200) throw new PageError(`${path}: HTTP ${response.status}`);
    const body = await response.text();
    if (body.length > MAX_BYTES) throw new PageError(`${path}: page too large`);
    if (body.length < 60_000 && CHALLENGE.test(body)) throw new RefusedError(`${host} answered with a challenge page`);
    return body;
  }
  const robots = robotsRules(parseRobots(await request("/robots.txt")), AGENT);
  delayMs = Math.max(delayMs, robots.delay * 1000);
  return {
    get requests() { return requests; },
    allows: robots.allows,
    async page(path) {
      if (!path.startsWith("/") || path.startsWith("//")) throw new PageError(`${path}: not a path on this site`);
      if (!robots.allows(path)) throw new PageError(`${path}: disallowed by robots.txt`);
      return request(path);
    },
  };
}
