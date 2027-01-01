// After a release a browser can hold old script files next to new ones. The page has to repair itself.
import { readFileSync } from "node:fs";
import { createServer } from "node:http";
import { expect, test } from "@playwright/test";
import { serveFile } from "../../server/static.mjs";

// Like GitHub Pages: script files stay in the browser for ten minutes. page.route() would turn that cache off.
const OLD = {
  "/js/strings.he.js": (text) => text.replace('"assist.note.ai"', '"assist.note.gone"').replace('"scene.glow.rainbow"', '"scene.glow.gone"'), // Texts that a new file asks for.
  "/js/scene/looks.js": (text) => text.replace("export const look", "const look"), // A part of the 3D view, loaded later.
  "/js/ui.js": (text) => text.replace("export function failure", "function failure"), // A function that a new file imports.
};
let server, origin, old, once, asked, broken;
test.beforeEach(async () => {
  [old, once, asked, broken] = [null, false, [], null];
  server = createServer((request, response) => {
    const { pathname } = new URL(request.url, "http://localhost");
    asked.push(pathname);
    const send = (type, body) => response.writeHead(200, { "content-type": type, "cache-control": pathname.startsWith("/js/") ? "max-age=600" : "no-store" }).end(body);
    if (pathname === "/data/features.json") return send("application/json", '{"assistant":true}');
    if (pathname === broken) return response.destroy();
    if (!/^\/js\/[\w./-]+\.js$/.test(pathname)) return serveFile(request, response);
    const text = readFileSync(new URL(`../..${pathname}`, import.meta.url), "utf8");
    const body = pathname === old ? OLD[pathname](text) : text;
    if (pathname === old && once) old = null;
    return send("text/javascript", body);
  });
  await new Promise((done) => server.listen(0, "127.0.0.1", done));
  origin = `http://127.0.0.1:${server.address().port}`;
});
test.afterEach(() => { server.closeAllConnections(); server.close(); });

const visits = () => asked.filter((path) => path === "/assistant/").length;
for (const file of ["/js/strings.he.js", "/js/ui.js"]) test(`an old ${file} in the browser is replaced and the page works`, async ({ page }) => {
  [old, once] = [file, true]; // The release happens right after: the old file is now in the browser for ten minutes.
  await page.goto(`${origin}/assistant/`).catch(() => {}); // The repair can interrupt the first load.
  await expect(page.locator("#ask")).toBeVisible();
  await expect(page.locator("#app[aria-busy], #app [role=alert]")).toHaveCount(0);
  expect(visits()).toBe(2);
});

// A test machine without WebGL gets the text about it instead, as in site.spec.mjs. With WebGL, a missing picture is a failure.
const webgl = async (page) => {
  const has = await page.evaluate(() => Boolean(document.createElement("canvas").getContext("webgl2")));
  if (!has) test.info().annotations.push({ type: "note", description: "no WebGL here: only the fallback was checked" });
  return has;
};
const shown = (page, has) => has ? expect(page.locator("canvas.scene-canvas")).toBeVisible({ timeout: 20_000 }) : expect(page.locator(".scene [role=alert]")).toContainText("אי אפשר להציג", { timeout: 20_000 });
for (const file of ["/js/strings.he.js", "/js/scene/looks.js"]) test(`3D view: an old ${file} in the browser is replaced, and the view opens by itself`, async ({ page }) => {
  [old, once] = [file, true];
  await page.goto(`${origin}/builder/`);
  const has = await webgl(page);
  await page.locator(".scene-head button").click();
  await shown(page, has);
  // Without WebGL the texts of the view are never asked for, so an old text file does no harm.
  expect(asked.filter((path) => path === "/builder/")).toHaveLength(has || file.includes("scene") ? 2 : 1);
});

test("3D view: files that stay broken are loaded again once, and the button tries again", async ({ page }) => {
  old = "/js/scene/looks.js";
  await page.goto(`${origin}/builder/`);
  const has = await webgl(page);
  const opener = page.locator(".scene-head button");
  await opener.click();
  await expect(page.locator(".scene [role=alert]")).toBeVisible({ timeout: 20_000 });
  expect(asked.filter((path) => path === "/builder/")).toHaveLength(2);
  old = null;
  await opener.click();
  await shown(page, has);
});

test("a page that stays broken is loaded again once, and its button gets new files", async ({ page }) => {
  old = "/js/strings.he.js";
  await page.goto(`${origin}/assistant/`).catch(() => {});
  const again = page.locator("#app [role=alert] button");
  await expect(again).toBeVisible();
  await page.waitForLoadState("networkidle");
  expect(visits()).toBe(2);
  old = null;
  await again.click();
  await expect(page.locator("#ask")).toBeVisible();
  expect(visits()).toBe(3);
});

// Leaving a page cuts off its files. Loading it again at that moment would take the visitor back.
for (const file of ["/data/shop/monitor.json", "/js/pages/category.js"]) test(`a page does not load again when ${file} does not arrive`, async ({ page }) => {
  broken = file;
  await page.goto(`${origin}/monitors/`);
  await expect(page.locator("#app [role=alert] button")).toBeVisible();
  expect(asked.filter((path) => path === "/monitors/")).toHaveLength(1);
});
