import { expect, test } from "@playwright/test";

// Playwright hides scrollbars, so a page that is wider than the window by just the scrollbar passes every other test.
// On a laptop with a real scrollbar such a page drags sideways. Here the scrollbar takes its place, as in Windows.
test.use({ launchOptions: { ignoreDefaultArgs: ["--hide-scrollbars"] } });

const PAGES = ["/", "/components/", "/monitors/", "/builder/", "/recommend/", "/upgrade/", "/search/?q=9800x3d", "/guides/", "/methodology/", "/contact/"];
for (const base of ["", "/en"]) test(`no page drags sideways beside a scrollbar: ${base || "/he"}`, async ({ page }, info) => {
  test.skip(info.project.name !== "desktop", "Only a desktop Chromium has a scrollbar that takes up space here.");
  for (const url of PAGES) {
    await page.goto(base + url);
    await expect(page.locator("#app[aria-busy]")).toHaveCount(0);
    for (const width of [1024, 1280, 1536, 1707]) {
      await page.setViewportSize({ width, height: 700 });
      const size = await page.evaluate(() => ({ bar: innerWidth - document.documentElement.clientWidth, extra: document.documentElement.scrollWidth - document.documentElement.clientWidth }));
      expect(size.bar, `${url} shows a scrollbar`).toBeGreaterThan(0);
      expect(size.extra, `${url} at ${width} px`).toBe(0);
    }
  }
});
