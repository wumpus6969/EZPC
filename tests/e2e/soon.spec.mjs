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
  for (const [path, words] of [["/", "לקנות חומרה בלי לנחש"], ["/components/gpu/", "לקנות חומרה בלי לנחש"], ["/en/builder/", "Buy hardware without the guesswork"]]) {
    await page.goto(SITE + path);
    await expect(page.getByText("Coming soon", { exact: true })).toBeVisible();
    await expect(page.getByRole("heading", { level: 1 })).toHaveCount(1);
    await expect(page.locator(".soon h1")).toHaveText(words);
    await expect(page.locator("header.top")).toBeHidden();
    await expect(page).toHaveTitle("EZPC | Coming soon");
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true);
    await page.locator(".soon summary").click();
    await page.evaluate(() => Promise.all(document.getAnimations().map((motion) => motion.finished))); // Contrast is measured on words that have arrived.
    expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  }
  expect(loaded).not.toContain("/js/main.js");
});

test("the videos play on the screen, one at a time", async ({ page, browserName }) => {
  const loaded = [];
  page.on("request", (request) => loaded.push(new URL(request.url()).pathname));
  await page.goto(`${SITE}/`);
  const videos = page.locator(".soon .video video");
  await expect(videos).toHaveCount(4);
  await expect(videos.first()).toBeVisible();
  expect(await videos.evaluateAll((nodes) => nodes.map((node) => node.preload))).toEqual(["none", "none", "none", "none"]);
  // The WebKit build of Playwright asks for the files all the same, so the network is checked in the others.
  if (browserName !== "webkit") expect(loaded.filter((path) => path.startsWith("/assets/videos/") && path.endsWith(".mp4"))).toEqual([]);
  const paused = await videos.evaluateAll((nodes) => { nodes[0].dispatchEvent(new Event("play")); const calls = []; for (const node of nodes) node.pause = () => calls.push(node.getAttribute("src")); nodes[1].dispatchEvent(new Event("play")); return calls; });
  expect(paused).toEqual(["/assets/videos/launch.mp4", "/assets/videos/in-this-town.mp4", "/assets/videos/klut.mp4"]);
});

test("the computer opens again and again over its picture, a button stops it, and it stays a picture for visitors who want less movement", async ({ page }) => {
  // The film is not in a format that every test browser can play, so playing is only pretended here.
  await page.addInitScript(() => {
    const state = (globalThis.film = { calls: [] });
    HTMLMediaElement.prototype.play = function play() { state.calls.push("play"); setTimeout(() => this.dispatchEvent(new Event("playing"))); return Promise.resolve(); };
    HTMLMediaElement.prototype.pause = function pause() { state.calls.push("pause"); };
  });
  await page.route("**/assets/soon/*.mp4*", () => {}); // It never answers, so no browser reports a format that it cannot play.
  await page.goto(`${SITE}/`, { waitUntil: "domcontentloaded" }); // Firefox would wait for the film.
  const film = page.locator(".soon-room video");
  const size = page.viewportSize();
  const file = size.width <= 640 || (size.width < 992 && size.height >= size.width) ? "phone" : "he";
  await expect(film).toHaveAttribute("src", new RegExp(`^/assets/soon/${file}(-2k)?\\.mp4\\?v=\\w{8}$`));
  await expect(film).toHaveAttribute("aria-hidden", "true");
  expect(await film.evaluate((node) => node.loop && node.muted)).toBe(true);
  await page.getByRole("button", { name: "עצירת הסרטון" }).click();
  await expect(page.getByRole("button", { name: "הפעלת הסרטון" })).toBeVisible();
  expect(await page.evaluate(() => globalThis.film.calls.at(-1))).toBe("pause");
  await page.getByRole("button", { name: "הפעלת הסרטון" }).click();
  expect(await page.evaluate(() => globalThis.film.calls.at(-1))).toBe("play");
  expect(await page.locator(".soon-room img").evaluate(async (img) => { await img.decode(); return img.currentSrc; })).toContain(`/assets/soon/${file}.webp`);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto(`${SITE}/`);
  await expect(page.locator(".soon h1")).toBeVisible();
  await expect(film).toHaveCount(0);
  await expect(page.locator(".soon-stop")).toBeHidden();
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
