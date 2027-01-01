import { createRequire } from "node:module";
const { chromium } = createRequire(new URL("../../package.json", import.meta.url))("@playwright/test");
const soft = process.argv[2] === "soft"; const port = process.argv[3] ?? 4173; const old = port !== "4173" && port !== 4173;
const b = await chromium.launch({ channel: process.env.CHANNEL || undefined, args: soft ? ["--use-angle=swiftshader", "--enable-unsafe-swiftshader"] : ["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"] });
const q = "cpu=amd-ryzen-7-9800x3d-8-core-am5-processor&motherboard=asus-rog-strix-x870e-e-gaming-wifi-am5-atx-motherboard&gpu=msi-geforce-rtx-5080-16g-gaming-trio-oc-graphics-card&memory=g-skill-trident-z5-rgb-48gb-ddr5-7200-cl36-kit&storage=samsung-990-pro-2tb-pcie-4-0-nvme-m-2-ssd&psu=corsair-rm1000x-shift-1000w-80-gold-atx-3-1-psu&case=lian-li-o11-vision-compact-black&cooler=corsair-icue-link-titan-rx-360-lcd-black";
for (const [view, cpu] of [["desktop", 1], ["phone", 4]]) for (const quality of old ? ["old"] : ["saver", "balanced", "high", "auto"]) {
  const p = await b.newPage({ viewport: view === "phone" ? { width: 390, height: 844 } : { width: 1400, height: 950 }, deviceScaleFactor: view === "phone" ? 3 : 1 });
  await p.addInitScript((v) => localStorage.setItem("ezpc-scene", JSON.stringify({ quality: v })), quality);
  const s = await p.context().newCDPSession(p); await s.send("Emulation.setCPUThrottlingRate", { rate: cpu });
  await s.send("Network.enable"); let bytes = 0; s.on("Network.loadingFinished", (e) => { bytes += e.encodedDataLength; });
  await p.goto(`http://127.0.0.1:${port}/en/builder/`); await p.waitForTimeout(600); bytes = 0;
  const r = await p.evaluate(async ([query, old]) => {
    const ST = await import("/js/store.js"); const shapes = await ST.loadShapes?.(); const st = await ST.loadCategories([...new URLSearchParams(query).keys()]);
    const parts = Object.fromEntries([...new URLSearchParams(query)].map(([k, id]) => [k, st.byId.get(id)]));
    const d = document.createElement("div"); document.querySelector("main").prepend(d); d.scrollIntoView();
    const t0 = performance.now(); const v = await import("/js/scene/view.js"); const t1 = performance.now();
    const m = v.mountScene(d, { shapes, price: () => 1, reason: () => null, change() {} }); m.update(parts); d.querySelector("canvas").scrollIntoView({ block: "center", behavior: "instant" }); const t2 = performance.now();
    await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))); const t3 = performance.now();
    const c = d.querySelector("canvas"); if (!old) while (!c.dataset.ready && performance.now() - t3 < 15000) await new Promise((r) => setTimeout(r, 20)); const t4 = performance.now();
    const a = { ...(m.state?.() ?? {}) };
    const t5 = performance.now(); m.update({ ...parts, memory: undefined }); const t6 = performance.now(); m.update(parts); 
    await new Promise((r) => setTimeout(r, 1500));
    for (const x of d.querySelectorAll(".scene-looks button")) if (/Turn by|Fans/.test(x.textContent)) x.click();
    await new Promise((r) => setTimeout(r, 1500));
    let n = 0; const gaps = []; let l = performance.now(); const e = l + 4000; await new Promise((r) => { const f = (t) => { gaps.push(t - l); l = t; n += 1; performance.now() < e ? requestAnimationFrame(f) : r(); }; requestAnimationFrame(f); });
    gaps.sort((a, b) => a - b); const z = m.state?.() ?? {};
    const out = { load: Math.round(t1 - t0), build: Math.round(t2 - t1), first: Math.round(t3 - t2), photo: Math.round(t4 - t3), swap: Math.round(t6 - t5), fps: Math.round(n / 4), p95: Math.round(gaps[Math.floor(gaps.length * 0.95)]), ended: z.quality, scale: z.scale, calls: z.calls, tri: a.triangles, geo: a.geometries, tex: a.textures, heapMB: Math.round(performance.memory.usedJSHeapSize / 1e6) };
    m.stop(); return out;
  }, [q, old]);
  console.log(view, quality, `${Math.round(bytes / 1024)}KB`, JSON.stringify(r)); await p.close();
}
await b.close();
