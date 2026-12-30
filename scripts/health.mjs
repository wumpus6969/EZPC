// node scripts/health.mjs [--before <data folder>]   The state of the shops, prices and links, as a Markdown table.
// With --before it also compares with the data that is on the site now. Exit code 1: too much would disappear, so do
// not publish.
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";
import { adminData } from "../server/admin.mjs";
import { readJson } from "./lib/catalog.mjs";

export const MAX_LOSS = 0.25;
const HOUR = 3_600_000;
const live = ({ offers }) => Object.values(offers).filter((offer) => !offer.missingSince).length;

export function loss(before, after) {
  const [was, is] = [live(before), live(after)];
  return { was, is, tooMuch: is === 0 || is < was * (1 - MAX_LOSS) };
}

// The next time that one of the daily "minute hour[,hour] * * *" lines comes up, in UTC.
export function nextRun(crons, now = Date.now()) {
  const times = crons.flatMap((cron) => {
    const [minute, hours] = cron.split(" ");
    return hours.split(",").map((hour) => {
      const at = new Date(now).setUTCHours(Number(hour), Number(minute), 0, 0);
      return at > now ? at : at + 24 * HOUR;
    });
  });
  return times.length ? new Date(Math.min(...times)).toISOString() : null;
}

export function report({ retailers, totals, links }, { next, change } = {}) {
  const active = retailers.filter(({ retailer }) => retailer.enabled);
  const failed = active.filter(({ scan }) => !scan || ["failed", "refused"].includes(scan.result));
  const last = active.map(({ scan }) => scan?.lastSuccess).filter(Boolean).sort().at(-1);
  const time = (text) => (text ? `${text.slice(0, 16).replace("T", " ")} UTC` : "never");
  const cell = (text) => String(text ?? "").replace(/[|\r\n]/g, " ").slice(0, 160);
  const rows = [
    ["Last successful read", time(last)], ["Next run", next ? time(next) : "unknown"], ["Active shops", active.length], ["Shops that failed", failed.length],
    ["Products with a current price", totals.selling], ["Current offers", totals.fresh], ["Products with two or more shops", totals.shared],
    ["Comparison coverage", totals.selling ? `${((totals.shared / totals.selling) * 100).toFixed(1)}%` : "0%"],
    ["Expired prices", totals.stale], ["Offers that left the shop", totals.missing], ["Broken links", links.broken.length],
    ...(change ? [["Offers before and after", `${change.was} → ${change.is}${change.tooMuch ? " (too many disappeared)" : ""}`]] : []),
  ];
  return `## Prices\n\n| | |\n| --- | --- |\n${rows.map(([name, value]) => `| ${name} | ${value} |`).join("\n")}\n\n| Shop | Result | Current | Expired | Last success | Problem |\n| --- | --- | --- | --- | --- | --- |\n${active.map(({ retailer, scan, fresh, stale }) => `| ${retailer.id} | ${scan?.result ?? "not read"} | ${fresh} | ${stale} | ${time(scan?.lastSuccess)} | ${cell(scan?.error ?? scan?.failed.find((item) => item.itemId === "catalogue")?.reason)} |`).join("\n")}\n`;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const { values } = parseArgs({ options: { before: { type: "string" } } });
  const workflow = await readFile(new URL("../.github/workflows/update-data.yml", import.meta.url), "utf8").catch(() => "");
  const change = values.before ? loss(JSON.parse(await readFile(join(values.before, "prices.json"), "utf8")), await readJson("prices")) : null;
  console.log(report(await adminData(), { next: nextRun([...workflow.matchAll(/- cron: "([^"]+)"/g)].map((match) => match[1])), change }));
  if (change?.tooMuch) {
    console.error(`Not published: ${change.was} offers would become ${change.is}.`);
    process.exitCode = 1;
  }
}
