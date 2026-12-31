// node scripts/next-scope.mjs   What the next price run has to read: full, known, popular, or skip.
// GitHub starts scheduled runs hours late and leaves some out. So a run does not trust its place in the schedule: it
// looks at when each kind of scan last finished. A run that has nothing to do reads no shop.
import { pathToFileURL } from "node:url";
import { readJson } from "./lib/catalog.mjs";

const SLACK = 2; // Hours. A run may come a little before the time is up, because the next one may be late.

export function nextScope({ scans = {} } = {}, { fullHours, popularHours }, now = Date.now()) {
  const since = (...scopes) => (now - Math.max(0, ...scopes.map((scope) => Date.parse(scans[scope]) || 0))) / 3_600_000;
  if (since("full") >= fullHours - SLACK) return "full";
  // Half way between two full scans, so that no price is older than 24 hours.
  if (since("full", "known") >= fullHours / 2 - SLACK) return "known";
  return since("full", "known", "popular") >= popularHours - SLACK / 2 ? "popular" : "skip";
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) console.log(nextScope(await readJson("status", {}), await readJson("update-policy")));
