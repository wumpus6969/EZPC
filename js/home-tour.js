// The part of the home page that opens a computer while the page scrolls, and then builds one for a budget.
// All parts, prices and checks are the site's own: data/home.json, the recommendation engine and the compatibility check.
// Without 3D the same section is a picture, the same list of parts with prices, and the same budget tool.
import { art } from "./art.js";
import { emptyBuild, encode, loadBuild } from "./build-state.js";
import { BUILD_SLOTS } from "./categories.js";
import { h } from "./dom.js";
import { mode, onChange, quick } from "./graphics.js";
import { able } from "./hall/index.js";
import { formatMoney, path, plural, t } from "./i18n.js";
import { pop, run } from "./motion.js";
import { bestOffer } from "./pricing.js";
import { planBuild } from "./recommend.js";
import { loadCategories } from "./store.js";
import { ltr, productUrl } from "./ui.js";

const one = (slot) => t(`cat.${slot}.one`);
const money = (amount) => formatMoney(amount, "ILS");
const between = (from, to, x) => Math.max(0, Math.min(1, (x - from) / (to - from)));

export function initTour(section, { tour, rules }) {
  const root = document.documentElement;
  const view = section.querySelector(".tour-view"), tags = section.querySelector(".tags"), beats = [...section.querySelectorAll(".beat")];
  const form = section.querySelector("form"), slider = form.querySelector("[name=budget]"), amount = form.querySelector("output"), said = form.querySelector("[role=status]"), sum = section.querySelector("#plan-sum"), list = section.querySelector("#plan-parts"), openIt = section.querySelector("#plan-open"), forWhat = section.querySelector("#plan-for"), more = section.querySelector("#tour-more"), meter = section.querySelector(".gauge i");
  const narrow = matchMedia("(max-width: 61.99rem)"), flat = matchMedia("(orientation: landscape) and (max-height: 34rem)"), side = document.dir === "rtl" ? -1 : 1;
  const priceOf = (product) => bestOffer(product, rules)?.price ?? null;
  const shown = Object.fromEntries(tour.map((product) => [product.category, product]));
  let built = null, stage = null, canvas = null, beat = -1, turn = 0, failed = false, slow = false, on3d = null, near = false;

  // The parts of the computer that opens, each with the lowest price that was checked in the last day.
  const row = (slot, product, link = {}) => h("li", { "data-slot": slot }, h("a", { href: productUrl(product.id, slot), ...link }, art(product), h("span", {}, one(slot)), h("bdi", { class: "part-name", dir: "ltr" }, product.title), h("strong", {}, priceOf(product) === null ? t("home.tour.none") : money(priceOf(product)))));
  const slots = BUILD_SLOTS.filter((slot) => shown[slot]);
  const known = slots.map((slot) => priceOf(shown[slot])).filter((price) => price !== null);
  if (slots.length) {
    tags.replaceChildren(...slots.map((slot) => row(slot, shown[slot])));
    section.querySelector("#tour-sum").textContent = known.length === slots.length ? t("home.tour.sum", { amount: money(known.reduce((a, b) => a + b, 0)) }) : t("home.tour.part");
  }

  // In the pictures mode both builds stand on one page. On a narrow screen the parts of the example wait behind a button, so that the
  // parts and the sum beside the budget are those of the visitor's own build. Nothing here changes with 3D, which shows one at a time.
  more.hidden = !slots.length;
  more.addEventListener("click", () => more.setAttribute("aria-expanded", String(!tags.classList.toggle("shut"))));

  // The budget. The prices load once, when the visitor gets here, and every step of the ladder is worked out once for each use.
  let store = null, asked = 0, wait = 0;
  const plans = new Map();
  const wish = () => { const data = new FormData(form); return { use: data.get("use"), resolution: data.get("use") === "gaming" ? data.get("resolution") : null, budget: Number(slider.value) }; };
  const face = () => { slider.style.setProperty("--at", `${((slider.value - slider.min) / (slider.max - slider.min)) * 100}%`); amount.textContent = money(Number(slider.value)); slider.setAttribute("aria-valuetext", amount.textContent); form.querySelector(".plan-resolution").hidden = wish().use !== "gaming"; };
  async function answer() {
    const mine = (asked += 1), { use, resolution, budget } = wish(), id = `${use} ${resolution}`;
    try {
      if (!plans.has(id)) {
        section.dataset.busy = ""; if (!built) said.textContent = t("home.plan.wait");
        store ??= loadCategories(BUILD_SLOTS).catch((error) => { store = null; throw error; });
        const { products } = await store, prices = new Map();
        await new Promise((go) => setTimeout(go, 30)); // The message is on the screen before the work starts.
        if (!plans.has(id)) plans.set(id, planBuild({ use, resolution }, { products, priceOf: (product) => { if (!prices.has(product.id)) prices.set(product.id, priceOf(product)); return prices.get(product.id); } }));
      }
      if (mine !== asked) return;
      show(plans.get(id)(budget), { use, resolution, budget });
    } catch (error) { console.warn(error); if (mine === asked) { clear(); said.textContent = t("home.plan.failed"); } }
    if (mine === asked) delete section.dataset.busy;
  }
  // No parts, sum or link of an earlier choice stay beside a choice that has no answer.
  const clear = () => { built = null; sum.replaceChildren(); list.replaceChildren(); forWhat.textContent = ""; meter.style.width = "0"; openIt.hidden = true; };
  function show(result, { use, resolution, budget }) {
    if (!result.ok) { clear(); said.textContent = t("recommend.none"); return; }
    const old = built, parts = Object.fromEntries(Object.entries(result.parts).filter(([, product]) => product)), open = result.compatibility.checks.filter((check) => ["missing", "unverified"].includes(check.status)).length;
    built = { parts, known: result.known };
    const total = h("strong", {}); sum.replaceChildren(total, h("span", {}, t("builder.shipping"))); run(total, old?.known ?? null, result.known, money);
    const over = result.known > budget;
    forWhat.textContent = t(over ? "home.plan.over" : "home.plan.for", { wish: [t(`home.plan.use.${use}`), resolution && t(`home.plan.resolution.${resolution}`)].filter(Boolean).join(", "), amount: money(budget) });
    section.toggleAttribute("data-over", over); meter.style.width = `${Math.min(100, (result.known / budget) * 100)}%`;
    said.textContent = `${over ? t("home.plan.low", { amount: money(result.known) }) : t("home.plan.left", { amount: money(budget - result.known) })} ${t(`builder.verdict.${result.compatibility.status}`)}. ${open ? plural("builder.verdict.not-verified.text", open) : ""}`;
    const fresh = Object.keys(parts).filter((slot) => old?.parts[slot]?.id !== parts[slot].id);
    list.replaceChildren(...BUILD_SLOTS.filter((slot) => parts[slot]).map((slot) => row(slot, parts[slot])));
    if (old) for (const slot of fresh) pop(list.querySelector(`[data-slot="${slot}"] .art`));
    openIt.hidden = false; // The very same parts go to the builder, by their addresses.
    openIt.href = path(`/builder/?${encode({ ...emptyBuild(), parts: Object.fromEntries(Object.entries(parts).map(([slot, product]) => [slot, product.id])), budget })}`);
    section.querySelector("#plan-note").hidden = !Object.keys(loadBuild().parts).length;
    if (beat === 2 && fresh.length) wear(parts, fresh);
  }
  form.addEventListener("input", () => { face(); clearTimeout(wait); wait = setTimeout(answer, 140); });
  form.addEventListener("submit", (event) => { event.preventDefault(); if (!openIt.hidden) openIt.click(); else answer(); });
  face();

  // The computer in the hall wears the parts of the beat that is on.
  const wear = (parts, fresh) => { if (!stage || on3d === parts) return; on3d = parts; stage.load(parts, fresh); };
  function aim(jump = false) {
    if (!section.classList.contains("live")) return;
    const { top, height } = section.getBoundingClientRect(), tall = innerHeight, p = between(0, 1, -top / (height - tall)), now = p < .22 ? 0 : p < .64 ? 1 : 2, phone = narrow.matches;
    if (now !== beat) {
      beat = now; beats.forEach((item, index) => { item.classList.toggle("on", index === now); }); tags.classList.toggle("on", now === 1);
      if (now === 2 && built) wear(built.parts, []); if (now < 2) wear(shown, []);
    }
    if (!stage) return;
    const open = between(.18, .42, p) * (1 - between(.56, .7, p));
    stage.shown(top < tall && top + height > 0);
    stage.go({ turn: (.95 - p * .75) * -side, tilt: 1.32 - (now === 1 ? .06 : 0), far: phone ? (now === 2 ? 1.85 : 1.06 + open * .1) : 1.16 - open * .1, x: phone ? 0 : side * .17, y: phone ? (now === 2 ? -.285 : .12) : .03, open, ring: open > .5 ? 1.1 : 0 }, jump);
  }
  // The labels follow their parts. Two labels never lie on each other.
  function label() {
    if (beat !== 1) return;
    const wide = canvas.clientWidth, low = Math.min(canvas.clientHeight, innerHeight) - (narrow.matches ? 76 : 8), high = narrow.matches ? canvas.clientHeight * 0.27 : 130, used = [];
    const boxes = [...tags.children].map((item) => ({ item, at: stage.at(item.dataset.slot), half: item.offsetWidth / 2, tall: item.offsetHeight })).filter(({ at }) => at).sort((a, b) => a.at[1] - b.at[1]);
    for (const { item, at, half, tall } of boxes) {
      const x = Math.max(half + 8, Math.min(wide - half - 8, at[0]));
      let y = Math.max(high, at[1] - tall - 6);
      for (let again = true; again;) { again = false; for (const other of used) if (Math.abs(other.x - x) < other.half + half + 6 && Math.abs(other.y - y) < tall + 4) { y = other.y + tall + 4.5; again = true; } }
      y = Math.min(low - tall, y); used.push({ x, y, half }); item.style.transform = `translate(${x - half}px, ${y}px)`;
    }
  }
  // The keyboard can reach every link. The page then goes to the beat that shows it.
  const reach = (index) => { if (!section.classList.contains("live") || beat === index) return; scrollTo({ top: section.offsetTop + (section.offsetHeight - innerHeight) * [0, .48, .9][index], behavior: "instant" }); aim(true); };
  tags.addEventListener("focusin", () => reach(1)); beats[2].addEventListener("focusin", () => reach(2));

  const calm = () => { turn += 1; stage?.end(); canvas?.remove(); stage = canvas = on3d = null; if (!section.classList.contains("live")) return; const inside = section.getBoundingClientRect().top < 0 && section.getBoundingClientRect().bottom > innerHeight, was = beat; section.classList.remove("live", "lit"); beat = -1; beats.forEach((item) => item.classList.remove("on")); for (const item of tags.children) item.style.transform = ""; if (inside) (beats[was] ?? section).scrollIntoView({ block: "start", behavior: "instant" }); };
  const can = () => { const choice = mode(); return slots.length === BUILD_SLOTS.length && !failed && !flat.matches && !quick() && !(choice === "auto" && (slow || navigator.connection?.saveData)) && able(choice !== "auto"); };
  async function start() {
    if (!can()) { calm(); return; }
    section.classList.add("live"); aim(); // The place in the page is set at once, so that nothing moves later.
    if (stage) { stage.level(mode() === "cinematic" ? 2 : 1); return; }
    if (!near) return;
    const mine = (turn += 1);
    try {
      const { createTour } = await import("./hall/tour.js");
      if (mine !== turn) return;
      canvas = document.createElement("canvas"); canvas.setAttribute("aria-hidden", "true"); view.append(canvas);
      canvas.addEventListener("webglcontextlost", () => { if (stage) { failed = true; calm(); } });
      let level = mode() === "cinematic" || (mode() === "auto" && root.dataset.level === "cinematic" && !narrow.matches) ? 2 : 1;
      stage = createTour(canvas, { level, side, pale: root.dataset.theme !== "dark", onframe: label, onslow: () => { if (mode() !== "auto") return; if (level > 1) stage.level(level = 1); else { slow = true; calm(); } } });
      beat = -1; stage.load(shown); on3d = shown; await stage.warm();
      if (mine !== turn) return;
      aim(true); section.classList.add("lit");
    } catch (error) { console.warn(error); failed = true; calm(); }
  }
  let asleep = 0;
  addEventListener("scroll", () => { asleep ||= requestAnimationFrame(() => { asleep = 0; aim(); }); }, { passive: true });
  addEventListener("resize", () => aim());
  // The 3D and the prices of all parts load only when the visitor is on the way here.
  new IntersectionObserver((entries, watch) => { if (entries.some((entry) => entry.isIntersecting)) { watch.disconnect(); near = true; start(); if (!built) answer(); } }, { rootMargin: "60% 0%" }).observe(section);
  new IntersectionObserver(([entry]) => stage?.shown(entry.isIntersecting)).observe(section);
  new MutationObserver(() => stage?.pale(root.dataset.theme !== "dark")).observe(root, { attributeFilter: ["data-theme"] });
  onChange(() => { slow = failed = false; start(); });
  // A phone that is turned: held sideways it is too low for the 3D, so the picture and the list take its place.
  // The visitor stays at the same part of the page: it is written down while the page scrolls, because after the turn it is too late.
  const blocks = [...section.parentElement.children], head = 80;
  let place = null, wide = innerWidth, held = flat.matches; // A turn is over only when this part has answered it.
  const note = () => {
    if (innerWidth !== wide || flat.matches !== held) return;
    const node = blocks.find((block) => { const { height, bottom } = block.getBoundingClientRect(); return height && bottom > head; });
    if (!node) return;
    const { top, height } = node.getBoundingClientRect();
    place = { node, part: (head - top) / height, beat: top > head ? 0 : section.classList.contains("live") ? beat : beats[2].getBoundingClientRect().top < innerHeight * .6 ? 2 : 1 };
  };
  const back = ({ node, part, beat: was }) => {
    if (node === section && was > 0) { if (section.classList.contains("live")) { beat = -1; reach(was); } else beats[was].scrollIntoView({ block: "start", behavior: "instant" }); return; }
    const { top, height } = node.getBoundingClientRect();
    scrollBy({ top: top + part * height - head, behavior: "instant" });
  };
  addEventListener("scroll", () => requestAnimationFrame(note), { passive: true });
  flat.addEventListener("change", () => { const was = place; start(); if (was) back(was); wide = innerWidth; held = flat.matches; });
  addEventListener("resize", () => { if (flat.matches === held) wide = innerWidth; });
  start();
}
