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

test("pictures mode: every part of the opened computer has its full name and price, and no card covers another or the words", async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem("ezpc-graphics", "performance still"));
  await page.goto("/");
  const tour = page.locator("#tour");
  await expect(tour).not.toHaveClass(/live/);
  await page.locator("#plan-parts").scrollIntoViewIfNeeded();
  await expect(page.locator("#plan-parts li")).toHaveCount(8, { timeout: 20000 });
  const more = page.locator("#tour-more"); // On a narrow screen the parts of the example wait behind a button.
  if (await more.isVisible()) await more.click();
  await expect(page.locator(".tags a").first()).toBeVisible();
  const found = await tour.evaluate((node) => {
    const all = [...node.querySelectorAll(".tags a, .bill a, .beat h2, #tour-sum")].map((item) => ({ name: item.textContent, box: item.getBoundingClientRect() }));
    const over = [];
    all.forEach((one, i) => all.slice(i + 1).forEach((two) => { if (Math.min(one.box.right, two.box.right) - Math.max(one.box.left, two.box.left) > 1 && Math.min(one.box.bottom, two.box.bottom) - Math.max(one.box.top, two.box.top) > 1) over.push([one.name, two.name]); }));
    return { over, cut: [...node.querySelectorAll(".tags .part-name")].filter((name) => name.scrollHeight > name.clientHeight + 2 || name.scrollWidth > name.clientWidth + 2).map((name) => name.textContent), wide: document.documentElement.scrollWidth - document.documentElement.clientWidth };
  });
  expect(found).toEqual({ over: [], cut: [], wide: 0 });
  expect((await new AxeBuilder({ page }).include("#tour").analyze()).violations).toEqual([]);
});

test("the logo: its gates open at a press, the home page goes to the top, and nothing moves for visitors who want less movement", async ({ page }) => {
  // Without the 3D room: a test computer draws it so slowly that no other movement can end. Leaving waits for the data of the page.
  await choose(page, "performance");
  const ready = () => expect(page.locator("#tour .tags li")).toHaveCount(8, { timeout: 15000 });
  await page.goto("/");
  await ready();
  const logo = page.locator(".top .brand");
  await logo.click();
  await expect(page.locator(".wave").first()).toBeAttached();
  await expect(page.locator(".wave")).toHaveCount(0);
  await page.goto("/contact/", { waitUntil: "networkidle" });
  await logo.click();
  await expect(page).toHaveURL(/\/$/);
  await expect(page.locator(".hero")).toBeVisible();
  await ready();
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  await ready();
  await logo.click();
  await expect(page.locator(".wave")).toHaveCount(0);
});

test("our own pictures carry a stamp, so a new picture is never hidden behind an old copy", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("#tour .tags li")).toHaveCount(8);
  const plain = await page.evaluate(() => [...document.images].map((image) => image.getAttribute("src")).filter((address) => /^\/assets\/(hall|products|soon|spin)\//.test(address) && !/\?v=\w{8}$/.test(address)));
  expect(plain).toEqual([]);
});

test("a phone held sideways: the parts stand in a tidy list beside the picture, and a turn keeps the place in the page", async ({ page }) => {
  await choose(page, "performance"); // A test computer has no graphics card, and the 3D would hold the page for seconds.
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await expect(page.locator("#tour .tags li")).toHaveCount(8, { timeout: 15000 });
  const wall = () => page.locator(".wall").evaluate((node) => Math.round(node.getBoundingClientRect().top));
  // The page above still grows while it loads, so the visitor scrolls until the place holds.
  await expect(async () => {
    await page.locator(".wall").evaluate((node) => scrollBy({ top: node.getBoundingClientRect().top - 80, behavior: "instant" }));
    await page.waitForTimeout(600);
    expect(Math.abs((await wall()) - 80)).toBeLessThan(40);
  }).toPass({ timeout: 15000 });
  await page.setViewportSize({ width: 844, height: 390 });
  await expect.poll(async () => Math.abs((await wall()) - 80)).toBeLessThan(60);
  await page.locator("#tour-more").evaluate((button) => button.click());
  await expect(page.locator(".tags a").first()).toBeVisible();
  const found = await page.locator("#tour").evaluate((node) => {
    const all = [...node.querySelectorAll(".tags a, .bill a, .beat h2, #tour-sum, .tour-view")].map((item) => item.getBoundingClientRect());
    return { over: all.some((one, i) => all.slice(i + 1).some((two) => Math.min(one.right, two.right) - Math.max(one.left, two.left) > 1 && Math.min(one.bottom, two.bottom) - Math.max(one.top, two.top) > 1)), wide: document.documentElement.scrollWidth - document.documentElement.clientWidth };
  });
  expect(found).toEqual({ over: false, wide: 0 });
});

test("a phone held sideways has no 3D in the part that opens, and gets it back when it stands", async ({ page }) => {
  await choose(page, "balanced");
  const tour = page.locator("#tour");
  await page.setViewportSize({ width: 844, height: 390 });
  await page.goto("/");
  await expect(page.locator("#tour .tags li")).toHaveCount(8, { timeout: 15000 });
  await expect(tour).not.toHaveClass(/live/);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForTimeout(1500);
  test.skip(!(await tour.evaluate((node) => node.classList.contains("live"))), "this browser cannot draw 3D here");
  await page.setViewportSize({ width: 844, height: 390 });
  await expect(tour).not.toHaveClass(/live/, { timeout: 15000 });
});

// The same scene for every test: only what the page shows beside it matters here.
const plainScene = (page) => page.route(/js\/hall\/(tour|stage)\.js/, (route) => route.fulfill({ contentType: "text/javascript", body: route.request().url().includes("tour") ? "export const createTour = () => ({ load() {}, go() {}, warm: async () => {}, shown() {}, pale() {}, level() {}, draw() {}, at: () => [200, 300], end() {} });" : "" }));
const WISHES = [["gaming", "1440p", 8500], ["gaming", "1080p", 5000], ["gaming", "4k", 20000], ["study", null, 4500], ["content", null, 12000], ["gaming", "4k", 2500]];
// Sets the three choices, waits for their answer and reads what the visitor sees of it.
async function plan(page, [use, resolution, budget]) {
  await page.evaluate(([what, sharp, money]) => {
    const form = document.querySelector("form[data-plan]");
    form.querySelector(`[name=use][value="${what}"]`).checked = true;
    if (sharp) form.querySelector(`[name=resolution][value="${sharp}"]`).checked = true;
    form.elements.budget.value = money;
    form.dispatchEvent(new Event("input", { bubbles: true }));
  }, [use, resolution, budget]);
  await expect(page.locator("#plan-open")).toHaveAttribute("href", new RegExp(`budget=${budget}(&|$)`), { timeout: 20_000 });
  await page.waitForTimeout(700); // The sum runs to its new value.
  return page.evaluate(() => ({ parts: [...document.querySelectorAll("#plan-parts li")].map((item) => [item.dataset.slot, new URL(item.querySelector("a").href).searchParams.get("id"), item.querySelector("strong").textContent]), sum: document.querySelector("#plan-sum strong").textContent, text: document.querySelector(".budget [role=status]").textContent, href: document.querySelector("#plan-open").getAttribute("href") }));
}

test("pictures mode: the example is marked and stands apart, and the sum belongs to the parts beside it", async ({ page }) => {
  await choose(page, "performance");
  await page.goto("/");
  const more = page.locator("#tour-more"), example = page.locator(".tags a").first(), own = page.locator("#plan-for");
  await page.locator("#plan-budget").scrollIntoViewIfNeeded();
  await expect(page.locator("#plan-parts li")).toHaveCount(8, { timeout: 20_000 });
  await expect(page.locator(".sample")).toBeVisible();
  await expect(own).toContainText("8,500");
  await expect(own).toContainText("1440p");
  if (page.viewportSize().width < 1200) { // One list of prices on the screen, until the visitor asks for the other.
    await expect(example).toBeHidden();
    await expect(more).toHaveAttribute("aria-expanded", "false");
    await more.click();
    await expect(example).toBeVisible();
    await expect(more).toHaveAttribute("aria-expanded", "true");
    await more.click();
    await expect(example).toBeHidden();
  }
  for (const wish of WISHES) {
    const seen = await plan(page, wish);
    expect(seen.parts.map(([, , price]) => number(price)).reduce((a, b) => a + b, 0), String(wish)).toBe(number(seen.sum));
    await expect(own).toHaveText(number(seen.sum) > wish[2] ? /^(?!.*₪)/ : new RegExp(wish[2].toLocaleString("en-US")));
    if (wish[1]) await expect(own).toContainText(wish[1], { ignoreCase: true }); else await expect(own).not.toContainText(/1080p|1440p|4K/);
  }
  expect((await new AxeBuilder({ page }).include("#tour").analyze()).violations).toEqual([]);
});

test("pictures mode: the same choices give the same build as with 3D, and the studio gets its parts and prices", async ({ page, context }) => {
  await choose(page, "performance");
  await page.goto("/");
  await page.locator("#plan-budget").scrollIntoViewIfNeeded();
  const light = [];
  for (const wish of WISHES) light.push(await plan(page, wish));
  expect(new Set(light.map(({ href }) => href)).size).toBe(WISHES.length);
  // The studio shows the very parts and prices of the last choice.
  const last = light.at(-1);
  await page.locator("#plan-open").click();
  await expect(page).toHaveURL(/\/builder\//);
  await expect(page.locator(".slot.filled")).toHaveCount(last.parts.length);
  const there = await page.locator(".slot.filled .slot-main a[href*='id=']").evaluateAll((links) => links.map((link) => new URL(link.href).searchParams.get("id")).sort());
  expect(there).toEqual(last.parts.map(([, id]) => id).sort());
  expect(number(await page.locator(".result .sum strong").textContent())).toBe(number(last.sum));
  // The regular mode. Its home page has neither the mark nor the button: it shows one build at a time.
  await page.evaluate(() => localStorage.clear());
  const rich = await context.newPage();
  await rich.clock.setFixedTime(await page.evaluate(() => Date.now()));
  await rich.route("**/data/features.json", (route) => route.fulfill({ json: { assistant: false } }));
  await plainScene(rich);
  await choose(rich, "balanced");
  await rich.goto("/");
  await rich.waitForTimeout(500);
  test.skip(!(await rich.locator("#tour").evaluate((node) => node.classList.contains("live"))), "this browser cannot draw 3D here");
  await rich.evaluate(() => { const node = document.querySelector("#tour"); scrollTo({ top: node.offsetTop + (node.offsetHeight - innerHeight) * 0.95, behavior: "instant" }); });
  for (const name of [".sample", "#tour-more", "#plan-for"]) await expect(rich.locator(name)).toBeHidden();
  for (const [index, wish] of WISHES.entries()) expect(await plan(rich, wish)).toEqual(light[index]);
});

test("pictures mode: prices that do not load leave no parts, sum or link of a build behind", async ({ page }, info) => {
  await choose(page, "performance");
  await page.route("**/data/**/gpu*.json", (route) => route.abort());
  await page.goto("/");
  await page.locator("#plan-budget").scrollIntoViewIfNeeded();
  await expect(page.locator(".budget [role=status]")).not.toBeEmpty({ timeout: 20_000 });
  await expect(page.locator(".budget [role=status]")).toHaveText(/לא נטענו/, { timeout: 20_000 });
  await expect(page.locator("#plan-open")).toBeHidden();
  await expect(page.locator("#plan-parts li")).toHaveCount(0);
  await expect(page.locator("#plan-for")).toBeHidden();
  info.problems.length = 0; // The failed request itself is the test.
});
