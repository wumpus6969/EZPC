// node shot.mjs out.png "<query>" [mobile] [js steps: spread|glassoff|view:front|focus:gpu|zoom:n ...]
import { createRequire } from "node:module";
const require = createRequire(new URL("../../package.json", import.meta.url));
const { chromium } = require("@playwright/test");
const jobs = JSON.parse(process.argv[2]);
const port = process.env.P ?? 4173;
const b = await chromium.launch({ channel: process.env.CHANNEL || undefined, args: ["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"] });
await Promise.all(jobs.map(async (j) => {
  const c = await b.newContext({ viewport: j.mobile ? { width: 390, height: 844 } : { width: 1400, height: 950 }, deviceScaleFactor: j.dpr ?? 1 });
  const p = await c.newPage();
  p.on("console", (m) => { if (m.type() === "error" || m.type() === "warning") console.log(j.out, m.type(), m.text().slice(0, 300)); });
  p.on("pageerror", (e) => console.log(j.out, "PAGEERROR", e.message, e.stack?.slice(0, 400)));
  await p.goto(`http://127.0.0.1:${port}${j.en ? "/en" : ""}/builder/?${j.q}`);
  await p.locator(".scene-head button").click();
  try { await p.locator("canvas.scene-canvas").waitFor({ timeout: 9000 }); } catch { console.log(j.out, await p.evaluate(async () => { try { const v = await import("/js/scene/view.js"); const s = await import("/js/store.js"); const q = new URLSearchParams(location.search); const st = await s.loadCategories([...q.keys()]); const parts = Object.fromEntries([...q].map(([k, id]) => [k, st.byId.get(id)])); const d = document.createElement("div"); document.body.append(d); v.mountScene(d, { price: () => 1, reason: () => null, change() {} }).update(parts); return "no error"; } catch (e) { return e.stack; } })); await c.close(); return; }
  for (const s of j.steps ?? []) { if (s.startsWith("#")) await p.locator(s).click(); else if (s.startsWith("sel:")) { const [, id, v] = s.split(":"); await p.locator(id).selectOption(v); } else if (s.startsWith("view:")) await p.locator(".scene-views button").nth(+s.slice(5)).click(); else if (s.startsWith("look:")) await p.locator(".scene-looks button").nth(+s.slice(5)).click(); else if (s.startsWith("move:")) { const [, n, k] = s.split(":"); for (let i = 0; i < (k ?? 1); i++) await p.locator(".scene-move button").nth(+n).click(); } }
  await p.waitForTimeout(j.wait ?? 900); await p.waitForFunction(() => document.querySelector("canvas.scene-canvas")?.dataset.ready, null, { timeout: 30000 }).catch(() => console.log(j.out, "not ready")); console.log(j.out, await p.evaluate(() => document.querySelector("canvas.scene-canvas")?.dataset.quality));
  if (j.page) await p.screenshot({ path: j.out, fullPage: false }); else await p.locator(".scene-stage").screenshot({ path: j.out });
  await c.close();
}));
await b.close();
