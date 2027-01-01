// What the three concepts share: the real data, the real compatibility check, and the state of the build.
import { checkBuild } from "./js/compat.js";
import { formatMoney, formatNumber, formatWhen, t } from "./js/i18n.js";
import { picture } from "./stage.js";

export const D = await (await fetch(new URL("./data.json", import.meta.url))).json();
export const SLOTS = ["cpu", "gpu", "motherboard", "memory", "storage", "psu", "case", "cooler"];
export const NAME = { cpu: "מעבד", gpu: "כרטיס מסך", motherboard: "לוח אם", memory: "זיכרון", storage: "אחסון", psu: "ספק כוח", case: "מארז", cooler: "קירור" };
export const USES = { "gaming-1080p": "משחקים ב־1080p", "gaming-1440p": "משחקים ב־1440p", "gaming-4k": "משחקים ב־4K", study: "לימודים ועבודה", content: "עריכה ותלת־ממד" };
export const ils = (n) => formatMoney(n, "ILS");
export const num = formatNumber, when = formatWhen;
export const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
export const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
export const P = (id) => D.products[id];
export const val = (p, k) => p?.specs?.[k]?.value;
export const ltr = (s) => `<bdi dir="ltr">${esc(s)}</bdi>`;
const size = (gb) => (gb >= 1000 ? `${gb / 1000}TB` : `${gb}GB`);
export const facts = (p) => ({
  cpu: [val(p, "socket"), val(p, "cores") && `${val(p, "cores")} ליבות`], gpu: [val(p, "vramGb") && `${val(p, "vramGb")}GB ${val(p, "vramType") ?? ""}`, val(p, "lengthMm") && `${val(p, "lengthMm")} מ״מ`],
  motherboard: [val(p, "chipset"), val(p, "formFactor")], memory: [val(p, "capacityGb") && `${val(p, "capacityGb")}GB`, val(p, "memoryType")], storage: [val(p, "capacityGb") && size(val(p, "capacityGb")), val(p, "interface")],
  psu: [val(p, "wattageW") && `${val(p, "wattageW")}W`, val(p, "efficiency")], case: [(val(p, "motherboardFormFactors") ?? []).includes("ATX") ? "ללוח ATX" : "ללוח קטן"], cooler: [{ liquid: "נוזל", air: "אוויר" }[val(p, "type")], val(p, "radiatorMm") && `${val(p, "radiatorMm")} מ״מ`],
  laptop: [val(p, "cpu"), val(p, "ramGb") && `${val(p, "ramGb")}GB`, val(p, "storageGb") && size(val(p, "storageGb"))], desktop: [val(p, "cpu"), val(p, "ramGb") && `${val(p, "ramGb")}GB`, val(p, "storageGb") && size(val(p, "storageGb"))],
}[p.category] ?? []).filter(Boolean);
export const gpuOf = (p) => val(p, "gpuOptions")?.[0] ?? (val(p, "graphics") === "integrated" ? "גרפיקה משולבת" : "לא צוין");
export const osOf = (p) => ({ FreeDOS: "בלי Windows" }[val(p, "os")] ?? val(p, "os") ?? "לא צוין");
export const short = (p) => { const name = p.category === "gpu" && val(p, "chip") ? `${p.manufacturer} ${val(p, "chip")}` : p.modelName.replace(/ ?\([^)]*\)/g, "").trim(); return name.length > 44 ? `${name.slice(0, 42)}…` : name; };

// Plain facts a person should know, read from the specifications. Nothing here is an opinion or a score.
export function notes(p) {
  const good = [], mind = [], ram = val(p, "ramGb"), gb = val(p, "storageGb"), kg = val(p, "weightKg");
  if (val(p, "gpuOptions")) good.push("כרטיס מסך נפרד"); else if (val(p, "graphics") === "integrated") mind.push("בלי כרטיס מסך נפרד");
  if (ram >= 32) good.push(`${ram}GB זיכרון`); if (ram && ram < 16) mind.push(`רק ${ram}GB זיכרון`);
  if (kg && kg <= 1.45) good.push(`קל, ${kg} ק״ג`); if (val(p, "panel") === "OLED") good.push("מסך OLED"); if (val(p, "refreshHz") >= 120) good.push(`מסך ${val(p, "refreshHz")}Hz`);
  if (gb >= 1000) good.push(`${size(gb)} אחסון`); if (gb && gb < 500) mind.push(`רק ${size(gb)} אחסון`);
  if (/Windows/.test(val(p, "os") ?? "")) good.push("Windows כלול"); else if (val(p, "os") === "FreeDOS") mind.push("Windows לא כלול");
  return { good: good.slice(0, 3), mind: mind.slice(0, 2) };
}

const first = D.builds["gaming-1440p"];
export const B = { use: "gaming-1440p", budget: 8500, parts: {}, listeners: [] };
export const parts = () => Object.fromEntries(Object.entries(B.parts).map(([s, id]) => [s, P(id)]));
export const ladder = () => D.builds[B.use];
export const change = () => B.listeners.forEach((f) => f());
export function plan(budget = B.budget, use = B.use) {
  B.budget = budget; B.use = use; const row = ladder().findLast((r) => r.total <= budget);
  B.short = !row; B.parts = { ...(row ?? ladder()[0]).parts }; change();
}
export const swap = (slot, id) => { B.parts = { ...B.parts, [slot]: id }; change(); };
export const total = () => Object.values(B.parts).reduce((sum, id) => sum + (P(id).price ?? 0), 0);
export const check = (own = parts()) => checkBuild(own);
export function steps() { const now = total(), rows = ladder(); return { less: rows.findLast((r) => r.total < now * .97), more: rows.find((r) => r.total > now * 1.03) }; }
// Everything in one shop, when one shop has all the parts. Otherwise the shop with the most of them.
export function oneShop() {
  const ids = Object.values(B.parts), all = new Map();
  for (const id of ids) for (const o of P(id).offers) { const row = all.get(o.shop) ?? { shop: o.shop, sum: 0, have: 0 }; row.sum += o.price; row.have += 1; all.set(o.shop, row); }
  const rows = [...all.values()].sort((a, b) => b.have - a.have || a.sum - b.sum), shops = new Set(ids.map((id) => P(id).offers[0]?.shop));
  return { best: rows[0], full: rows[0]?.have === ids.length, of: ids.length, shops: shops.size };
}
export const choices = (slot) => Object.values(D.products).filter((p) => p.category === slot && p.price !== null).sort((a, b) => a.price - b.price).map((p) => { const bad = check({ ...parts(), [slot]: p }).checks.find((c) => c.status === "incompatible"); return { p, bad: bad?.message ?? null, diff: p.price - (P(B.parts[slot])?.price ?? 0) }; });
export function verdict() {
  // "unverified" fits by the shop's figures, and only the maker's own page is missing. "missing" is a figure nobody states.
  const c = check(), of = (...names) => c.checks.filter((x) => names.includes(x.status)), bad = of("incompatible"), ok = of("compatible", "unverified"), open = of("missing");
  return { bad, ok, open, head: bad.length ? "יש רכיבים שלא מתאימים" : c.unselected.length ? "חסרים רכיבים" : open.length ? "אין התנגשות ידועה" : "הכול מתאים לפי המפרט", tone: bad.length ? "bad" : open.length || c.unselected.length ? "open" : "good" };
}

// Pictures are drawn one after the other, when they come near the screen.
const shelf = new Map(); let line = Promise.resolve();
const see = new IntersectionObserver((rows) => rows.forEach(({ isIntersecting, target }) => { if (!isIntersecting) return; see.unobserve(target); const id = target.dataset.pic;
  if (!shelf.has(id)) { shelf.set(id, (line = line.catch(() => {}).then(() => new Promise((r) => setTimeout(r, 10))).then(() => picture(P(id))))); } shelf.get(id).then((src) => { target.src = src; }); }), { rootMargin: "400px" });
export const pic = (p, cls = "") => `<img class="pic ${cls}" data-pic="${p.id}" width="360" height="240" alt="" src="data:image/gif;base64,R0lGODlhAQABAAAAACH5BAEKAAEALAAAAAABAAEAAAICTAEAOw==">`;
export const pics = (root = document) => $$("[data-pic]", root).forEach((i) => { if (!i.src.startsWith("blob")) see.observe(i); });
export const fill = (sel, html) => { const n = typeof sel === "string" ? $(sel) : sel; n.innerHTML = html; pics(n); return n; };

// The window for choosing a part, with the real check of every option against the rest of the build.
export function picker(row) {
  const box = document.createElement("dialog"); box.className = "picker"; document.body.append(box); let from;
  box.addEventListener("click", (e) => { if (e.target === box || e.target.closest("[data-close]")) return box.close(); const b = e.target.closest("[data-id]"); if (b) { swap(box.dataset.slot, b.dataset.id); box.close(); } });
  box.addEventListener("close", () => { const again = from && document.getElementById(from); again?.focus(); });
  return (slot, opener) => { from = opener?.id; box.dataset.slot = slot; const list = choices(slot); fill(box, `<div class="picker-head"><h2>בחירת ${NAME[slot]}</h2><button type="button" class="x" data-close aria-label="סגירה">✕</button></div><ul>${list.map((c) => `<li>${row(c, c.p.id === B.parts[slot])}</li>`).join("")}</ul>`); box.showModal(); $(`[data-id="${CSS.escape(B.parts[slot] ?? "")}"]`, box)?.scrollIntoView({ block: "center" }); };
}
export function search(input, list, go) {
  const all = Object.values(D.products).filter((p) => p.price !== null);
  input.addEventListener("input", () => { const q = input.value.trim().toLowerCase().split(/\s+/).filter(Boolean); const hits = q.length ? all.filter((p) => q.every((w) => `${p.name} ${NAME[p.category] ?? ""}`.toLowerCase().includes(w))).sort((a, b) => b.offers.length - a.offers.length).slice(0, 6) : []; list.hidden = !q.length; list.innerHTML = hits.map((p) => `<li><a href="#products" data-go="${p.id}"><span>${ltr(short(p))}</span><b>${ils(p.price)}</b></a></li>`).join("") || `<li class="none">לא נמצא בדוגמה. באתר החיפוש עובר על כל הקטלוג.</li>`; });
  list.addEventListener("click", (e) => { const a = e.target.closest("[data-go]"); if (!a) return; e.preventDefault(); list.hidden = true; input.value = ""; go(P(a.dataset.go)); });
  input.form.addEventListener("submit", (e) => { e.preventDefault(); $("a", list)?.click(); });
  input.addEventListener("keydown", (e) => { if (e.key === "Escape") list.hidden = true; });
}
export const FOOT = [
  ["הכלים שלנו", ["הרכבת מחשב", "השוואת מחירים", "בדיקת התאמה", "עוזר EZPC", "מחשבים ניידים", "מחשבים מוכנים"]],
  ["מרכז מידע", ["מילון מונחים", "שאלות נפוצות", "מדריכי קנייה", "איך לבחור מחשב", "איך אנחנו משווים מחירים", "איך אנחנו בודקים התאמה"]],
  ["אודות EZPC", ["מי אנחנו", "יצירת קשר", "שיתופי פעולה", "דיווח על טעות", "הצטרפות לחנויות"]],
  ["משפטי ושקיפות", ["תנאי שימוש", "פרטיות", "נגישות", "גילוי נאות", "איך אנחנו ממליצים"]],
];
export const footer = () => FOOT.map(([head, links]) => `<div><h3>${head}</h3><ul>${links.map((l) => `<li><a href="#top">${l}</a></li>`).join("")}</ul></div>`).join("");
export const year = new Date().getFullYear();
export { t };
plan(B.budget);
void first;
