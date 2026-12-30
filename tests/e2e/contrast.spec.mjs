// axe cannot judge text over gradients and images. This test measures it: it
// records every visible text run, hides the text, and compares the text colour
// with the pixels that were behind it.
import { expect, test } from "@playwright/test";

const PAGES = ["/", "/product.html?id=amd-ryzen-7-9800x3d-8-core-am5-processor", "/product.html?id=missing", "/accessibility.html", "/privacy.html", "/terms.html", "/missing-page"];

for (const theme of ["light", "dark"]) {
  for (const url of PAGES) {
    test(`text contrast is at least AA: ${theme} ${url}`, async ({ page, context }) => {
      await page.emulateMedia({ reducedMotion: "reduce" });
      await page.addInitScript((value) => localStorage.setItem("ezpc-theme", value), theme);
      await page.goto(url);
      if (url === "/") {
        await page.locator("html[data-ready]").waitFor();
        for (const [category, name] of [["CPU", "5700X"], ["Motherboard", "Tomahawk"]]) {
          await page.locator(`#trigger-${category}`).click();
          await page.keyboard.type(name);
          await page.keyboard.press("Enter");
        }
        await page.locator("#trigger-Case").click();
      } else if (url.startsWith("/product")) await page.locator("html[data-ready]").waitFor();
      await page.evaluate(() => scrollTo(0, 0));
      await page.waitForTimeout(500);

      const runs = await page.evaluate(() => {
        const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
        const found = [];
        while (walker.nextNode()) {
          const node = walker.currentNode;
          const parent = node.parentElement;
          if (!node.textContent.trim() || parent.closest(".visually-hidden, .skip-link, script, noscript, option") || !parent.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true })) continue;
          const range = document.createRange();
          range.selectNodeContents(node);
          const style = getComputedStyle(parent);
          const size = parseFloat(style.fontSize);
          const menu = parent.closest(".picker-menu");
          const cover = menu ? null : document.querySelector(".picker-menu:not([hidden])")?.getBoundingClientRect();
          for (const rect of range.getClientRects()) {
            // Keep only the part that is really visible: not cut off and not under the open menu.
            const box = { left: rect.left, top: rect.top, right: rect.right, bottom: rect.bottom };
            for (let node = parent; node; node = node.parentElement) {
              if (node === document.body || getComputedStyle(node).overflow === "visible") continue;
              const clip = node.getBoundingClientRect();
              Object.assign(box, { left: Math.max(box.left, clip.left), top: Math.max(box.top, clip.top), right: Math.min(box.right, clip.right), bottom: Math.min(box.bottom, clip.bottom) });
            }
            if (box.right - box.left < 2 || box.bottom - box.top < 2) continue;
            if (cover && box.right > cover.left && box.left < cover.right && box.bottom > cover.top && box.top < cover.bottom) continue;
            found.push({ text: node.textContent.trim().slice(0, 40), color: style.color, large: size >= 24 || (size >= 18.66 && Number(style.fontWeight) >= 700), box: [box.left, box.top, box.right - box.left, box.bottom - box.top].map(Math.round) });
          }
        }
        for (const element of document.querySelectorAll("body, body *")) {
          element.style.setProperty("transition", "none", "important");
          element.style.setProperty("color", "transparent", "important");
        }
        return found;
      });
      const image = (await page.screenshot({ fullPage: true, scale: "css" })).toString("base64");
      const canvas = await context.newPage();
      const failures = await canvas.evaluate(async ({ image, runs }) => {
        const bitmap = await createImageBitmap(await (await fetch(`data:image/png;base64,${image}`)).blob());
        const surface = new OffscreenCanvas(bitmap.width, bitmap.height).getContext("2d", { willReadFrequently: true });
        surface.drawImage(bitmap, 0, 0);
        const luminance = (rgb) => rgb.map((c) => (c / 255 <= 0.04045 ? c / 255 / 12.92 : ((c / 255 + 0.055) / 1.055) ** 2.4)).reduce((sum, c, i) => sum + c * [0.2126, 0.7152, 0.0722][i], 0);
        return runs.flatMap(({ text, color, large, box }) => {
          const [r, g, b, alpha = 1] = color.match(/[\d.]+/g).map(Number);
          const { data } = surface.getImageData(...box);
          const ratios = [];
          for (let i = 0; i < data.length; i += 4 * 7) {
            const back = [data[i], data[i + 1], data[i + 2]];
            const front = [r, g, b].map((c, j) => c * alpha + back[j] * (1 - alpha));
            const [high, low] = [luminance(front), luminance(back)].sort((x, y) => y - x);
            ratios.push((high + 0.05) / (low + 0.05));
          }
          ratios.sort((x, y) => x - y);
          const ratio = ratios[Math.floor(ratios.length * 0.05)]; // Ignores a few stray edge pixels.
          return ratio < (large ? 3 : 4.5) ? [`${ratio.toFixed(2)} ${color} "${text}"`] : [];
        });
      }, { image, runs });
      expect(runs.length).toBeGreaterThan(5);
      expect([...new Set(failures)]).toEqual([]);
    });
  }
}
