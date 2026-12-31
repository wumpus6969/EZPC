// node scripts/health.mjs [--before <data folder>] [--problems <file>]   The state of the shops, prices and links, as a Markdown table.
// With --before it also compares with the data that is on the site now. Exit code 1: too much would disappear, so do
// not publish. --problems writes the shops that need attention, one per line.
import { readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";
import { adminData } from "../server/admin.mjs";
import { readJson } from "./lib/catalog.mjs";
import { shopProblem } from "./lib/shop-health.mjs";

export const MAX_LOSS = 0.25;
const HOUR = 3_600_000;
const live = ({ offers }, id) => Object.values(offers).filter((offer) => !offer.missingSince && (!id || offer.retailerId === id)).length;

export function loss(before, after) {
  const [was, is] = [live(before), live(after)];
  return { was, is, tooMuch: is === 0 || is < was * (1 - MAX_LOSS) };
}

// The shops that need attention. before and after: prices.json of the site now and of this update.
export const shopProblems = ({ retailers, freshnessHours }, { before, after, now } = {}) => retailers.filter(({ retailer }) => retailer.enabled).flatMap(({ retailer, scan, fresh }) => {
  const reason = shopProblem({ scan, fresh, ...(before ? { was: live(before, retailer.id), is: live(after, retailer.id) } : {}) }, { freshnessHours, now });
  return reason ? [{ id: retailer.id, reason: reason.replace(/\s+/g, " ").slice(0, 300) }] : [];
});

// The next time that one of the daily "minute[,minute] hour[,hour] * * *" lines comes up, in UTC. An hour may be *.
export function nextRun(crons, now = Date.now()) {
  const times = crons.flatMap((cron) => {
    const [minutes, hours] = cron.split(" ");
    return (hours === "*" ? [...Array(24).keys()] : hours.split(",")).flatMap((hour) => minutes.split(",").map((minute) => {
      const at = new Date(now).setUTCHours(Number(hour), Number(minute), 0, 0);
      return at > now ? at : at + 24 * HOUR;
    }));
  });
  return times.length ? new Date(Math.min(...times)).toISOString() : null;
}

export function report({ retailers, totals, links }, { next, change, problems = [] } = {}) {
  const active = retailers.filter(({ retailer }) => retailer.enabled);
  const last = active.map(({ scan }) => scan?.lastSuccess).filter(Boolean).sort().at(-1);
  const time = (text) => (text ? `${text.slice(0, 16).replace("T", " ")} UTC` : "never");
  const cell = (text) => String(text ?? "").replace(/[|\r\n]/g, " ").slice(0, 160);
  const rows = [
    ["Last successful read", time(last)], ["Next run", next ? time(next) : "unknown"], ["Active shops", active.length], ["Shops that need attention", problems.length],
    ["Products with a current price", totals.selling], ["Current offers", totals.fresh], ["Products with two or more shops", totals.shared],
    ["Comparison coverage", totals.selling ? `${((totals.shared / totals.selling) * 100).toFixed(1)}%` : "0%"],
    ["Expired prices", totals.stale], ["Offers that left the shop", totals.missing], ["Broken links", links.broken.length],
    ...(change ? [["Offers before and after", `${change.was} → ${change.is}${change.tooMuch ? " (too many disappeared)" : ""}`]] : []),
  ];
  return `## Prices\n\n| | |\n| --- | --- |\n${rows.map(([name, value]) => `| ${name} | ${value} |`).join("\n")}\n\n| Shop | Result | Current | Expired | Last success | Problem |\n| --- | --- | --- | --- | --- | --- |\n${active.map(({ retailer, scan, fresh, stale }) => `| ${retailer.id} | ${scan?.result ?? "not read"} | ${fresh} | ${stale} | ${time(scan?.lastSuccess)} | ${cell(problems.find((problem) => problem.id === retailer.id)?.reason)} |`).join("\n")}\n`;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const { values } = parseArgs({ options: { before: { type: "string" }, problems: { type: "string" } } });
  const workflow = await readFile(new URL("../.github/workflows/update-data.yml", import.meta.url), "utf8").catch(() => "");
  const [data, after] = [await adminData(), await readJson("prices")];
  const before = values.before && JSON.parse(await readFile(join(values.before, "prices.json"), "utf8"));
  const change = before ? loss(before, after) : null;
  const problems = shopProblems(data, { before, after });
  if (values.problems) await writeFile(values.problems, problems.map(({ id, reason }) => `${id}\t${reason}\n`).join(""));
  console.log(report(data, { next: nextRun([...workflow.matchAll(/- cron: "([^"]+)"/g)].map((match) => match[1])), change, problems }));
  if (change?.tooMuch) {
    console.error(`Not published: ${change.was} offers would become ${change.is}.`);
    process.exitCode = 1;
  }
}
