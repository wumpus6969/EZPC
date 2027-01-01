// The showroom on the home page. The links over the products are part of the page and work without this file, and the picture
// behind them is a plain image. On a screen that can draw it well, the 3D hall takes the place of the image. A wide screen
// shows all the products in one hall. A phone gets a tall room with one product in the middle: its list is an ordinary row
// that scrolls sideways, and the room behind it follows the finger.
import { mode, onChange, quick } from "../graphics.js";

const DWELL = 55; // A pointer that only passes over a product does not wake it.
const LEAVE = 260; // The way into a category. The page changes after this time, however far the picture got.

// Asks for a real graphics card. With any: true, whatever can draw is enough, because the visitor asked for it. A browser that would draw 3D with the processor alone says no here.
export const able = (any = false) => {
  try {
    const gl = document.createElement("canvas").getContext("webgl2", { failIfMajorPerformanceCaveat: !any });
    if (!gl) return false;
    // Some browsers draw with the processor without saying so. The name is read here and goes nowhere.
    const info = gl.getExtension("WEBGL_debug_renderer_info");
    const name = String(gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER));
    gl.getExtension("WEBGL_lose_context")?.loseContext();
    return any || !/swiftshader|llvmpipe|softpipe|software|basic render/i.test(name);
  } catch { return false; }
};

export function initHall(box) {
  const wide = matchMedia("(min-width: 62rem)");
  const links = [...box.querySelectorAll("a[data-item]")];
  const root = document.documentElement;
  let stage = null, canvas = null, turn = 0, failed = false, slow = false, lost = false;

  // The row of a phone, from left to right, and which product is in its middle: 2.5 is halfway between the third and the fourth.
  const list = links[0].closest("ul");
  const marks = [...box.querySelectorAll(".hall-marks i")];
  const row = [...links].sort((a, b) => a.getBoundingClientRect().left - b.getBoundingClientRect().left);
  let middle = null;
  const follow = () => {
    if (wide.matches) return;
    const view = list.getBoundingClientRect(), [first, second] = row.map((link) => link.parentElement.getBoundingClientRect());
    const gap = second.left - first.left, at = (view.left + view.width / 2 - first.left - first.width / 2) / gap;
    const now = row[Math.max(0, Math.min(row.length - 1, Math.round(at)))];
    if (stage) stage.slide(at, gap / canvas.clientHeight); else row.forEach((link, index) => link.style.setProperty("--off", Math.max(-1, Math.min(1, index - at)).toFixed(3)));
    if (now === middle && stage?.lit === now) return;
    middle = now;
    if (stage) stage.lit = now;
    for (const link of links) link.classList.toggle("on", link === now);
    marks.forEach((mark, index) => mark.classList.toggle("on", links[index] === now));
    stage?.over(now.dataset.item);
  };
  list.addEventListener("scroll", () => requestAnimationFrame(follow), { passive: true });

  const stop = () => { turn += 1; stage?.end(); canvas?.remove(); stage = canvas = null; box.classList.remove("live"); delete root.dataset.level; };
  const level = (name) => { root.dataset.level = name; };
  async function start() {
    const wish = mode();
    if (failed || quick() || (wish === "auto" && (slow || navigator.connection?.saveData || !able()))) { stop(); return; }
    if (stage) { stage.level(wish === "cinematic" ? 2 : 1); level(wish === "cinematic" ? "cinematic" : "balanced"); if (wish !== "auto") return; }
    const mine = (turn += 1);
    try {
      if (!stage) {
        const { createStage } = await import("./stage.js");
        if (mine !== turn) return;
        canvas = document.createElement("canvas"); canvas.setAttribute("aria-hidden", "true"); box.querySelector(".hall-view").append(canvas);
        // A phone may take the picture away while the page is in the background. It gets one more try when the visitor is back.
        canvas.addEventListener("webglcontextlost", () => {
          if (!stage) return;
          stop();
          if (lost) failed = true; else { lost = true; if (document.hidden) document.addEventListener("visibilitychange", () => start(), { once: true }); else setTimeout(start, 1500); }
        });
        stage = createStage(canvas, { level: wish === "cinematic" ? 2 : 1, pale: root.dataset.theme !== "dark", slim: wide.matches ? null : row.map((link) => link.dataset.item), onslow: () => { if (mode() === "auto") { slow = true; stop(); } } });
        level(wish === "cinematic" ? "cinematic" : "balanced");
        // One product at a time, with room between them for the page to answer.
        await stage.build(() => new Promise((go) => setTimeout(go, 12)));
        if (mine !== turn) return;
        follow();
        await stage.warm();
        if (mine !== turn) return;
        stage.draw(); requestAnimationFrame(() => requestAnimationFrame(() => { if (mine === turn) box.classList.add("live"); }));
      }
      if (wish !== "auto") return;
      // Auto: measured once on this screen. Fast gets the full picture, slow goes back to the image, and after that it only goes down.
      const gap = await stage.test();
      if (mine !== turn) return;
      if (gap > 40) { slow = true; stop(); } else if (gap < 18 && devicePixelRatio * innerWidth < 4000) { stage.level(2); level("cinematic"); const after = await stage.test(); if (mine === turn && after > 24) { stage.level(1); level("balanced"); } }
    } catch (error) { console.warn(error); failed = true; stop(); }
  }

  // What the pointer or the keyboard is on.
  let on = null, wait = 0, chosen = null;
  const wake = (link, across = 0) => { on = link; for (const item of links) item.classList.toggle("on", item === link); stage?.over(link?.dataset.item ?? null, across); };
  const warmed = new Set();
  const warm = (link) => { if (!warmed.has(link) && !navigator.connection?.saveData) { warmed.add(link); fetch(link.href, { priority: "low" }).catch(() => {}); } };
  const across = (event, link) => { const { left, width } = link.getBoundingClientRect(); return Math.max(-1, Math.min(1, ((event.clientX - left) / width) * 2 - 1)); };
  for (const link of links) {
    link.addEventListener("pointerenter", (event) => { if (event.pointerType === "touch" || chosen || !wide.matches) return; clearTimeout(wait); wait = setTimeout(() => { wake(link, across(event, link)); warm(link); }, DWELL); });
    link.addEventListener("pointermove", (event) => { if (event.pointerType !== "touch" && on === link && !chosen && wide.matches) stage?.over(link.dataset.item, across(event, link)); });
    link.addEventListener("pointerleave", () => { if (chosen || !wide.matches) return; clearTimeout(wait); wait = setTimeout(() => wake(null), DWELL); });
    link.addEventListener("focus", () => { if (wide.matches && link.matches(":focus-visible")) wake(link); });
    link.addEventListener("blur", () => { if (wide.matches && !chosen) wake(null); });
    link.addEventListener("click", (event) => {
      if (event.defaultPrevented || event.button || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      globalThis.soften?.(true);
      // The keyboard, a second press, a calm page and a phone go straight in.
      if (!event.detail || chosen || quick() || (!wide.matches && (!stage || link !== middle))) return;
      event.preventDefault(); clearTimeout(wait); chosen = link; wake(link);
      const view = box.querySelector(".hall-view").getBoundingClientRect(), place = link.getBoundingClientRect();
      box.style.setProperty("--x", `${((place.left + place.width / 2 - view.left) / view.width) * 100}%`);
      box.style.setProperty("--y", `${((place.top + place.height * .42 - view.top) / view.height) * 100}%`);
      box.classList.add("entering"); stage?.choose(link.dataset.item);
      setTimeout(() => { if (chosen === link) location.assign(link.href); }, LEAVE);
    });
  }
  // Back from a category with the page still in memory: everything is at rest again.
  const rest = () => { chosen = null; globalThis.soften?.(false); box.classList.remove("entering"); stage?.choose(null); if (wide.matches) wake(null); else { middle = null; follow(); } };
  addEventListener("pageshow", (event) => { if (event.persisted) rest(); });
  addEventListener("keydown", (event) => { if (event.key === "Escape" && chosen) rest(); });

  new IntersectionObserver(([entry]) => stage?.shown(entry.isIntersecting)).observe(box);
  new MutationObserver(() => stage?.pale(root.dataset.theme !== "dark")).observe(root, { attributeFilter: ["data-theme"] });
  const again = () => { slow = failed = false; start(); };
  onChange(again);
  // The hall and the tall room are two different stages.
  wide.addEventListener("change", () => { stop(); wake(null); middle = null; follow(); again(); });
  addEventListener("resize", () => requestAnimationFrame(follow), { passive: true });
  follow();
  // After the page itself is ready. Search, links and prices never wait for the hall.
  const idle = globalThis.requestIdleCallback ?? ((run) => setTimeout(run, 300));
  if (document.readyState === "complete") idle(start); else addEventListener("load", () => idle(start), { once: true });
}
