// The coming-soon screen. 127.0.0.1 is open for the other tests, so these use localhost, with a key of their own.
import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

const { comingSoon } = JSON.parse(await readFile(new URL("../../data/features.json", import.meta.url), "utf8"));
const SITE = "http://localhost:4173";
const CODE = "a code for this test only";
const KEY = createHash("sha256").update(CODE).digest("hex");
test.skip(!comingSoon, "The site is open");

test.beforeEach(({ page }) => page.route((url) => url.hostname === "localhost" && /\/$/.test(url.pathname), async (route) => {
  const response = await route.fetch();
  await route.fulfill({ response, body: (await response.text()).replace(comingSoon, KEY) });
}));

test("visitors see only the coming-soon screen", async ({ page }) => {
  const loaded = [];
  page.on("request", (request) => loaded.push(new URL(request.url()).pathname));
  for (const [path, words] of [["/", "נפתח בקרוב"], ["/components/gpu/", "נפתח בקרוב"], ["/en/builder/", "open soon"]]) {
    await page.goto(SITE + path);
    await expect(page.getByRole("heading", { name: "Coming soon" })).toBeVisible();
    await expect(page.getByRole("heading", { level: 1 })).toHaveCount(1);
    await expect(page.locator(".soon-text p")).toContainText(words);
    await expect(page.locator("header.top")).toBeHidden();
    await expect(page).toHaveTitle("EZPC | Coming soon");
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true);
    await page.locator(".soon summary").click();
    expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  }
  expect(loaded).not.toContain("/js/main.js");
});

test("the videos play on the screen, one at a time", async ({ page, browserName }) => {
  const loaded = [];
  page.on("request", (request) => loaded.push(new URL(request.url()).pathname));
  await page.goto(`${SITE}/`);
  const videos = page.locator(".soon video");
  await expect(videos).toHaveCount(3);
  await expect(videos.first()).toBeVisible();
  expect(await videos.evaluateAll((nodes) => nodes.map((node) => node.preload))).toEqual(["none", "none", "none"]);
  // The WebKit build of Playwright asks for the files all the same, so the network is checked in the others.
  if (browserName !== "webkit") expect(loaded.filter((path) => path.endsWith(".mp4"))).toEqual([]);
  const paused = await videos.evaluateAll((nodes) => { nodes[0].dispatchEvent(new Event("play")); const calls = []; for (const node of nodes) node.pause = () => calls.push(node.getAttribute("src")); nodes[1].dispatchEvent(new Event("play")); return calls; });
  expect(paused).toEqual(["/assets/videos/launch.mp4", "/assets/videos/klut.mp4"]);
});

test("the screen also covers the site without JavaScript", async ({ browser }) => {
  const context = await browser.newContext({ javaScriptEnabled: false });
  const page = await context.newPage();
  await page.goto(`${SITE}/laptops/`);
  await expect(page.locator(".soon h1")).toBeVisible();
  await expect(page.locator("header.top")).toBeHidden();
  await context.close();
});

test("contact and legal pages stay open, without the shop menus", async ({ page }) => {
  for (const path of ["/contact/", "/en/privacy/", "/terms/", "/accessibility/", "/en/accessibility/", "/methodology/"]) {
    await page.goto(SITE + path);
    await expect(page.locator("#main h1")).toBeVisible();
    await expect(page.locator("#menu-open")).toBeHidden();
    await expect(page.locator(".find")).toBeHidden();
  }
  await page.goto(`${SITE}/contact/`);
  await expect(page.locator("#main form")).toBeVisible();
});

test("a wrong code is refused, the right one opens the site and stays", async ({ page }) => {
  await page.goto(`${SITE}/`);
  await page.locator(".soon summary").click();
  await page.getByLabel("קוד כניסה").fill("wrong");
  await page.getByRole("button", { name: "כניסה", exact: true }).click();
  await expect(page.locator(".soon [role=status]")).toContainText("הקוד לא נכון");
  await page.getByLabel("קוד כניסה").fill(` ${CODE} `);
  await page.getByRole("button", { name: "כניסה", exact: true }).click();
  await expect(page.locator(".hero h1").last()).toBeVisible();
  await expect(page.locator(".soon")).toBeHidden();
  await page.goto(`${SITE}/components/gpu/`);
  await expect(page.locator(".card").first()).toBeVisible();
});

test("a link with the code opens the site and leaves the address bar", async ({ page }) => {
  await page.goto(`${SITE}/en/#code=${encodeURIComponent(CODE)}`);
  await expect(page.locator("header.top")).toBeVisible();
  await expect(page).toHaveURL(`${SITE}/en/`);
});
