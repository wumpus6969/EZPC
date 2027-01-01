import AxeBuilder from "@axe-core/playwright";
import { readFileSync } from "node:fs";
import { expect, test } from "@playwright/test";
import { store, priceOf, DATA_TIME } from "../unit/helpers.mjs";
import { bestOffer } from "../../js/pricing.js";

// Products are chosen from the data, so a daily price update does not break the tests.
const selling = store.products.filter((product) => priceOf(product) !== null);
const first = (test, what) => { const found = selling.find(test); if (!found) throw new Error(`no ${what} on sale`); return found.id; };
const CPU = first((product) => product.category === "cpu" && /9800X3D$/.test(product.name), "9800X3D");
const CPU2 = first((product) => product.category === "cpu" && /i5-14400\b/.test(product.name), "i5-14400");
const SHARED = first((product) => bestOffer(product, store.rules).retailers > 1, "product in two shops");
const UNPRICED = store.products.find((product) => product.category === "monitor" && !product.offers.length)?.id;
const PHONES = selling.filter((product) => product.modelName.endsWith("iPhone 18 Pro")).slice(0, 2).map((product) => product.id);
const PAGES = ["/", "/components/", "/monitors/", "/components/cpu/", "/components/cpu/?brand=AMD&max=1500&sort=price-asc", "/phones/iphone/", `/product/?id=${CPU}`, `/product/?id=${SHARED}`, `/product/?id=${UNPRICED}`, "/product/?id=missing", `/compare/?ids=${CPU},${CPU2}`, "/saved/", "/assistant/", "/search/?q=9800x3d", "/search/?q=zzzz", `/builder/?cpu=${CPU}&budget=5000`, "/recommend/?type=pc&use=gaming&resolution=1440p&budget=8000", "/recommend/?type=phone&budget=3000", "/upgrade/?part=cpu&socket=AM4", "/guides/", "/guides/power-supply/", "/methodology/", "/contact/", "/privacy/", "/terms/", "/accessibility/"];
const TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa", "best-practice"];
const ready = async (page, url) => {
  await page.goto(url);
  await expect(page.locator("#app[aria-busy]")).toHaveCount(0);
};
// Safari reports a data file that is still loading when the page is left as an error.
const settled = (page) => page.waitForLoadState("networkidle");
// Under the fixed header a link counts as a small target, and on a phone the search row slides back after a scroll up.
const atTop = async (page) => {
  await page.evaluate(() => scrollTo({ top: 0, behavior: "instant" }));
  await expect(page.locator("html.find-off")).toHaveCount(0);
  await page.locator(".top .find").evaluate((find) => Promise.all(find.getAnimations().map((animation) => animation.finished)));
};
// Colours are measured when a short movement is over, as a reader sees them. A movement without an end is not waited for.
const calm = (page) => page.evaluate(async () => { const short = () => document.getAnimations().filter((one) => one.playState === "running" && one.timeline === document.timeline && one.effect?.getComputedTiming().endTime < 3000); for (let i = 0; i < 5 && short().length; i += 1) await Promise.allSettled(short().map((one) => one.finished)); });
const axe = async (page, off = []) => (await calm(page), await new AxeBuilder({ page }).withTags(TAGS).disableRules(off).analyze()).violations.map(({ id, nodes }) => ({ id, target: nodes.slice(0, 3).map((node) => `${node.target} ${node.any[0]?.message ?? ""}`) }));
// Empty when the page fits its width. Otherwise the kinds of element without which it would fit, outermost first.
const overflow = (page) => page.evaluate(() => {
  const root = document.documentElement;
  if (root.scrollWidth <= root.clientWidth) return [];
  const size = `${root.scrollWidth} > ${root.clientWidth}`;
  const kinds = Map.groupBy(document.querySelectorAll("body *"), (node) => `${node.tagName}.${node.getAttribute("class") ?? ""}`);
  return [size, ...[...kinds].filter(([, nodes]) => {
    for (const node of nodes) node.setAttribute("hidden", "");
    const fits = nodes.every((node) => getComputedStyle(node).display === "none") && root.scrollWidth <= root.clientWidth;
    for (const node of nodes) node.removeAttribute("hidden");
    return fits;
  }).map(([kind]) => kind).slice(-10)];
});

test.beforeEach(async ({ page }, info) => {
  await page.clock.setFixedTime(DATA_TIME + 60_000); // Prices are current at this time.
  // The tests never ask the real assistant. A test that needs it answers for it.
  await page.route("**/data/features.json", (route) => route.fulfill({ json: { assistant: false } }));
  const problems = (info.problems = []);
  page.on("pageerror", (error) => problems.push(error.message));
  page.on("dialog", async (dialog) => { problems.push("dialog"); await dialog.dismiss(); });
  // Firefox reports a font that is still loading when the page is left: 2152398850 is NS_BINDING_ABORTED. Any other font failure counts.
  page.on("console", (message) => message.type() === "error" && !/404|downloadable font: download failed .* status=2152398850 /.test(message.text()) && problems.push(message.text()));
  // Safari keeps the icons of its video player in blob: addresses of the page itself.
  page.on("request", (request) => !/^(?:blob:)?http:\/\/127\.0\.0\.1:/.test(request.url()) && problems.push(`outside request ${request.url()}`));
});
test.afterEach(({}, info) => expect(info.problems).toEqual([]));

for (const base of ["", "/en"]) for (const url of [...PAGES, ...(base ? [] : ["/missing-page/", "/admin/"])]) test(`page: ${base}${url}`, async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.addInitScript(() => { globalThis.shift = 0; try { new PerformanceObserver((list) => { for (const entry of list.getEntries()) if (!entry.hadRecentInput) globalThis.shift += entry.value; }).observe({ type: "layout-shift", buffered: true }); } catch { /* Chromium only. */ } });
  await ready(page, base + url);
  await expect(page.locator("html")).toHaveAttribute("dir", base ? "ltr" : "rtl");
  await expect(page.locator("h1")).toHaveCount(1);
  expect(await page.title()).toMatch(/EZPC/);
  // English pages hold no Hebrew, except the name of the other language and words marked as Hebrew, such as a shop's own warranty text.
  if (base) expect(await page.evaluate(() => { const found = []; const walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT); while (walk.nextNode()) if (/[א-ת]/.test(walk.currentNode.data) && !walk.currentNode.parentElement.closest("[lang=he], script")) found.push(walk.currentNode.data.trim()); for (const node of document.querySelectorAll("[aria-label],[title],[placeholder],[alt]")) for (const name of ["aria-label", "title", "placeholder", "alt"]) if (/[א-ת]/.test(node.getAttribute(name) ?? "") && !node.closest("[lang=he]")) found.push(node.getAttribute(name)); return found.slice(0, 5); }), "Hebrew on an English page").toEqual([]);
  await page.waitForTimeout(300);
  expect(await page.evaluate(() => globalThis.shift)).toBeLessThan(0.1);
  expect(await overflow(page)).toEqual([]);
  expect(await axe(page), "light").toEqual([]);
  await page.evaluate(() => { document.documentElement.dataset.theme = "dark"; });
  expect(await axe(page), "dark").toEqual([]);
  // 320 px is also what 400% zoom gives on a 1280 px screen; 200% text comes on top.
  for (const width of [768, 1440, 320]) {
    await page.setViewportSize({ width, height: 800 });
    expect(await overflow(page), `${width} px`).toEqual([]);
  }
  await page.evaluate(() => { document.documentElement.style.fontSize = "200%"; });
  expect(await overflow(page), "200% text").toEqual([]);
});

test("the language follows the visitor's choice", async ({ page }, info) => {
  await ready(page, `/product/?id=${CPU}`);
  await page.locator("[data-lang-link], a[hreflang=en]").first().click();
  await expect(page).toHaveURL(`/en/product/?id=${CPU}`);
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
  await expect(page.locator(".buy").first()).toContainText("Buy at");
  await settled(page);
  await page.goto("/");
  await page.waitForURL("/en/");
  await settled(page);
  await page.locator("a[hreflang=he]").first().click();
  await expect(page).toHaveURL("/");
  await settled(page);
  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("lang", "he");
  await settled(page);
  // Safari reports the scripts of a page that the redirect left before they arrived.
  info.problems = info.problems.filter((problem) => !/Importing a module script failed/.test(problem));
});
test("every offer leads to the shop's own product page, and never through us", async ({ page }) => {
  const hosts = JSON.parse(readFileSync(new URL("../../data/retailers.json", import.meta.url))).retailers.flatMap((shop) => shop.hosts);
  for (const url of ["/keyboards/?page=9", "/headphones/?page=9", `/product/?id=${SHARED}`]) {
    await ready(page, url);
    const links = await page.locator("a.buy").evaluateAll((nodes) => nodes.map((node) => [node.href, node.rel]));
    expect(links.length).toBeGreaterThan(1);
    for (const [href, rel] of links) { expect(hosts).toContain(new URL(href).hostname); expect(href).toMatch(/^https:/); expect(rel).toContain("noopener"); }
  }
});
const MANY = [...selling].sort((a, b) => bestOffer(b, store.rules).retailers - bestOffer(a, store.rules).retailers)[0];
const SINGLE = first((product) => new Set(product.offers.filter((offer) => offer.price.state === "fresh").map((offer) => offer.retailerId)).size === 1, "product in one shop");
for (const base of ["", "/en"]) test(`comparison: cheapest first, gaps, sorting and narrowing ${base || "/he"}`, async ({ page }) => {
  await ready(page, `${base}/product/?id=${MANY.id}`);
  const amounts = () => page.locator(".offer .cell-price strong").evaluateAll((nodes) => nodes.map((node) => Number(node.textContent.replace(/[^\d.]/g, ""))));
  const prices = await amounts();
  expect(prices.length).toBeGreaterThan(2);
  expect(prices).toEqual([...prices].sort((a, b) => a - b));
  expect(Math.round(prices[0])).toBe(Math.round(bestOffer(MANY, store.rules).price));
  await expect(page.locator(".offer.lowest")).toHaveCount(1);
  // Each row leads to that shop's own page of this product.
  const links = await page.locator(".offer .buy").evaluateAll((nodes) => nodes.map((node) => node.href));
  for (const href of links) expect(MANY.offers.map((offer) => new URL(offer.url).href)).toContain(href);
  expect(new Set(links).size).toBe(links.length);
  await page.locator("#offer-sort").selectOption("warranty");
  expect((await amounts()).sort((a, b) => a - b)).toEqual(prices);
  const chip = page.locator(".offer-tools .chip").first();
  if (await chip.count()) {
    await chip.click();
    await expect(chip).toHaveAttribute("aria-pressed", "true");
    expect(await page.locator(".offer").count()).toBeLessThan(prices.length);
    await chip.click();
    expect(await page.locator(".offer").count()).toBe(prices.length);
  }
  // Part way down, the fixed header covers whatever scrolls under it, and axe counts that as a small target.
  await page.evaluate(() => scrollTo({ top: 0, behavior: "instant" }));
  await expect.poll(() => page.evaluate(() => scrollY)).toBe(0);
  expect(await axe(page)).toEqual([]);
  for (const width of [320, 375, 390, 430, 768, 1024, 1280]) { await page.setViewportSize({ width, height: 800 }); expect(await overflow(page), `${width}px`).toEqual([]); }
});
test("one shop is shown as a single offer and never as the lowest price", async ({ page }) => {
  await ready(page, `/product/?id=${SINGLE}`);
  await expect(page.locator("#offers .notice")).toContainText("הצעה אחת");
  await expect(page.locator(".buy-box .badge.good, .offer.lowest")).toHaveCount(0);
});
test("lists show only products with a current price; two shops are compared on the product page", async ({ page }) => {
  await ready(page, "/components/cpu/");
  await expect(page.locator(".card")).not.toHaveCount(0);
  await expect(page.locator(".card .price.none, .card .price.seen")).toHaveCount(0);
  expect(await page.locator(".card .price strong").count()).toBe(await page.locator(".card").count());
  await ready(page, `/product/?id=${SHARED}`);
  expect(await page.locator(".offer").count()).toBeGreaterThan(1);
});
test("the price range and the sort order", async ({ page, isMobile }) => {
  await ready(page, "/components/gpu/");
  if (isMobile) await page.locator(".filter-open").click();
  await page.locator("#price-max").fill("3000");
  await page.locator("#price-max").press("Tab");
  await expect(page).toHaveURL(/max=3000/);
  await page.locator("#sort").selectOption("price-asc");
  const prices = await page.locator(".card .price strong").evaluateAll((nodes) => nodes.map((node) => Number(node.textContent.replace(/[^\d]/g, ""))));
  expect(prices.every((price) => price <= 3000)).toBe(true);
  expect(prices).toEqual([...prices].sort((a, b) => a - b));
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
    await expect(page.locator(".picker")).toBeHidden();
    await expect(page.locator(`#change-${slot}`)).toBeFocused();
  };
  await pick("cpu", "9800x3d");
  await expect(page.locator(".verdict")).toContainText("עוד לא שלמה");
  await page.locator("#change-motherboard").click();
  await page.locator("#picker-fit").uncheck();
  await page.locator("#picker-q").fill("Z790");
  await expect(page.locator(".pick .bad").first()).toBeVisible();
  expect(await axe(page)).toEqual([]);
  await page.locator(".pick:has(.bad)").first().click();
  await expect(page.locator(".verdict-incompatible")).toBeVisible();
  expect(await axe(page)).toEqual([]);
  await pick("motherboard", "B650");
  await expect(page.locator(".verdict-incompatible")).toHaveCount(0);
  const total = async () => Number((await page.locator(".sum strong").textContent()).replace(/[^\d]/g, ""));
  const both = await total();
  await page.locator("#budget").fill("500");
  await page.locator("#budget").press("Tab");
  await expect(page.locator(".result .bad")).toBeVisible();
  await page.locator("#own-cpu").check();
  expect(await total()).toBeLessThan(both);
  await page.reload();
  await expect(page.locator("#own-cpu")).toBeChecked();
  await expect(page.locator(".slot.filled")).toHaveCount(2);
  await page.getByRole("button", { name: "התחלה מחדש" }).click();
  await expect(page.locator(".slot.filled")).toHaveCount(0);
  await page.locator("#toast button").click();
  await expect(page.locator(".slot.filled")).toHaveCount(2);
});
const piece = (category) => first((product) => product.category === category, category);
test("the 3D view: opens on request, a part is chosen and replaced, and the page works without it", async ({ page }) => {
  test.setTimeout(90_000); // Software drawing on a machine without a graphics card.
  await page.emulateMedia({ reducedMotion: "reduce" });
  const library = [];
  page.on("request", (request) => request.url().includes("/js/vendor/") && library.push(request.url()));
  await ready(page, `/builder/?cpu=${CPU}&gpu=${piece("gpu")}&case=${piece("case")}`);
  expect(library, "nothing is loaded before it is asked for").toEqual([]);
  const panel = page.locator(".scene-panel");
  const opener = panel.locator(".scene-head button");
  await opener.click();
  // A test machine without WebGL gets the text instead. With WebGL, a missing picture is a failure.
  if (!(await page.evaluate(() => Boolean(document.createElement("canvas").getContext("webgl2"))))) {
    test.info().annotations.push({ type: "note", description: "no WebGL here: only the fallback was checked" });
    await expect(panel).toContainText("אי אפשר להציג");
    await expect(page.locator("#change-gpu")).toBeVisible();
    return;
  }
  await expect(panel.locator("canvas")).toBeVisible({ timeout: 30_000 });
  await expect(opener).toHaveAttribute("aria-expanded", "true");
  await expect(panel).toContainText("לא דגמים רשמיים");
  await page.locator("#scene-gpu").click();
  await expect(page.locator("#scene-gpu")).toHaveAttribute("aria-pressed", "true");
  await expect(panel.locator(".scene-info")).toContainText("₪");
  await panel.locator(".scene-info button").first().click();
  await expect(page.locator("dialog[open]")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(panel.locator(".scene-info button").first()).toBeFocused(); // Back to where the visitor was.
  expect(await overflow(page)).toEqual([]);
  await atTop(page);
  expect(await axe(page)).toEqual([]);
  await opener.click();
  await expect(panel.locator("canvas")).toHaveCount(0);
  await page.evaluate(() => { HTMLCanvasElement.prototype.getContext = () => null; });
  await opener.click();
  await expect(panel).toContainText("אי אפשר להציג");
  await expect(page.locator("#change-gpu")).toBeVisible();
});

test("help with choosing: a monitor and a tablet, in both languages", async ({ page }) => {
  for (const [base, type, extra] of [["", "monitor", "use=gaming&budget=2000"], ["/en", "tablet", "budget=2500"]]) {
    await ready(page, `${base}/recommend/?type=${type}&${extra}`);
    await expect(page.locator(".answer .card").first()).toBeVisible();
    expect(await axe(page)).toEqual([]);
  }
});

test("the picker filters by the facts of the part and by price, and every filter can be taken back", async ({ page }) => {
  await ready(page, "/builder/");
  await page.locator("#change-storage").click();
  const phone = await page.locator("#picker-filter").isVisible();
  const side = page.locator("#picker-side");
  if (phone) { await expect(side).toBeHidden(); await page.locator("#picker-filter").click(); }
  for (const key of ["driveKind", "capacityGb", "placement", "interface"]) await expect(side.locator(`details[data-key="${key}"]`)).toHaveCount(1);
  const ssd = side.locator('details[data-key="driveKind"] .check', { hasText: "SSD" }).locator("input");
  await ssd.focus();
  await page.keyboard.press("Space");
  await expect(ssd).toBeChecked();
  await expect(ssd).toBeFocused();
  await side.locator('details[data-key="capacityGb"] .check', { hasText: "2TB" }).locator("input").check();
  const prices = () => page.locator(".pick-price").evaluateAll((nodes) => nodes.map((node) => Number(node.textContent.replace(/[^\d]/g, ""))));
  const before = await prices();
  const limit = before[Math.floor(before.length / 2)];
  await page.locator("#picker-max").pressSequentially(String(limit));
  await expect(page.locator("#picker-max")).toBeFocused();
  // On a phone the button floats over the filters until the end of the panel is in view.
  if (phone) await page.locator("#picker-fit").evaluate((node) => node.scrollIntoView({ block: "end", behavior: "instant" }));
  for (const theme of ["light", "dark"]) {
    await page.evaluate((name) => { document.documentElement.dataset.theme = name; }, theme);
    expect(await axe(page), theme).toEqual([]);
  }
  if (phone) { await page.locator("#picker-done").click(); await expect(side).toBeHidden(); expect(await overflow(page)).toEqual([]); }
  const after = await prices();
  expect(after.length).toBeGreaterThan(0);
  expect(after.every((price) => price > 0 && price <= limit)).toBe(true);
  for (const text of await page.locator(".pick-text").allTextContents()) expect(text).toContain("2TB");
  await expect(page.locator(".picker .active-filters .chip")).toHaveCount(4);
  await page.locator("#picker-clear").click();
  await expect(page.locator("#picker-max")).toHaveValue("");
  await expect(page.locator(".picker .active-filters")).toBeHidden();
  // Another part has its own filters, and a chosen part narrows what is offered.
  await page.keyboard.press("Escape");
  await page.locator("#change-memory").click();
  if (phone) await page.locator("#picker-filter").click();
  await expect(side.locator('details[data-key="memoryType"]')).toHaveCount(1);
  await expect(side.locator('details[data-key="driveKind"]')).toHaveCount(0);
});
test("Escape closes the picker and returns to the button", async ({ page }) => {
  await ready(page, "/builder/");
  await page.locator("#change-gpu").click();
  await page.keyboard.press("Escape");
  await expect(page.locator("#change-gpu")).toBeFocused();
});
test("a shared build opens for someone else, and does not silently replace theirs", async ({ page, context }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]).catch(() => test.skip(true, "This browser has no clipboard permission"));
  await ready(page, `/builder/?cpu=${CPU}`);
  await page.getByRole("button", { name: "העתקת קישור להרכבה" }).click();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toContain(`cpu=${CPU}`);
  await page.evaluate((id) => localStorage.setItem("ezpc-build", JSON.stringify({ parts: { cpu: id } })), CPU2);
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
  await settled(page);
  await page.reload();
  await expect(page.locator(".count")).toHaveText(filtered);
  await settled(page);
  const card = page.locator(".card").first();
  await card.scrollIntoViewIfNeeded();
  const box = await card.boundingBox();
  await page.mouse.click(box.x + box.width / 2, box.y + 100);
  await expect(page).toHaveURL(/\/product\/\?id=/);
  await settled(page);
  await page.goBack();
  await expect(page.locator(".count")).toHaveText(filtered);
  await settled(page);
  await page.goBack();
  await expect(page.locator(".count")).toHaveText(all);
});
test("stock: only products that the store says are in stock", async ({ page, isMobile }) => {
  const unsure = selling.find((product) => product.offers.every((offer) => offer.price.availability !== "in-stock"));
  test.skip(!unsure, "every product is in stock today");
  await ready(page, `/product/?id=${unsure.id}`);
  await page.locator("#crumbs a").last().click();
  if (isMobile) await page.locator(".filter-open").click();
  const all = await page.locator(".count").textContent();
  await page.locator("#flag-stock").check();
  await expect(page.locator(".count")).not.toHaveText(all);
  await expect(page).toHaveURL(/stock=1/);
});
test("search: suggestions with the keyboard, results, nothing found", async ({ page }) => {
  await ready(page, "/");
  await settled(page);
  await page.locator("#q").fill("9800x3d");
  await expect(page.locator("#suggestions li").first()).toBeVisible();
  expect(await axe(page)).toEqual([]);
  await page.keyboard.press("ArrowDown");
  await expect(page.locator("#q")).toHaveAttribute("aria-activedescendant", "s-0");
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(new RegExp(CPU));
  await settled(page);
  await page.locator("#q").fill("אייפון 17");
  await page.locator(".find button").click();
  await expect(page.locator(".card-title").first()).toContainText("iPhone 17");
});
test("compare: four at most, differences only, shared address", async ({ page }) => {
  await ready(page, "/components/gpu/");
  const buttons = page.locator('.card button[aria-pressed=false][aria-label^="להשוואה"]');
  for (let index = 0; index < 4; index += 1) await buttons.first().click();
  await expect(page.locator("#count-compare")).toHaveText("4");
  await buttons.first().click();
  await expect(page.locator("#toast")).toContainText("4");
  await expect(page.locator("#count-compare")).toHaveText("4");
  await ready(page, "/compare/");
  await expect(page.locator("thead th")).toHaveCount(5);
  await ready(page, `/compare/?ids=${PHONES}`);
  await expect(page.locator("thead th")).toHaveCount(3);
  const rows = await page.locator("tbody tr").count();
  await page.locator("#diff").check();
  expect(await page.locator("tbody tr").count()).toBeLessThan(rows);
  await expect(page).toHaveURL(/ids=/);
});
test("save, add to a build and open it", async ({ page }) => {
  await ready(page, `/product/?id=${CPU}`);
  await page.getByRole("button", { name: /^שמירה/ }).first().click();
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
  await expect(page.locator(".answer .notice")).toHaveCount(0);
  expect(Number((await page.locator(".sum strong").textContent()).replace(/[^\d]/g, ""))).toBeLessThanOrEqual(5000);
  await expect(page.locator(".option")).not.toHaveCount(0);
  await page.locator(".answer .button.primary").click();
  await expect(page.locator(".slot.filled")).toHaveCount(8);
  await expect(page.locator(".verdict-incompatible")).toHaveCount(0);
});
test("English text fills the form too, and the assistant panel stays away while the server is off", async ({ page }) => {
  await ready(page, "/en/recommend/");
  await page.locator("#need").fill("gaming pc for 1440p, budget 8000 shekels");
  await page.getByRole("button", { name: "Fill in the fields" }).click();
  await expect(page.locator("#r-budget")).toHaveValue("8000");
  await page.locator("form.panel button[type=submit]").click();
  await expect(page.locator(".answer .slot")).toHaveCount(8);
  await expect(page.locator(".assist")).toHaveCount(0);
});
test("the assistant panel: an answer with a product link, a limit and a failure", async ({ page }, info) => {
  await page.route("**/data/features.json", (route) => route.fulfill({ json: { assistant: true } }));
  let status = 200;
  await page.route("**/api/advise", (route) => route.fulfill(status === 200 ? { json: { answer: "<b>טקסט</b> פשוט", products: [{ id: CPU, name: "AMD Ryzen 7 9800X3D" }, { id: "../x", name: "x" }] } } : { status, json: { error: "x" } }));
  await ready(page, "/recommend/?type=pc&use=gaming&resolution=1440p&budget=8000");
  const ask = async () => { await page.locator("#ask").fill("מה ההבדל?"); await page.locator(".assist button[type=submit]").click(); };
  await ask();
  await expect(page.locator(".assist-log")).toContainText("<b>טקסט</b> פשוט");
  await expect(page.locator(".assist-reply .card")).toHaveCount(1);
  await atTop(page);
  expect(await axe(page)).toEqual([]);
  status = 429; await ask();
  await expect(page.locator(".assist-log")).toContainText("מגבלת השאלות");
  status = 502; await ask();
  await expect(page.locator(".assist-log")).toContainText("לא זמין כרגע");
  info.problems.length = 0; // The refused requests are the point of this step.
});
test("the assistant: the visitor is told first, and the question stays nowhere in the browser", async ({ page, context }) => {
  await page.route("**/data/features.json", (route) => route.fulfill({ json: { assistant: true } }));
  const requests = [];
  page.on("request", (request) => requests.push([request.url(), request.postData() ?? ""]));
  await page.route("**/api/advise", (route) => route.fulfill({ json: { answer: "ANSWERWORD", products: [] } }));
  for (const [path, words] of [["/assistant/", ["ספק בינה מלאכותית חיצוני", "עלולה לטעות", "רפואי", "רשות", "לא שומר", "עשוי לשמור"]], ["/en/assistant/", ["outside artificial intelligence provider", "can be wrong", "medical", "optional", "does not keep", "may keep"]]]) {
    await ready(page, `${path}?q=FROMLINK`);
    await expect(page.locator("#ask")).toHaveValue(""); // A question in an address would reach the host's log.
    await expect(page.locator("#ask")).toHaveAttribute("aria-describedby", "ask-note");
    for (const word of words) await expect(page.locator("#ask-note")).toContainText(word);
    await expect(page.locator("#ask-note a")).toHaveAttribute("href", /\/privacy\/#assistant$/);
    requests.length = 0;
    await page.locator("#ask").fill("SECRETWORD");
    expect(requests.filter(([, body]) => body.includes("SECRET"))).toEqual([]); // Nothing leaves before the button is pressed.
    await page.locator(".assist button[type=submit]").click();
    await expect(page.locator(".assist-log")).toContainText("ANSWERWORD");
    expect(requests.filter(([url, body]) => `${url}${body}`.includes("SECRETWORD")).map(([url]) => new URL(url).pathname)).toEqual(["/api/advise"]);
    const kept = await page.evaluate(async () => JSON.stringify([{ ...localStorage }, { ...sessionStorage }, location.href, history.state, document.cookie, await indexedDB.databases(), await caches.keys()]));
    expect(kept).not.toMatch(/SECRETWORD|ANSWERWORD/);
    expect(await context.cookies()).toEqual([]);
    await page.reload();
    await expect(page.locator("#ask")).toBeVisible();
    await expect(page.locator("main")).not.toContainText("ANSWERWORD");
  }
});
test("the assistant page: a build, a comparison and offers are drawn from the site's own data", async ({ page }, info) => {
  await page.route("**/data/features.json", (route) => route.fulfill({ json: { assistant: true } }));
  const name = "AMD Ryzen 7 9800X3D";
  let reply = { answer: "שני מעבדים.", products: [{ id: CPU, name }, { id: CPU2, name: "x" }], show: { compare: [CPU, CPU2], links: [{ kind: "guide", path: "/guides/bios-version/" }, { kind: "x", path: "//evil.test" }] } };
  const sent = [];
  await page.route("**/api/advise", (route) => { sent.push(route.request().postDataJSON()); return reply ? route.fulfill({ json: reply }) : route.fulfill({ status: 503, json: { error: "budget" } }); });
  await ready(page, "/assistant/");
  await page.locator(".assist-start button").first().click();
  expect(sent).toEqual([]); // An example only fills the field, so that the note is read before anything is sent.
  await expect(page.locator("#ask")).toBeFocused();
  await page.locator(".assist button[type=submit]").click();
  await expect(page.locator(".assist-reply .compare thead th")).toHaveCount(3);
  await expect(page.locator(".assist-reply a[href='/guides/bios-version/']")).toHaveCount(1);
  await expect(page.locator("a[href*='evil']")).toHaveCount(0);
  await expect(page.locator(".assist-start")).toHaveCount(0);
  await atTop(page);
  expect(await axe(page)).toEqual([]);
  reply = { answer: "הצעה.", products: [{ id: SHARED, name: "x" }], show: { offers: SHARED } };
  await page.locator("#ask").fill("איפה הכי זול?");
  await page.locator("#ask").press("Enter");
  await expect(page.locator(".assist-reply").nth(1).locator(".assist-slot").nth(1)).toContainText("₪");
  expect(sent[1].turns).toHaveLength(1);
  reply = null;
  await page.locator("#ask").fill("ועוד שאלה");
  await page.locator("#ask").press("Enter");
  await expect(page.locator(".assist-reply").nth(2)).toContainText("סיים את המכסה");
  for (const width of [320, 768]) {
    await page.setViewportSize({ width, height: 800 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), `width ${width}`).toBeLessThanOrEqual(0);
  }
  info.problems.length = 0; // The refused request is the point of the last step.
});
test("a price has a shop and a time; an old one is marked and does not count", async ({ page }) => {
  await ready(page, `/product/?id=${CPU}`);
  await expect(page.locator(".price").first()).toContainText(/₪.*נבדק היום/s);
  await page.clock.setFixedTime(DATA_TIME + 48 * 3_600_000);
  await ready(page, `/product/?id=${CPU}`);
  await expect(page.locator(".price.seen").first()).toBeVisible();
  await ready(page, "/components/cpu/");
  await expect(page.locator(".card")).toHaveCount(0);
  await page.locator("#app .empty button").click();
  await expect(page.locator(".card .price.seen").first()).toBeVisible();
  await page.clock.setFixedTime(DATA_TIME + 20 * 24 * 3_600_000);
  await ready(page, `/product/?id=${CPU}`);
  await expect(page.locator(".price.none").first()).toBeVisible();
});
test("old addresses lead to the new pages; blocked storage and failed data are handled", async ({ page }, info) => {
  await page.goto(`/product.html?id=${CPU}`);
  await expect(page).toHaveURL(`/product/?id=${CPU}`);
  await page.addInitScript(() => Object.defineProperty(window, "localStorage", { get() { throw new Error("blocked"); } }));
  await ready(page, `/builder/?cpu=${CPU}`);
  await expect(page.locator(".slot.filled")).toHaveCount(1);
  await page.route("**/data/shop/monitor.json", (route) => route.abort());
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
  await page.locator("#menu-open").focus();
  await page.keyboard.press("Enter");
  await expect(page.locator(".menu-close")).toBeFocused();
  // target-size counts a link that is half scrolled out of the menu as too small.
  expect(await axe(page, ["target-size"])).toEqual([]);
  await page.keyboard.press("Escape");
  await expect(page.locator("#menu-open")).toBeFocused();
  await expect(page.locator("#menu")).toBeHidden();
  await page.locator("#theme").click();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
});
// Opens the menu from deep inside a page: it has to fill the height of the screen at the edge where reading starts.
const drawer = async (page) => {
  const before = await page.evaluate(() => { window.scrollTo({ top: 1400, behavior: "instant" }); return window.scrollY; });
  await page.waitForTimeout(80);
  // A press at the button's place on the screen: locator.click() would first scroll the page itself.
  const spot = await page.locator("#menu-open").boundingBox();
  expect(spot.y).toBeGreaterThanOrEqual(0);
  expect(spot.y + spot.height).toBeLessThan(120);
  await page.mouse.click(spot.x + spot.width / 2, spot.y + spot.height / 2);
  await expect(page.locator(".menu-close")).toBeFocused();
  await page.locator("#menu").evaluate((menu) => Promise.all(menu.getAnimations().map((animation) => animation.finished))); // the slide-in
  const seen = await page.evaluate(() => {
    const { left, right, top, bottom } = document.querySelector("#menu").getBoundingClientRect();
    const close = document.querySelector(".menu-close").getBoundingClientRect();
    return { gap: document.dir === "rtl" ? document.documentElement.clientWidth - right : left, top, below: innerHeight - bottom, width: right - left, closeInside: close.top >= 0 && close.left >= left && close.right <= right, wide: document.querySelector("#menu").scrollWidth - document.querySelector("#menu").clientWidth };
  });
  expect(Math.abs(seen.gap)).toBeLessThan(2);
  expect(Math.abs(seen.top)).toBeLessThan(2);
  expect(Math.abs(seen.below)).toBeLessThan(2);
  expect(seen.width).toBeLessThan(page.viewportSize().width - 40);
  expect(seen.closeInside).toBe(true);
  expect(seen.wide).toBeLessThanOrEqual(0);
  return before;
};
for (const base of ["", "/en"]) test(`menu: opens on the screen from every scrolled page type ${base || "/he"}`, async ({ page }) => {
  test.slow();
  for (const url of ["/", "/components/", "/components/gpu/", `/product/?id=${SHARED}`, `/compare/?ids=${CPU},${CPU2}`, "/builder/", "/recommend/", "/search/?q=rtx", "/guides/power-supply/", "/privacy/"]) {
    await ready(page, base + url);
    await page.waitForLoadState("networkidle"); // Rows that load late move the page by themselves.
    const before = await drawer(page);
    await page.keyboard.press("Escape");
    await expect(page.locator("#menu")).toBeHidden();
    await expect.poll(async () => Math.abs(await page.evaluate(() => scrollY) - before), `scroll position on ${url}`).toBeLessThan(2);
  }
});
test("menu: every phone width, groups, inner scrolling, a still page behind and three ways to close", async ({ page }) => {
  test.slow();
  for (const [width, height] of [[320, 568], [375, 667], [390, 664], [430, 740], [768, 1024], [844, 390]]) {
    await page.setViewportSize({ width, height });
    await ready(page, `/product/?id=${SHARED}`);
    await page.waitForLoadState("networkidle");
    const before = await drawer(page);
    const body = page.locator(".menu-body");
    for (const summary of await body.locator("summary").all()) {
      await summary.click();
      expect(await body.locator("details[open]").count()).toBe(1);
    }
    expect(await axe(page, ["target-size"])).toEqual([]);
    // The last link can be reached by scrolling inside the menu, and the page behind stays where it was.
    const place = await page.evaluate(() => document.querySelector("main").getBoundingClientRect().top);
    await body.locator("a").last().scrollIntoViewIfNeeded();
    await expect(body.locator("a").last()).toBeInViewport();
    await page.evaluate(() => window.scrollBy(0, 300));
    expect(await page.evaluate(() => document.querySelector("main").getBoundingClientRect().top)).toBeCloseTo(place, 0);
    // The backdrop is on the left, because the menu opens from the right in Hebrew.
    if (width % 2) await page.locator(".menu-close").click(); else await page.mouse.click(12, height / 2);
    await expect(page.locator("#menu")).toBeHidden();
    await expect(page.locator("#menu-open")).toBeFocused();
    await expect.poll(async () => Math.abs(await page.evaluate(() => scrollY) - before)).toBeLessThan(2);
    expect(await overflow(page)).toEqual([]);
  }
  await drawer(page);
  await page.locator("#menu a[href='/compare/']").click();
  await expect(page).toHaveURL("/compare/");
});
test("without JavaScript the text pages work", async ({ browser }) => {
  const context = await browser.newContext({ javaScriptEnabled: false });
  const page = await context.newPage();
  await page.goto("http://127.0.0.1:4173/guides/monitor/");
  await expect(page.locator("#main article")).toContainText("IPS");
  // The coming-soon screen covers the page without JavaScript too. When the site is open, the text must also be seen.
  if (!JSON.parse(readFileSync(new URL("../../data/features.json", import.meta.url))).comingSoon) await expect(page.locator("#main article")).toBeVisible();
  await context.close();
});

test("an answer that opens with the page does not push the page down", async ({ page, browserName }) => {
  test.skip(browserName !== "chromium", "only Chromium measures this");
  await page.addInitScript(() => { globalThis.shift = 0; new PerformanceObserver((list) => { for (const entry of list.getEntries()) globalThis.shift += entry.value; }).observe({ type: "layout-shift", buffered: true }); });
  await ready(page, "/recommend/?type=monitor&use=gaming&budget=2000");
  await expect(page.locator(".answer .card").first()).toBeVisible();
  expect(await page.evaluate(() => globalThis.shift)).toBeLessThan(0.1);
});

// Every contact test replaces the real sending address, so that no test ever writes to the mailbox.
const sendTo = (page, address) => page.route("**/js/contact.js", async (route) => route.fulfill({ contentType: "text/javascript", body: (await (await route.fetch()).text()).replace(/SEND_TO = ".*?"/, `SEND_TO = "${address}"`) }));

for (const base of ["", "/en"]) test(`contact${base} without a sending address: the message is ready in the visitor's mail program`, async ({ page }) => {
  await sendTo(page, "");
  await page.addInitScript(() => addEventListener("click", (event) => event.target.closest?.('a[href^="mailto:"]') && event.preventDefault())); // No mail program here.
  await ready(page, `${base}/contact/?topic=access`);
  await expect(page.locator("#c-topic")).toHaveValue("access");
  await page.locator("form.contact button.primary").click();
  await expect(page.locator('form.contact a[href^="mailto:"]')).toHaveCount(0); // Not before there is a message.
  await page.locator("#c-text").fill("The menu does not open");
  await page.locator("form.contact button.primary").click();
  await expect(page.locator('form.contact a[href^="mailto:"]')).toHaveAttribute("href", /^mailto:ezpc\.co\.il@gmail\.com\?subject=EZPC.*The%20menu%20does%20not%20open$/);
  await page.evaluate(() => scrollTo(0, 0)); // Halfway down, the fixed header covers a part of the search field.
  expect(await axe(page)).toEqual([]);
});

test("contact with a sending address: sent only when confirmed, and a message that fails is not lost", async ({ page }, info) => {
  const address = "https://script.google.com/macros/s/test/exec";
  const sent = [];
  let works = false;
  await sendTo(page, address);
  await page.route(address, (route) => { sent.push(JSON.parse(route.request().postData())); return route.fulfill({ json: { ok: works }, headers: { "access-control-allow-origin": "*" } }); });
  await ready(page, "/contact/");
  await page.locator("#c-text").fill("The menu does not open");
  await page.locator("form.contact button.primary").click();
  expect(sent).toEqual([]); // The address for the answer is missing.
  await page.locator("#c-email").fill("visitor@example.com");
  await page.locator("form.contact button.primary").click();
  await expect(page.locator('form.contact a[href^="mailto:"]')).toHaveCount(1);
  await expect(page.locator("#c-text")).toHaveValue("The menu does not open");
  works = true;
  await page.locator("form.contact button.primary").click();
  await expect(page.locator("#c-done")).toBeFocused();
  expect(await axe(page)).toEqual([]);
  expect(sent).toHaveLength(2);
  expect(sent[1]).toMatchObject({ email: "visitor@example.com", message: "The menu does not open" });
  info.problems = info.problems.filter((problem) => problem !== `outside request ${address}`);
});

test("nothing on the site says that it is a draft", async ({ page }) => {
  for (const url of ["/", "/contact/", "/privacy/", "/terms/", "/accessibility/", "/guides/", "/methodology/"]) for (const base of ["", "/en"]) {
    await ready(page, base + url);
    expect(await page.locator("body").innerText()).not.toMatch(/טיוטה|לפני ההשקה|אינה סופית|\bdraft\b|before launch/i);
    await settled(page);
  }
});

test("text pages sit in the middle, and a 4K television gets larger text", async ({ page }) => {
  for (const [width, height, size] of [[390, 844, 16], [1920, 1080, 16], [3440, 1305, 16], [3840, 2160, 24]]) {
    await page.setViewportSize({ width, height });
    for (const path of ["/contact/", "/privacy/", "/en/guides/monitor/"]) {
      await ready(page, path);
      const seen = await page.evaluate(() => {
        const column = document.querySelector("main > .article").getBoundingClientRect();
        const { clientWidth, scrollWidth } = document.documentElement;
        return { uneven: Math.abs(column.left - (clientWidth - column.right)), drag: scrollWidth - clientWidth, size: Number.parseFloat(getComputedStyle(document.documentElement).fontSize) };
      });
      expect(seen.uneven, `${path} ${width}`).toBeLessThan(2);
      expect(seen.drag, `${path} ${width}`).toBe(0);
      expect(Math.floor(seen.size), `${path} ${width}`).toBe(size);
      await settled(page);
    }
  }
});

// The public statement (content/legal.mjs) names these adjustments. When one of them fails, the statement is not true any more.
test("the site does what the accessibility statement says", async ({ page, isMobile }) => {
  test.slow();
  for (const url of ["/", "/components/gpu/", `/product/?id=${SHARED}`, "/builder/", "/recommend/", "/contact/", "/en/accessibility/"]) {
    await ready(page, url);
    const english = url.startsWith("/en/");
    const seen = await page.evaluate(() => {
      const levels = [...document.querySelectorAll("h1, h2, h3, h4")].filter((node) => node.checkVisibility()).map((node) => Number(node.tagName[1]));
      const root = document.documentElement;
      return { first: levels.filter((level) => level === 1).length, skipped: levels.some((level, at) => at > 0 && level > levels[at - 1] + 1), direction: `${root.lang} ${root.dir}`, tables: [...document.querySelectorAll("table")].filter((table) => !table.querySelector("th[scope]")).length };
    });
    expect(seen, url).toEqual({ first: 1, skipped: false, direction: english ? "en ltr" : "he rtl", tables: 0 });
    await expect(page.locator(`.foot a[href="${english ? "/en" : ""}/accessibility/"]`)).toHaveCount(1);
    await settled(page);
    if (isMobile) continue;
    for (let step = 0; step < 25; step += 1) {
      await page.keyboard.press("Tab");
      const focus = await page.evaluate(() => {
        const marked = (node) => { const style = getComputedStyle(node); return (style.outlineStyle !== "none" && Number.parseFloat(style.outlineWidth) > 0) || style.boxShadow !== "none"; };
        const node = document.activeElement;
        return { name: `${node.tagName} ${node.textContent.trim().slice(0, 30)}`, skip: node.matches(".skip"), body: node === document.body, marked: marked(node) || marked(node.parentElement) };
      });
      if (focus.body) break;
      if (step === 0) expect(focus.skip, url).toBe(true);
      expect(focus.marked, `${url}: ${focus.name}`).toBe(true);
    }
    await page.setViewportSize({ width: 320, height: 640 }); // The same as 400% zoom on a computer.
    expect(await overflow(page), url).toEqual([]);
    await page.setViewportSize({ width: 1280, height: 900 });
  }
});

test("phone: the bottom bar, the wall of categories and the price strip", async ({ page, isMobile }) => {
  test.skip(!isMobile, "only a phone shows them");
  await page.setViewportSize({ width: 320, height: 568 }); // The price box starts below the screen.
  await ready(page, "/");
  const bar = page.locator(".bar");
  await expect(bar.locator("a[aria-current]")).toHaveAttribute("href", "/");
  await expect(page.locator(".rooms > li:visible")).toHaveCount(await page.locator(".rooms > li").count()); // Every category, in two columns.
  await settled(page);
  await ready(page, `/product/?id=${SHARED}`);
  await expect(page.locator(".buy-strip")).toBeHidden();
  await page.locator(".product .toggle").first().click(); // Saved, so the bar counts one.
  await expect(bar.locator('[data-count="saved"]')).toHaveText("1");
  await page.locator("#specs-title").scrollIntoViewIfNeeded();
  await page.evaluate(() => scrollTo({ top: 1600, behavior: "instant" }));
  await expect(page.locator(".buy-strip .buy")).toBeInViewport();
  await expect(bar.locator("a").first()).toBeHidden();
  expect(await axe(page, ["target-size"])).toEqual([]);
  // The end of the page is never under the bar.
  await page.evaluate(() => scrollTo({ top: document.documentElement.scrollHeight, behavior: "instant" }));
  const [end, strip] = await page.evaluate(() => [document.querySelector(".foot").getBoundingClientRect().bottom, document.querySelector(".buy-strip").getBoundingClientRect().top]);
  expect(end).toBeLessThanOrEqual(strip + 1);
});
test("an old price is not shown as in stock", async ({ page }) => {
  await ready(page, `/product/?id=${SHARED}`);
  const later = new Date(Date.now() + 40 * 86_400_000);
  await settled(page);
  await page.clock.setFixedTime(later);
  await ready(page, `/product/?id=${SHARED}`);
  await expect(page.locator(".offer").first()).toBeVisible();
  await expect(page.locator(".stock-in-stock")).toHaveCount(0);
});
test("comparison: the names of the rows stay in place", async ({ page, isMobile }) => {
  test.skip(!isMobile, "a wide screen has room for all the columns");
  await ready(page, `/compare/?ids=${selling.filter((product) => product.category === "cpu").slice(0, 4).map((product) => product.id).join(",")}`);
  const place = () => page.locator(".compare tbody th").first().evaluate((node) => Math.round(node.getBoundingClientRect().right));
  const before = await place();
  await page.locator(".scroll").evaluate((node) => { node.scrollLeft = -150; });
  expect(await page.locator(".scroll").evaluate((node) => node.scrollLeft)).toBe(-150);
  expect(await place()).toBe(before);
});
