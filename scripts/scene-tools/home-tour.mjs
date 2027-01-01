import { createRequire } from "node:module"; import fs from "node:fs";
const require = createRequire(new URL("../../package.json", import.meta.url)); const { chromium } = require("@playwright/test");
const b = await chromium.launch({ channel: process.env.CHANNEL || undefined, args: ["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"] });
for (const old of [false, true]) { const c = await b.newContext({ viewport: { width: 1400, height: 900 } }); const p = await c.newPage(); p.on("pageerror", (e) => console.log("ERR", e.message));
  if (old) await p.route("**/js/scene/layout.js*", (r) => r.fulfill({ contentType: "text/javascript", body: fs.readFileSync("old-layout.js", "utf8") }));
  await p.goto("http://127.0.0.1:4173/"); await p.waitForTimeout(1500);
  const box = await p.evaluate(() => { const e = document.querySelector("#tour, .tour, [class*=tour]"); const r = e?.getBoundingClientRect(); return r && { c: e.className, id: e.id, y: r.top + scrollY, h: r.height }; }); console.log(old, box);
  for (const [i, f] of [0.02, 0.5, 0.9].entries()) { await p.evaluate((y) => scrollTo({ top: y, behavior: "instant" }), box.y + (box.h - 900) * f); await p.waitForTimeout(3500); await p.screenshot({ path: `t${old ? "o" : "n"}${i}.png` }); }
  await c.close(); } await b.close();
