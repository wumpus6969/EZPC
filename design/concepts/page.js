// The behaviour every concept has. Each concept brings its own layout, style and markup for the pieces.
import { $, $$, B, D, FOOT, NAME, P, SLOTS, USES, change, check, esc, facts, fill, footer, gpuOf, ils, ladder, ltr, notes, num, oneShop, osOf, parts, pic, picker, plan, search, short, steps, swap, total, val, verdict, when, year } from "./lib.js";

export const shopsOf = (p) => (p.offers.length === 1 ? "חנות אחת" : `${p.offers.length} חנויות`);
export const ICON = { open: "M4 12h16M4 6h16M4 18h16", find: "M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14Zm5 12 5 5", box: "M4 7l8-4 8 4v10l-8 4-8-4ZM4 7l8 4 8-4M12 11v10", eq: "M5 4h5v16H5zM14 4h5v16h-5z", home: "M4 11 12 4l8 7v9h-5v-6H9v6H4Z", chat: "M4 5h16v11H10l-5 4v-4H4Z", save: "M6 4h12v16l-6-5-6 5Z", lap: "M5 5h14v10H5zM2 19h20" };
export const icon = (k) => `<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${ICON[k]}"/></svg>`;
export const fits = (p) => `${ils(p.offers[0].price)}`;
const say = (text) => { const n = $("#say"); n.textContent = ""; setTimeout(() => { n.textContent = text; }, 30); };

export function mount({ view, part, card, laptop, ready, cmpHead, option, onbuild }) {
  const pick = picker(option ?? ((c, on) => `<button type="button" class="opt" data-id="${c.p.id}" aria-pressed="${on}">${pic(c.p)}<span><b>${ltr(short(c.p))}</b><small>${esc(facts(c.p).join(", "))}</small>${c.bad ? `<small class="bad">${esc(c.bad)}</small>` : ""}</span><span class="opt-price"><b>${ils(c.p.price)}</b><small>${on ? "נבחר" : c.diff === 0 ? "אותו מחיר" : `${c.diff > 0 ? "+" : "−"}${ils(Math.abs(c.diff))}`}</small></span></button>`));
  const open = (slot, from) => pick(slot, from);
  const range = $("#budget"), use = $("#use");
  use.innerHTML = Object.entries(USES).map(([k, n]) => `<option value="${k}">${n}</option>`).join(""); use.value = B.use;
  const limits = () => { const rows = ladder(); range.min = Math.ceil(rows[0].total / 500) * 500; range.max = Math.ceil((rows.at(-1).total + 500) / 500) * 500; range.step = 500; };
  limits(); range.value = B.budget;
  const paintRange = () => { range.style.setProperty("--at", `${(range.value - range.min) / (range.max - range.min) * 100}%`); $("#budget-out").textContent = ils(Number(range.value)); };
  range.addEventListener("input", () => { paintRange(); plan(Number(range.value)); });
  use.addEventListener("change", () => { B.use = use.value; limits(); plan(Number(range.value)); paintRange(); });
  paintRange();

  function paint() {
    const own = parts(), v = verdict(), sum = total(), one = oneShop(), st = steps();
    fill("#parts", SLOTS.filter((s) => own[s]).map((s) => part(s, own[s])).join(""));
    $$("[data-total]").forEach((n) => { n.textContent = ils(sum); });
    const over = sum > B.budget;
    $("#over").hidden = !over; if (over) $("#over").textContent = `ההרכבה עוברת את התקציב ב־${ils(sum - B.budget)}.`;
    fill("#verdict", `<p class="verdict ${v.tone}"><b>${v.head}</b> <span>${v.ok.length} בדיקות עברו${v.open.length ? `, ${v.open.length === 1 ? "נתון אחד חסר" : `${v.open.length} נתונים חסרים`}` : ""}</span></p><details><summary>מה נבדק</summary><ul>${[...v.bad, ...v.open, ...v.ok].map((c) => `<li class="${c.status}">${esc(c.message)}</li>`).join("")}</ul></details>`);
    fill("#shops", `<div><span>הזול ביותר, מ־${one.shops} חנויות</span><b>${ils(sum)}</b></div><div><span>${one.full ? `הכול ב־${ltr(one.best.shop)}` : `ב־${ltr(one.best.shop)} יש ${one.best.have} מתוך ${one.of}`}</span><b>${one.full ? ils(one.best.sum) : "לא הכול במקום אחד"}</b></div>`);
    fill("#steps", [["זול יותר", st.less], ["חזק יותר", st.more]].filter(([, r]) => r).map(([n, r]) => `<button type="button" data-step="${r.total}"><span>${n}</span><b>${ils(r.total)}</b><small>${ltr([P(r.parts.cpu).modelName.replace(/^(AMD|Intel) /, ""), r.parts.gpu && val(P(r.parts.gpu), "chip")].filter(Boolean).join(" + "))}</small></button>`).join(""));
    view?.update(own); onbuild?.(own);
  }
  B.listeners.push(paint);

  document.addEventListener("click", (e) => {
    const b = e.target.closest("button,[data-pick]"); if (!b) return;
    const d = b.dataset;
    if (d.pick) open(d.pick, b);
    if (d.step) { const r = ladder().find((x) => x.total === Number(d.step)); range.value = Math.max(Number(range.value), r.total); if (r.total > B.budget) { B.budget = Number(range.value); } paintRange(); B.parts = { ...r.parts }; change(); say(`ההרכבה הוחלפה. ${ils(r.total)}`); }
    if (d.glow) { view.set({ glow: d.glow }); $$("[data-glow]").forEach((x) => x.setAttribute("aria-pressed", String(x === b))); document.documentElement.dataset.light = d.glow; }
    if (d.color) { view.set({ color: d.color === "product" ? null : d.color }); $$("[data-color]").forEach((x) => x.setAttribute("aria-pressed", String(x === b))); }
    if (d.turn) view.turn(Number(d.turn));
    if (d.cat) { cat = d.cat; goods(); }
    if (d.cmp) { const at = compare.indexOf(d.cmp); if (at >= 0) compare.splice(at, 1); else { if (compare.length > 2) compare.shift(); compare.push(d.cmp); } goods(); table(); say(at >= 0 ? "הוסר מההשוואה" : "נוסף להשוואה"); }
    if (d.use) { const p = P(d.use); swap(p.category, p.id); say(`${p.modelName} נכנס להרכבה`); $("#studio").scrollIntoView(); }
    if (b.id === "share") navigator.clipboard?.writeText(SLOTS.filter((s) => B.parts[s]).map((s) => `${NAME[s]}: ${P(B.parts[s]).name}, ${ils(P(B.parts[s]).price)}`).join("\n")).then(() => say("רשימת הרכיבים הועתקה"), () => say("אי אפשר להעתיק בדפדפן הזה"));
  });

  let cat = "gpu", compare = []; const seen = new Set();
  for (const id of D.compare) { const chip = val(P(id), "chip"); if (!seen.has(chip) && P(id).specs.lengthMm && compare.length < 3) { seen.add(chip); compare.push(id); } }
  function goods() {
    $("#cats").innerHTML = SLOTS.map((s) => `<button type="button" data-cat="${s}" aria-pressed="${s === cat}">${NAME[s]}<small>${num(D.counts[s].products)}</small></button>`).join("");
    const used = new Set(); fill("#goods", Object.values(D.products).filter((p) => p.category === cat && p.offers.length > 1).sort((a, b) => b.offers.length - a.offers.length || a.price - b.price).filter((p) => { const key = val(p, "chip") ?? p.modelId; return !used.has(key) && used.add(key); }).slice(0, 6).map((p) => card(p, compare.includes(p.id))).join(""));
  }
  function table() {
    const rows = compare.map(P); if (!rows.length) return fill("#cmp", `<p>בחרו מוצרים להשוואה מהרשימה.</p>`);
    const lines = [["מחיר", (p) => p.price, ils, "low"], ["חנויות", (p) => p.offers.length, num, "high"], ["זיכרון", (p) => val(p, "vramGb"), (n) => `${n}GB`, "high"], ["סוג זיכרון", (p) => val(p, "vramType")], ["אורך", (p) => val(p, "lengthMm"), (n) => `${n} מ״מ`], ["הספק השבב", (p) => val(p, "chipPowerW"), (n) => `${n}W`], ["ספק מומלץ", (p) => val(p, "recommendedPsuW"), (n) => `${n}W`], ["אחריות", (p) => p.offers[0]?.warranty, (n) => `${n} חודשים`]];
    const real = cat && rows.every((p) => p.category === "gpu") ? lines : lines.filter(([n]) => ["מחיר", "חנויות", "אחריות"].includes(n));
    fill("#cmp", `<div class="cmp-scroll" tabindex="0" role="region" aria-label="טבלת השוואה"><table><thead><tr><th scope="col"><span class="sr">נתון</span></th>${rows.map((p) => `<th scope="col">${cmpHead(p)}</th>`).join("")}</tr></thead><tbody>${real.map(([n, get, show = esc, best]) => { const all = rows.map(get), known = all.filter(Number.isFinite), top = best && known.length > 1 && new Set(known).size > 1 ? Math[best === "low" ? "min" : "max"](...known) : null; return `<tr><th scope="row">${n}</th>${all.map((x) => `<td${top !== null && x === top ? ` class="win"` : ""}>${x === undefined || x === null ? `<span class="none">לא צוין</span>` : show(x)}${top !== null && x === top ? `<small>${best === "low" ? "הנמוך" : "הגבוה"}</small>` : ""}</td>`).join("")}</tr>`; }).join("")}</tbody></table></div>`);
  }

  const lb = $("#l-budget"), lu = $("#l-use"), ls = $("#l-size");
  const WANT = { any: () => true, study: (p) => (val(p, "weightKg") ?? 9) <= 1.7 || val(p, "sizeIn") <= 14, game: (p) => val(p, "gpuOptions"), work: (p) => val(p, "ramGb") >= 16 };
  const laps = () => { const max = Number(lb.value); lb.style.setProperty("--at", `${(max - lb.min) / (lb.max - lb.min) * 100}%`); $("#l-budget-out").textContent = ils(max);
    const all = D.laptops.map(P).filter((p) => p.price <= max && WANT[lu.value](p) && (ls.value === "any" || (ls.value === "s" ? val(p, "sizeIn") <= 14.5 : val(p, "sizeIn") > 14.5))).sort((a, b) => b.price - a.price);
    $("#l-count").textContent = all.length ? `${all.length} מתאימים בדוגמה` : ""; fill("#laps", all.slice(0, 4).map((p) => laptop(p, notes(p))).join("") || `<p class="empty">אין מחשב שעונה על הכול. העלו את התקציב או בחרו שימוש אחר.</p>`); };
  for (const n of [lb, lu, ls]) n.addEventListener("input", laps);
  // The strongest gaming build of our own list at the price of the ready-made computer.
  const same = (p) => { const r = D.builds["gaming-1440p"].findLast((x) => x.total <= p.price); return r && { total: r.total, name: `${P(r.parts.cpu).modelName.replace(/^(AMD|Intel) /, "")} + ${val(P(r.parts.gpu), "chip")}` }; };
  fill("#ready-list", D.desktops.map(P).filter((p) => val(p, "gpuOptions")).sort((a, b) => a.price - b.price).filter(((used) => (p) => { const key = same(p)?.total; return key && !used.has(key) && used.add(key); })(new Set())).slice(0, 4).map((p) => ready(p, notes(p), same(p))).join(""));

  search($("#q"), $("#hits"), (p) => { if (SLOTS.includes(p.category)) { cat = p.category; goods(); } $(SLOTS.includes(p.category) ? "#products" : p.category === "laptop" ? "#laptops" : "#ready").scrollIntoView(); say(p.modelName); });
  $("#foot-links").innerHTML = footer(); $("#year").textContent = year; $("#checked").textContent = when(D.newest);
  const menu = $("#menu"); $("#menu-open")?.addEventListener("click", () => menu.showModal()); menu?.addEventListener("click", (e) => { if (e.target === menu || e.target.closest("a,[data-close]")) menu.close(); });
  paint(); goods(); table(); laps();
  document.documentElement.dataset.ready = "1";
}
void check; void FOOT; void gpuOf; void osOf;
