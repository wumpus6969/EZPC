// The parts of the home page below the showroom: the computer that opens, the budget, the wall of categories and the price gaps.
import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

test.beforeEach(async ({ page }, info) => {
  await page.route("**/data/features.json", (route) => route.fulfill({ json: { assistant: false } }));
  const problems = (info.problems = []);
  page.on("pageerror", (error) => problems.push(error.message));
  page.on("console", (message) => message.type() === "error" && !/404|downloadable font/.test(message.text()) && problems.push(message.text()));
  // The prices in the files are from the day of the last check. The clock of the page stands shortly after it.
  const { newest } = await (await page.request.get("/data/home.json")).json();
  await page.clock.setFixedTime(new Date(Date.parse(newest) + 60_000));
});
test.afterEach(({}, info) => expect(info.problems).toEqual([]));
const choose = (page, value) => page.addInitScript((wish) => localStorage.setItem("ezpc-graphics", wish), value);
const number = (text) => Number(text.replace(/[^\d]/g, ""));
const slide = (page, value) => page.locator("#plan-budget").evaluate((input, to) => { input.value = to; input.dispatchEvent(new Event("input", { bubbles: true })); }, String(value));

test("budget: a real build inside it, other parts for another budget, and the very same parts in the builder", async ({ page }) => {
  await choose(page, "performance"); // Without 3D the tool is the same.
  await page.goto("/");
  await page.locator("#plan-budget").scrollIntoViewIfNeeded();
  const parts = page.locator("#plan-parts li"), sum = page.locator("#plan-sum strong"), open = page.locator("#plan-open");
  await expect(open).toBeVisible({ timeout: 20_000 });
  const read = async () => { await page.waitForTimeout(700); return { total: number(await sum.textContent()), prices: (await parts.locator("strong").allTextContents()).map(number), href: await open.getAttribute("href") }; };
  const first = await read();
  expect(first.total).toBeLessThanOrEqual(8500);
  expect(first.prices.reduce((a, b) => a + b, 0)).toBe(first.total);
  await slide(page, 16000);
  await expect(open).not.toHaveAttribute("href", first.href);
  const second = await read();
  expect(second.total).toBeGreaterThan(first.total);
  expect(second.total).toBeLessThanOrEqual(16000);
  // Too little money is said plainly, with the real price of the cheapest build.
  await slide(page, 2500);
  await expect(page.locator("#tour")).toHaveAttribute("data-over", "");
  const low = await read();
  await expect(page.locator(".budget [role=status]")).toContainText(low.total.toLocaleString("en-US"));
  await page.locator('.plan-use input[value="study"]').check({ force: true });
  await expect(page.locator(".plan-resolution")).toBeHidden();
  await expect(open).not.toHaveAttribute("href", low.href);
  const last = await read();
  const ids = [...new URL(last.href, "http://x").searchParams].filter(([name]) => name !== "budget").map(([, id]) => id).sort();
  await open.click();
  await expect(page).toHaveURL(/\/builder\//);
  await expect(page.locator(".slot.filled")).toHaveCount(ids.length);
  const there = await page.locator(".slot.filled .slot-main a[href*='id=']").evaluateAll((links) => links.map((link) => new URL(link.href).searchParams.get("id")).sort());
  expect(there).toEqual(ids);
  expect(number(await page.locator(".result .sum strong").textContent())).toBe(last.total);
});

test("the computer opens while the page goes down, closes on the way back, and nothing holds the scroll", async ({ page }) => {
  await choose(page, "balanced");
  // Only what the page asks of the scene is checked here. Drawing it depends on the computer.
  await page.route(/js\/hall\/(tour|stage)\.js/, (route) => route.fulfill({ contentType: "text/javascript", body: route.request().url().includes("tour") ? "export const createTour = () => (globalThis.scene = { view: {}, loads: 0, load(parts) { this.loads += 1; this.parts = parts; }, go(view) { Object.assign(this.view, view); }, warm: async () => {}, shown() {}, pale() {}, level() {}, draw() {}, at: () => [200, 300], end() {} });" : "" }));
  await page.goto("/");
  const tour = page.locator("#tour");
  await page.waitForTimeout(500);
  test.skip(!(await tour.evaluate((node) => node.classList.contains("live"))), "this browser cannot draw 3D here");
  const to = (share) => page.evaluate((part) => { const node = document.querySelector("#tour"); scrollTo({ top: node.offsetTop + (node.offsetHeight - innerHeight) * part, behavior: "instant" }); }, share);
  const open = () => page.evaluate(() => globalThis.scene?.view.open);
  await to(0.02);
  await expect(tour).toHaveClass(/\blit\b/);
  await expect.poll(open).toBe(0);
  await to(0.48); await expect.poll(open).toBe(1);
  await expect(page.locator(".tags")).toHaveClass(/\bon\b/);
  await expect(page.locator(".tags li")).toHaveCount(8);
  await to(0.3); await expect.poll(open).toBeLessThan(1);
  await to(0.05); await expect.poll(open).toBe(0);
  // The budget beat shows the computer that was built, and another budget changes it.
  await to(0.95);
  await expect(page.locator("#plan-open")).toBeVisible({ timeout: 20_000 });
  const before = await page.evaluate(() => globalThis.scene.parts.gpu?.id);
  await slide(page, 17000);
  await expect.poll(() => page.evaluate(() => globalThis.scene.parts.gpu?.id)).not.toBe(before);
  // The keyboard reaches a label and the page shows it.
  await to(0.02); await page.locator(".tags a").first().focus();
  await expect(page.locator(".tags")).toHaveClass(/\bon\b/);
});

test("prices: eight parts add up, categories start at a checked price, and a gap is the highest less the lowest", async ({ page }) => {
  await choose(page, "performance");
  await page.goto("/");
  await expect(page.locator(".tags li")).toHaveCount(8);
  await expect(page.locator("#across > li").first()).toBeAttached();
  const prices = (await page.locator(".tags strong").allTextContents()).map(number);
  expect(prices).toHaveLength(8);
  expect(number(((await page.locator("#tour-sum").textContent()).match(/₪?\s?[\d,]{4,}/) ?? [""])[0])).toBe(prices.reduce((a, b) => a + b, 0));
  for (const text of await page.locator("[data-low]").allTextContents()) expect(number(text)).toBeGreaterThan(0);
  const rows = page.locator("#across > li");
  expect(await rows.count()).toBeGreaterThan(2);
  for (const row of await rows.all()) {
    const [low, high] = (await row.locator(".beam > span").evaluateAll((all) => all.map((node) => node.firstChild.textContent))).map(number);
    expect(number(await row.locator(".save strong").textContent())).toBe(high - low);
    expect(high).toBeGreaterThan(low);
  }
  for (const theme of ["light", "dark"]) {
    await page.evaluate((name) => { document.documentElement.dataset.theme = name; }, theme);
    await page.waitForTimeout(500);
    const { violations } = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa", "best-practice"]).analyze();
    expect(violations.map(({ id, nodes }) => `${theme} ${id}: ${nodes.slice(0, 3).map(({ target }) => target)}`)).toEqual([]);
  }
});
