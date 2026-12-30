// node scripts/check-site.mjs [https://ezpc.co.il]   Is the public site up, secure and current, shop by shop?
import { shopProblem } from "./lib/shop-health.mjs";

const site = process.argv[2] ?? "https://ezpc.co.il";
const problems = [];
const get = (path, options) => fetch(site + path, { signal: AbortSignal.timeout(20_000), ...options });
try {
  const home = await get("/");
  if (!home.ok || !(await home.text()).includes("EZPC")) problems.push(`home page: HTTP ${home.status}`);
  if ((await get("/no-such-page/")).status !== 404) problems.push("an unknown page does not return 404");
  const plain = await fetch(site.replace("https:", "http:"), { redirect: "manual", signal: AbortSignal.timeout(20_000) });
  if (!plain.headers.get("location")?.startsWith("https:")) problems.push("http does not redirect to https");
  const [shown, rules, status, { retailers }] = await Promise.all(["home", "cost-rules", "status", "retailers"].map(async (name) => (await get(`/data/${name}.json`)).json()));
  if (!shown.newest || Date.now() - Date.parse(shown.newest) > rules.freshnessHours * 3_600_000) problems.push(`no price from the last ${rules.freshnessHours} hours`);
  for (const { id } of retailers.filter((retailer) => retailer.enabled)) {
    const problem = shopProblem({ scan: status.retailers[id] }, rules);
    if (problem) problems.push(`${id}: ${problem}`);
  }
} catch (error) {
  problems.push(`${error.message}${error.cause ? ` (${error.cause.code ?? error.cause.message})` : ""}`);
}
console.log(problems.length ? `${site}\n- ${problems.join("\n- ")}` : `${site} is up, secure and current.`);
process.exitCode = problems.length ? 1 : 0;
