import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

const CPU = "amd-ryzen-7-9800x3d-8-core-am5-processor";
const PAGES = ["/", "/components/", "/monitors/", "/components/cpu/", "/phones/iphone/", "/product/?id=" + CPU, "/product/?id=aoc-q27g3xmn-bk", "/product/?id=missing", `/compare/?ids=${CPU},intel-core-i5-14400`, "/saved/", "/search/?q=9800x3d", "/search/?q=zzzz", `/builder/?cpu=${CPU}`, "/recommend/?type=pc&use=gaming&resolution=1440p", "/upgrade/?part=cpu&socket=AM4", "/guides/", "/guides/power-supply/", "/methodology/", "/contact/", "/privacy/", "/terms/", "/accessibility/", "/missing-page/", "/admin/"];
const TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa", "best-practice"];
const ready = async (page, url) => {
  await page.goto(url);
  await expect(page.locator("#app[aria-busy]")).toHaveCount(0);
};
const axe = async (page) => (await new AxeBuilder({ page }).withTags(TAGS).analyze()).violations.map(({ id, nodes }) => ({ id, target: nodes.slice(0, 3).map((node) => `${node.target} ${node.any[0]?.message ?? ""}`) }));
const overflow = (page) => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);

test.beforeEach(async ({ page }, info) => {
  const problems = (info.problems = []);
  page.on("pageerror", (error) => problems.push(error.message));
  page.on("dialog", async (dialog) => { problems.push("dialog"); await dialog.dismiss(); });
  page.on("console", (message) => message.type() === "error" && !/404/.test(message.text()) && problems.push(message.text()));
  page.on("request", (request) => new URL(request.url()).hostname !== "127.0.0.1" && problems.push(`outside request ${request.url()}`));
});
test.afterEach(({}, info) => expect(info.problems).toEqual([]));

for (const url of PAGES) test(`page: ${url}`, async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.addInitScript(() => { globalThis.shift = 0; new PerformanceObserver((list) => { for (const entry of list.getEntries()) if (!entry.hadRecentInput) globalThis.shift += entry.value; }).observe({ type: "layout-shift", buffered: true }); });
  await ready(page, url);
  await expect(page.locator("h1")).toHaveCount(1);
  expect(await page.title()).toMatch(/EZPC/);
  await page.waitForTimeout(300);
  expect(await page.evaluate(() => globalThis.shift)).toBeLessThan(0.1);
  expect(await overflow(page)).toBe(0);
  expect(await axe(page), "light").toEqual([]);
  await page.evaluate(() => { document.documentElement.dataset.theme = "dark"; });
  expect(await axe(page), "dark").toEqual([]);
  // 320 px is also what 400% zoom gives on a 1280 px screen; 200% text comes on top.
  await page.setViewportSize({ width: 320, height: 640 });
  expect(await overflow(page), "320 px").toBe(0);
  await page.evaluate(() => { document.documentElement.style.fontSize = "200%"; });
  expect(await overflow(page), "200% text").toBeLessThanOrEqual(0);
});

test("a build with the keyboard: choose, conflict, replace, own, refresh, share, undo", async ({ page }) => {
  await ready(page, "/builder/");
  const pick = async (slot, name) => {
    await page.locator(`#change-${slot}`).focus();
    await page.keyboard.press("Enter");
    await expect(page.locator("#picker-q")).toBeFocused();
    await page.keyboard.type(name);
    await page.locator(".pick").first().focus();
    await page.keyboard.press("Enter");
    await expect(page.locator("dialog")).toBeHidden();
    await expect(page.locator(`#change-${slot}`)).toBeFocused();
  };
  await pick("cpu", "9800x3d");
  await expect(page.locator(".verdict")).toContainText("עוד לא שלמה");
  await page.locator("#change-motherboard").click();
  await page.locator("#picker-fit").uncheck();
  await page.locator("#picker-q").fill("Z790");
  await expect(page.locator(".pick .bad").first()).toBeVisible();
  expect(await axe(page)).toEqual([]);
  await page.locator(".pick").first().click();
  await expect(page.locator(".verdict-incompatible")).toBeVisible();
  expect(await axe(page)).toEqual([]);
  await pick("motherboard", "B650");
  await expect(page.locator(".verdict-incompatible")).toHaveCount(0);
  await page.locator("#price-cpu").fill("1900");
  await page.locator("#price-cpu").press("Tab");
  await expect(page.locator(".cost")).toContainText("1,900");
  await page.locator("#budget").fill("1500");
  await page.locator("#budget").press("Tab");
  await expect(page.locator(".result .bad")).toContainText("400");
  await page.locator("#own-cpu").check();
  await expect(page.locator(".cost")).toContainText("0");
  await page.reload();
  await expect(page.locator("#own-cpu")).toBeChecked();
  await expect(page.locator(".slot.filled")).toHaveCount(2);
  await page.getByRole("button", { name: "התחלה מחדש" }).click();
  await expect(page.locator(".slot.filled")).toHaveCount(0);
  await page.locator("#toast button").click();
  await expect(page.locator(".slot.filled")).toHaveCount(2);
});
test("Escape closes the picker and returns to the button", async ({ page }) => {
  await ready(page, "/builder/");
  await page.locator("#change-gpu").click();
  await page.keyboard.press("Escape");
  await expect(page.locator("#change-gpu")).toBeFocused();
});
test("a shared build opens for someone else, and does not silently replace theirs", async ({ page, context }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await ready(page, `/builder/?cpu=${CPU}`);
  await page.getByRole("button", { name: "העתקת קישור להרכבה" }).click();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toContain(`cpu=${CPU}`);
  await page.evaluate(() => localStorage.setItem("ezpc-build", JSON.stringify({ parts: { cpu: "intel-core-i5-14400" } })));
  await page.reload();
  await expect(page.locator(".slot").first()).toContainText("9800X3D");
  await page.locator(".notice button").click();
  await expect(page.locator(".slot").first()).toContainText("i5-14400");
});

test("filters: whole card opens the product, back and refresh keep the state", async ({ page, isMobile }) => {
  await ready(page, "/monitors/");
  if (isMobile) await page.locator(".filter-open").click();
  const all = await page.locator(".count").textContent();
  await page.locator(".filters label", { hasText: "ASUS" }).click();
  await expect(page.locator(".count")).not.toHaveText(all);
  await expect(page).toHaveURL(/brand=ASUS/);
  const filtered = await page.locator(".count").textContent();
  await page.reload();
  await expect(page.locator(".count")).toHaveText(filtered);
  const card = page.locator(".card").first();
  await card.scrollIntoViewIfNeeded();
  const box = await card.boundingBox();
  await page.mouse.click(box.x + box.width / 2, box.y + 100);
  await expect(page).toHaveURL(/\/product\/\?id=/);
  await page.goBack();
  await expect(page.locator(".count")).toHaveText(filtered);
  await page.goBack();
  await expect(page.locator(".count")).toHaveText(all);
});
test("search: suggestions with the keyboard, results, nothing found", async ({ page }) => {
  await ready(page, "/");
  await page.locator("#q").fill("9800x3d");
  await expect(page.locator("#suggestions li").first()).toBeVisible();
  expect(await axe(page)).toEqual([]);
  await page.keyboard.press("ArrowDown");
  await expect(page.locator("#q")).toHaveAttribute("aria-activedescendant", "s-0");
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(new RegExp(CPU));
  await page.locator("#q").fill("אייפון 17");
  await page.locator(".find button").click();
  await expect(page.locator(".card-title").first()).toContainText("iPhone 17");
});
test("compare: four at most, differences only, shared address", async ({ page }) => {
  await ready(page, "/components/gpu/");
  const buttons = page.locator(".card button", { hasText: "להשוואה" });
  for (let index = 0; index < 4; index += 1) await buttons.first().click();
  await expect(page.locator("#count-compare")).toHaveText("4");
  await buttons.first().click();
  await expect(page.locator("#toast")).toContainText("4");
  await expect(page.locator("#count-compare")).toHaveText("4");
  await ready(page, "/compare/");
  await expect(page.locator("thead th")).toHaveCount(5);
  await ready(page, "/compare/?ids=iphone-18-pro-256gb,iphone-18-pro-512gb");
  await expect(page.locator("thead th")).toHaveCount(3);
  const rows = await page.locator("tbody tr").count();
  await page.locator("#diff").check();
  expect(await page.locator("tbody tr").count()).toBeLessThan(rows);
  await expect(page).toHaveURL(/ids=/);
});
test("save, add to a build and open it", async ({ page }) => {
  await ready(page, `/product/?id=${CPU}`);
  await page.getByRole("button", { name: /^שמירה/ }).click();
  await page.getByRole("button", { name: "הוספה להרכבה" }).click();
  await page.locator("#toast a").click();
  await expect(page.locator(".slot.filled")).toHaveCount(1);
  await ready(page, "/saved/");
  await expect(page.locator(".card")).toHaveCount(1);
});
test("help with choosing: Hebrew text, missing details, a build that opens", async ({ page }) => {
  await ready(page, "/recommend/");
  await page.locator("#need").fill("יש לי תקציב של 5,000 שקל ואני רוצה מחשב לגיימינג");
  await page.getByRole("button", { name: "מילוי השדות" }).click();
  await expect(page.locator("#r-budget")).toHaveValue("5000");
  await expect(page.locator("#r-resolution")).toBeFocused();
  await page.locator("#r-resolution").selectOption("1080p");
  await page.locator("form.panel button[type=submit]").click();
  await expect(page.locator(".answer .slot")).toHaveCount(8);
  await expect(page.locator(".answer .notice")).toContainText("5,000");
  await page.locator(".answer .button.primary").click();
  await expect(page.locator(".slot.filled")).toHaveCount(8);
  await expect(page.locator(".verdict-incompatible")).toHaveCount(0);
});
test("a price has a shop and a time; an old one is marked and does not count", async ({ page }) => {
  const fetched = Date.parse("2026-12-30T12:40:00Z");
  await page.clock.setFixedTime(fetched + 3_600_000);
  await ready(page, "/product/?id=aoc-q27g3xmn-bk");
  await expect(page.locator(".product-offers .price")).toContainText(/1,299.*BUG.*נבדק/s);
  await expect(page.locator(".product-offers")).toContainText("חנות אחת בלבד");
  await page.clock.setFixedTime(fetched + 48 * 3_600_000);
  await ready(page, "/product/?id=aoc-q27g3xmn-bk");
  await expect(page.locator(".price.seen")).toContainText("ייתכן שהשתנה");
  await page.clock.setFixedTime(fetched + 20 * 24 * 3_600_000);
  await ready(page, "/product/?id=aoc-q27g3xmn-bk");
  await expect(page.locator(".product-offers .price")).toContainText("אין מחיר מאומת");
});
test("old addresses lead to the new pages; blocked storage and failed data are handled", async ({ page }, info) => {
  await page.goto(`/product.html?id=${CPU}`);
  await expect(page).toHaveURL(`/product/?id=${CPU}`);
  await page.addInitScript(() => Object.defineProperty(window, "localStorage", { get() { throw new Error("blocked"); } }));
  await ready(page, `/builder/?cpu=${CPU}`);
  await expect(page.locator(".slot.filled")).toHaveCount(1);
  await page.route("**/data/catalog/monitor.json", (route) => route.abort());
  await page.goto("/monitors/");
  await expect(page.locator("[role=alert] button")).toBeVisible();
  info.problems.length = 0; // The failed request is the point of this step.
});
test("skip link, menu and theme with the keyboard", async ({ page }) => {
  await ready(page, "/");
  await page.keyboard.press("Tab");
  await expect(page.locator(".skip")).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page.locator("#main")).toBeFocused();
  await page.locator("#menu summary").focus();
  await page.keyboard.press("Enter");
  await expect(page.locator(".menu-panel")).toBeVisible();
  expect(await axe(page)).toEqual([]);
  await page.keyboard.press("Escape");
  await expect(page.locator("#menu summary")).toBeFocused();
  await expect(page.locator(".menu-panel")).toBeHidden();
  await page.locator("#theme").click();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
});
test("without JavaScript the text pages work", async ({ browser }) => {
  const context = await browser.newContext({ javaScriptEnabled: false });
  const page = await context.newPage();
  await page.goto("http://127.0.0.1:4173/guides/monitor/");
  await expect(page.locator("article")).toContainText("IPS");
  await context.close();
});
