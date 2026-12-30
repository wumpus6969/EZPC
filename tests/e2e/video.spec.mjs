import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

test("the future video component demands and exposes accessible alternatives", async ({ page }) => {
  await page.goto("/terms.html");
  const errors = await page.evaluate(async () => {
    const { createVideo } = await import("/future/video.js");
    const full = { title: "Guide", src: "/a.mp4", captions: [{ src: "/a.vtt", lang: "he", label: "עברית" }], transcriptUrl: "/terms.html", audioDescription: { src: "/b.mp4" } };
    document.querySelector("main").replaceChildren(document.createElement("h1"), createVideo(full));
    document.querySelector("h1").textContent = "Guide";
    return ["captions", "transcriptUrl", "audioDescription", "title"].map((key) => { try { createVideo({ ...full, [key]: undefined }); return null; } catch (error) { return error.message; } });
  });
  expect(errors.every(Boolean)).toBe(true);
  const video = page.locator("video");
  await expect(video).toHaveAttribute("controls", "");
  await expect(video).not.toHaveAttribute("autoplay");
  await expect(page.locator("track[kind=captions]")).toHaveCount(1);
  expect((await new AxeBuilder({ page }).include("figure").analyze()).violations.map(({ id }) => id)).toEqual([]);
});
