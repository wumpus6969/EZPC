import { readFileSync } from "node:fs";
import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

const catalog = JSON.parse(readFileSync(new URL("../../data/catalog.json", import.meta.url), "utf8"));
const PRODUCT = "/product.html?id=amd-ryzen-7-9800x3d-8-core-am5-processor";
const PAGES = ["/", PRODUCT, "/product.html?id=missing", "/accessibility.html", "/privacy.html", "/terms.html", "/missing-page"];
const TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa", "best-practice"];

const ready = async (page, url) => {
  await page.goto(url);
  if (url === "/" || url.startsWith("/product")) await page.locator("html[data-ready]").waitFor();
};
const axe = async (page) => (await new AxeBuilder({ page }).withTags(TAGS).analyze()).violations.map(({ id, impact, nodes }) => ({ id, impact, target: nodes.map((node) => `${node.target} ${node.any[0]?.message ?? ""}`).slice(0, 4) }));

// Records script errors, dialogs, CSP problems and third-party requests.
test.beforeEach(async ({ page }, info) => {
  const problems = (info.problems = []);
  page.on("pageerror", (error) => problems.push(error.message));
  page.on("dialog", async (dialog) => { problems.push("dialog"); await dialog.dismiss(); });
  page.on("console", (message) => /Content Security Policy/i.test(message.text()) && problems.push(message.text()));
  page.on("request", (request) => new URL(request.url()).hostname !== "127.0.0.1" && problems.push(`external request ${request.url()}`));
});
test.afterEach(({}, info) => expect(info.problems).toEqual([]));

for (const theme of ["light", "dark"]) {
  for (const url of PAGES) {
    test(`axe finds nothing: ${theme} ${url}`, async ({ page }) => {
      await page.emulateMedia({ reducedMotion: "reduce" });
      await page.addInitScript((value) => localStorage.setItem("ezpc-theme", value), theme);
      await ready(page, url);
      expect(await axe(page)).toEqual([]);
    });
  }
  test(`axe finds nothing with an open picker and results: ${theme}`, async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.addInitScript((value) => localStorage.setItem("ezpc-theme", value), theme);
    await ready(page, "/");
    for (const [category, name] of [["CPU", "5700X"], ["Motherboard", "Tomahawk"], ["PSU", "RM850x"], ["GPU", "5080"]]) {
      await page.locator(`#trigger-${category}`).click();
      await page.keyboard.type(name);
      await page.keyboard.press("Enter");
    }
    expect(await axe(page)).toEqual([]);
    await page.locator("#trigger-Case").click();
    expect(await axe(page)).toEqual([]);
  });
}

test("a whole build can be made with the keyboard", async ({ page }) => {
  await ready(page, "/");
  await page.keyboard.press("Tab");
  await expect(page.locator(".skip-link")).toBeFocused();
  await expect(page.locator(".skip-link")).toBeInViewport();
  await page.keyboard.press("Enter");
  await expect(page.locator("#main")).toBeFocused();

  const focusId = () => page.evaluate(() => document.activeElement.id);
  for (let i = 0; i < 40 && (await focusId()) !== "trigger-CPU"; i += 1) await page.keyboard.press("Tab");
  for (const category of ["CPU", "GPU", "Motherboard", "Memory", "Storage", "PSU", "Case"]) {
    expect(await focusId()).toBe(`trigger-${category}`);
    await page.keyboard.press("Enter");
    const search = page.getByRole("combobox", { name: `Search ${category}` });
    await expect(search).toBeFocused();
    await page.keyboard.press("ArrowDown");
    const active = await search.getAttribute("aria-activedescendant");
    expect(active).toBe(await page.locator(`#list-${category} [role=option]`).nth(1).getAttribute("id"));
    await page.keyboard.press("Enter");
    await expect(page.locator(`#trigger-${category}`)).toBeFocused();
    await expect(page.locator(`#value-${category}`)).not.toContainText("Choose");
    await page.keyboard.press("Tab");
  }
  await expect(page.locator("#compatibility")).toContainText("not fully verified");
  await expect(page.locator("#checkList li")).not.toHaveCount(0);
});

test("Escape closes the picker, Tab leaves it, a click outside closes it", async ({ page }) => {
  await ready(page, "/");
  const trigger = page.locator("#trigger-CPU");
  const menu = page.locator(".part-picker").first().locator(".picker-menu");
  await trigger.focus();
  await page.keyboard.press("ArrowDown");
  await expect(trigger).toHaveAttribute("aria-expanded", "true");
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("Escape");
  await expect(trigger).toBeFocused();
  await expect(menu).toBeHidden();
  await page.keyboard.press("Enter");
  await page.keyboard.press("Tab");
  await expect(menu).toBeHidden();
  await trigger.click();
  await expect(menu).toBeVisible();
  await trigger.click();
  await expect(menu).toBeHidden();
  await trigger.click();
  await page.locator("#builder-title").click();
  await expect(menu).toBeHidden();
});

test("builder reports the old false warning correctly and blocks real conflicts", async ({ page }) => {
  await ready(page, "/");
  const pick = async (category, text) => {
    await page.locator(`#trigger-${category}`).click();
    await page.keyboard.type(text);
    await page.keyboard.press("Enter");
  };
  await pick("CPU", "9800X3D");
  await pick("Motherboard", "X870E AERO");
  await expect(page.locator("#checkList")).toContainText("Both use AM5");
  await expect(page.locator(".summary")).not.toContainText("undefined");
  await pick("Motherboard", "Z890 EAGLE");
  await expect(page.locator("#compatibility")).toContainText("Conflict found");
  await expect(page.locator("#buildTotal")).toHaveText("Not available");
});

test("catalog filters, sorting and loading more", async ({ page }) => {
  await ready(page, "/");
  await expect(page.locator("#resultCount")).toHaveText(`Showing 9 of ${catalog.products.length} parts`);
  await page.getByRole("button", { name: /Load 9 more/ }).click();
  await expect(page.locator(".product-card")).toHaveCount(18);
  await expect(page.locator(".product-card h3 a").nth(9)).toBeFocused();
  await page.locator("#categoryFilter").selectOption("Memory");
  await page.locator("#filter-capacity").selectOption("64 GB");
  await expect(page.locator("#filter-capacity")).toBeFocused();
  await expect(page.locator("#resultCount")).toHaveText("Showing 1 of 1 parts");
  await page.getByRole("button", { name: "Reset filters" }).click();
  await page.locator("#sortFilter").selectOption("name");
  await expect(page.locator(".product-card h3").first()).toContainText("Corsair");
});

test("retailer links are clean and announced", async ({ page }) => {
  await ready(page, PRODUCT);
  const links = page.locator(".retailer-row");
  expect(await links.count()).toBeGreaterThan(0);
  for (const link of await links.all()) {
    const url = new URL(await link.getAttribute("href"));
    expect(url.protocol).toBe("https:");
    expect([...url.searchParams.keys()].filter((key) => key !== "id")).toEqual([]);
    await expect(link).toHaveAttribute("rel", /noopener noreferrer/);
    await expect(link).toContainText("Opens in a new tab");
  }
});

test("unknown products and pages show a clear message", async ({ page }) => {
  for (const id of ["missing", "__proto__", "<img src=x onerror=alert(1)>"]) {
    await ready(page, `/product.html?id=${encodeURIComponent(id)}`);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Product not found");
  }
  expect((await page.goto("/missing/page")).status()).toBe(404);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Page not found");
});

test("hostile catalog text and links stay inert", async ({ page }) => {
  const evil = structuredClone(catalog);
  const attack = '"><img src=x onerror=alert(1)><script>alert(1)</script>';
  Object.assign(evil.products[0], { name: attack, summary: attack, description: attack, manufacturer: attack, manufacturerUrl: "javascript:alert(1)" });
  evil.products[0].specs.socket.value = attack;
  evil.products[0].offers[0].url = "javascript:alert(1)";
  evil.products[0].offers[1].url = "https://evil.example/";
  await page.route("**/data/catalog.json", (route) => route.fulfill({ json: evil }));
  for (const url of ["/", `/product.html?id=${evil.products[0].id}`]) {
    await ready(page, url);
    await expect(page.locator('img[src="x"], main script, a[href^="javascript"], a[href*="evil.example"]')).toHaveCount(0);
    await expect(page.locator("main")).toContainText("onerror=alert(1)");
  }
});

test("prices show source time, go stale and never cross products", async ({ page }) => {
  const [first, second] = catalog.products;
  const record = (product, offer, age) => ({ offerId: offer.id, productId: product.id, price: 700, currency: "USD", availability: "in-stock", shipping: null, vatIncluded: null, source: "fixture", fetchedAt: new Date(Date.now() - age * 3_600_000).toISOString() });
  const offers = first.offers;
  await page.route("**/data/prices.json", (route) => route.fulfill({ json: { offers: {
    [offers[0].id]: record(first, offers[0], 1), [offers[1].id]: record(first, offers[1], 48), [offers[2].id]: record(second, offers[2], 1),
  } } }));
  await ready(page, `/product.html?id=${first.id}`);
  const rows = page.locator(".retailer-row");
  await expect(rows.nth(0)).toContainText("$700.00, checked");
  await expect(rows.nth(1)).toContainText("Last known price $700.00");
  await expect(rows.nth(2)).toContainText("See price at retailer");
  await expect(page.locator(".cost-breakdown")).toHaveCount(1);
  await expect(page.locator(".cost-breakdown")).toContainText(/Unknown|Incomplete total/);
  await expect(page.locator("s, del, .was")).toHaveCount(0);
});

test("a failed catalog load is stated, and failed prices do not break the page", async ({ page }) => {
  await page.route("**/data/prices.json", (route) => route.fulfill({ status: 500 }));
  await ready(page, "/");
  await expect(page.locator(".product-card")).toHaveCount(9);
  await page.route("**/data/catalog.json", (route) => route.fulfill({ body: "{" }));
  await ready(page, "/");
  await expect(page.getByRole("alert")).toContainText("could not be loaded");
});

for (const url of PAGES) {
  test(`no sideways scrolling at 320 px and with 200% text: ${url}`, async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 640 });
    await ready(page, url);
    const overflow = () => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(await overflow()).toBeLessThanOrEqual(0);
    await page.setViewportSize({ width: 1280, height: 900 });
    await page.evaluate(() => { document.documentElement.style.fontSize = "200%"; });
    expect(await overflow()).toBeLessThanOrEqual(0);
  });
}

test("theme choice is kept and exposed", async ({ page }) => {
  await ready(page, "/");
  const toggle = page.getByRole("button", { name: "Dark mode" });
  await expect(toggle).toHaveAttribute("aria-pressed", "false");
  await toggle.click();
  await page.goto("/terms.html");
  await expect(toggle).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
});

test("internal links lead to existing pages and sections", async ({ page, request }) => {
  const seen = new Set();
  for (const url of PAGES) {
    await ready(page, url);
    for (const href of await page.locator("a").evaluateAll((links) => links.map((link) => link.href))) if (href.startsWith("http://127.0.0.1")) seen.add(href);
  }
  for (const href of seen) {
    if (href.includes("/missing")) continue;
    const { pathname, search, hash } = new URL(href);
    expect((await request.get(pathname + search)).status(), href).toBe(200);
    if (hash && pathname === "/index.html") {
      await page.goto("/index.html");
      await expect(page.locator(hash), href).toHaveCount(1);
    }
  }
});
