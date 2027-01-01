// The showroom on the home page, the choice of graphics, and the pages about the site.
import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

const TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa", "best-practice"];
const wide = ({ viewport }) => (viewport?.width ?? 0) >= 992;
test.beforeEach(async ({ page }, info) => {
  await page.route("**/data/features.json", (route) => route.fulfill({ json: { assistant: false } }));
  const problems = (info.problems = []);
  page.on("pageerror", (error) => problems.push(error.message));
  page.on("console", (message) => message.type() === "error" && !/404|downloadable font/.test(message.text()) && problems.push(message.text()));
});
test.afterEach(({}, info) => expect(info.problems).toEqual([]));
const choose = (page, value) => page.addInitScript((wish) => { if (!sessionStorage.getItem("once")) { sessionStorage.setItem("once", "1"); localStorage.setItem("ezpc-graphics", wish); } }, value);

test("showroom: every product is a link of its own, large enough, and no two cover each other", async ({ page, viewport }) => {
  await choose(page, "performance");
  await page.goto("/");
  const links = page.locator(".hall-items a");
  await expect(links).toHaveCount(8);
  for (const link of await links.all()) expect((await page.request.get(await link.getAttribute("href"))).status()).toBe(200);
  if (!wide({ viewport })) return;
  const boxes = await links.evaluateAll((all) => all.map((link) => { const { left, top, right, bottom } = link.getBoundingClientRect(); const label = link.querySelector("strong").getBoundingClientRect(); return { left, top, right, bottom, width: right - left, height: bottom - top, label: { left: label.left, right: label.right, top: label.top, bottom: label.bottom } }; }));
  const meet = (a, b) => Math.min(a.right, b.right) - Math.max(a.left, b.left) > 1 && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 1;
  for (const [index, box] of boxes.entries()) {
    expect(Math.min(box.width, box.height)).toBeGreaterThan(44);
    for (const other of boxes.slice(index + 1)) { expect(meet(box, other), "areas").toBe(false); expect(meet(box.label, other.label), "labels").toBe(false); }
  }
});

test("showroom: a product opens its category, with the pointer and with the keyboard", async ({ page, viewport }) => {
  await choose(page, "performance");
  await page.goto("/");
  const phone = page.locator('.hall-items a[data-item="phone"]');
  if (wide({ viewport })) { await phone.hover(); await expect(phone).toHaveClass(/\bon\b/); await page.mouse.move(2, 2); await expect(phone).not.toHaveClass(/\bon\b/); }
  const settled = () => page.waitForLoadState("networkidle"); // Safari reports a script that is still loading when the page is left.
  await settled();
  await phone.click();
  await expect(page).toHaveURL(/\/phones\/$/);
  await settled();
  await page.goBack();
  await expect(page).toHaveURL(/:\d+\/$/);
  await settled();
  await phone.focus();
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/\/phones\/$/);
  await settled();
});

test("showroom: a chosen product lights up and leads on, and Escape takes it back", async ({ page, viewport }) => {
  test.skip(!wide({ viewport }), "the way in through the hall belongs to wide screens");
  // The choice is made for the balanced picture. Whether 3D starts depends on the computer, and the way in works without it.
  await choose(page, "balanced");
  await page.route(/js\/hall\/stage\.js/, (route) => route.fulfill({ contentType: "text/javascript", body: "" }));
  await page.goto("/");
  await page.waitForLoadState("networkidle");
  const phone = page.locator('.hall-items a[data-item="phone"]');
  await phone.evaluate((link) => { link.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true, detail: 1 })); globalThis.seen = document.querySelector("#hall").classList.contains("entering"); dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" })); });
  expect(await page.evaluate(() => [globalThis.seen, document.querySelector("#hall").classList.contains("entering")])).toEqual([true, false]);
  await page.waitForTimeout(450);
  await expect(page).toHaveURL(/:\d+\/$/);
  await phone.click();
  await expect(page).toHaveURL(/\/phones\/$/);
});

test("graphics: the choice is kept, movement can be stopped, and nothing of 3D loads in the fast mode", async ({ page }) => {
  const asked = [];
  page.on("request", (request) => { if (/js\/hall\/(stage|three)/.test(request.url())) asked.push(request.url()); });
  await choose(page, "performance");
  await page.goto("/");
  await page.locator(".foot [data-view]").click();
  const dialog = page.getByRole("dialog");
  await expect(dialog.locator("input[value=performance]")).toBeChecked();
  expect((await new AxeBuilder({ page }).include("#view").withTags(TAGS).analyze()).violations).toEqual([]);
  await dialog.locator("input[name=still]").check();
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
  await expect(page.locator(".foot [data-view]")).toBeFocused();
  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("data-graphics", "performance");
  await expect(page.locator("html")).toHaveAttribute("data-still", "");
  expect(await page.evaluate(() => localStorage.getItem("ezpc-graphics"))).toBe("performance still");
  await page.waitForLoadState("networkidle");
  expect(asked).toEqual([]);
  await expect(page.locator("#hall canvas")).toHaveCount(0);
});

test("graphics: a visitor who asked for less movement gets the picture, without 3D", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await choose(page, "cinematic");
  await page.goto("/");
  await page.waitForLoadState("networkidle");
  await expect(page.locator("#hall canvas")).toHaveCount(0);
});

for (const base of ["", "/en"]) test(`about, questions and glossary ${base || "/he"}`, async ({ page }) => {
  for (const name of ["about", "faq", "glossary"]) {
    await page.goto(`${base}/${name}/`);
    await expect(page.locator("h1")).toHaveCount(1);
    for (const href of await page.locator("#app a").evaluateAll((links) => links.map((link) => link.getAttribute("href")))) expect((await page.request.get(href)).status(), href).toBe(200);
    for (const theme of ["light", "dark"]) {
      await page.evaluate((value) => { document.documentElement.dataset.theme = value; }, theme);
      expect((await new AxeBuilder({ page }).withTags(TAGS).analyze()).violations.map(({ id, nodes }) => `${id} ${nodes[0].target}`), `${name} ${theme}`).toEqual([]);
    }
  }
});

// Two round holes that touched once closed the cover over the fans, in the hall and in the builder alike.
test("nothing covers the fans of a graphics card", async ({ page, browserName }, info) => {
  test.skip(browserName !== "chromium" || info.project.name !== "desktop", "The shape is the same everywhere.");
  await page.goto("/faq/");
  const hidden = await page.evaluate(async () => {
    const { layout } = await import("/js/scene/layout.js");
    const { SAMPLE } = await import("/js/hall/sample.js");
    const out = {};
    for (const [folder, three] of [["hall", "hall/three.js"], ["scene", "vendor/three.js"]]) {
      const T = await import(`/js/${three}`);
      const { library } = await import(`/js/${folder}/models.js`);
      for (const name of ["AORUS", "TUF", "ASUS PRIME", "ZOTAC"]) {
        const part = { ...SAMPLE.gpu, name, title: name, modelName: name };
        const card = library().gpu(layout({ gpu: part }).at.gpu, part, {});
        card.updateMatrixWorld(true);
        const fans = card.children.filter((item) => item.children.some((child) => child.name === "rotor") && item.rotation.x > 0);
        let covered = fans.length ? 0 : 99;
        for (const fan of fans) {
          const box = new T.Box3().setFromObject(fan);
          const middle = box.getCenter(new T.Vector3());
          const reach = (box.max.x - box.min.x) / 2;
          for (let angle = 0; angle < 6.2; angle += 0.4) for (const part of [0.15, 0.5, 0.8]) {
            const [hit] = new T.Raycaster(new T.Vector3(middle.x + Math.cos(angle) * reach * part, -50, middle.z + Math.sin(angle) * reach * part), new T.Vector3(0, 1, 0)).intersectObject(card, true);
            if (hit && hit.point.y < box.min.y - 0.8) covered += 1;
          }
        }
        out[`${folder} ${name}`] = covered;
      }
    }
    return out;
  });
  for (const [card, count] of Object.entries(hidden)) expect(count, card).toBe(0);
});
