// The real catalogue, the site's own compatibility check, and the state of the build. Nothing here invents a value.
import { CATEGORIES, BUILD_SLOTS } from "./core/js/categories.js";
import { checkBuild, nextActions } from "./core/js/compat.js";
import { formatSpec } from "./core/js/format.js";
import { formatMoney, formatNumber, formatWhen, has, LANG, t } from "./core/js/i18n.js";

export { BUILD_SLOTS, CATEGORIES, checkBuild, formatSpec, has, LANG, nextActions, t };
export const L = (he, en) => (LANG === "en" ? en : he);
export const ils = (n) => formatMoney(n, "ILS"), num = formatNumber, when = formatWhen;
export const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
export const ltr = (s) => `<bdi dir="ltr">${esc(s)}</bdi>`;
export const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const get = async (n) => { const r = await fetch(new URL(`./data/${n}.json`, import.meta.url)); if (!r.ok) throw new Error(n); return r.json(); };
export const INDEX = await get("index");
export const ROWS = INDEX.rows.map(([id, category, name, price, shops, high, maker, pic]) => ({ id, category, name, price, shops, high, maker, pic, text: `${name} ${maker}`.toLowerCase() }));
export const COUNT = INDEX.counts, TOTAL = ROWS.length, BY = new Map(ROWS.map((r) => [r.id, r]));
export const CATS = ["laptop", "monitor", "phone", "desktop", "tablet", "keyboards", "headphones", "networking", "gpu", "cpu", "motherboard", "memory", "storage", "psu", "case", "cooler", "accessories"];
export const cat = (c) => t(`cat.${c}`), one = (c) => (has(`cat.${c}.one`) ? t(`cat.${c}.one`) : cat(c));
// Twelve pictures share a sheet, and the most common products are on the first ones.
export const pic = (c, n, cls = "") => `<span class="pic ${cls}" aria-hidden="true" data-pic="pics/${c}-${Math.floor(n / 12)}.webp" data-at="${n % 12}"></span>`;
const shelf = new Map();
// One category in full. It is fetched when somebody needs it, and only once.
export const load = (c) => { if (!shelf.has(c)) shelf.set(c, get(c).then((rows) => rows.map((p) => ({ id: p.i, category: c, name: p.n, title: p.n, modelName: p.m, modelId: p.d, manufacturer: p.k, mpn: p.f, pic: p.g, price: p.o[0][1],
  specs: Object.fromEntries(Object.entries(p.s).map(([k, [value, ok]]) => [k, ok ? { value, source: "maker", verifiedOn: "maker", by: "maker" } : { value, source: null, verifiedOn: null, by: null }])),
  offers: p.o.map(([s, price, url, at, warranty, stock]) => ({ shop: INDEX.shops[s], price, url, at, warranty, stock })) }))).catch((e) => { shelf.delete(c); throw e; })); return shelf.get(c); };
export const find = async (id) => (await load(BY.get(id).category)).find((p) => p.id === id);
export const val = (p, k) => p?.specs?.[k]?.value;
export const facts = (p, n = 3) => [...new Set(CATEGORIES[p.category].key)].filter((k) => val(p, k) !== undefined && !(k.endsWith("Options") && val(p, k.replace("Options", "")) !== undefined)).slice(0, n).map((k) => formatSpec(k, val(p, k)));
export const shopsText = (n) => (n === 1 ? L("חנות אחת", "1 shop") : L(`${n} חנויות`, `${n} shops`));
export const short = (s, n = 54) => (s.length > n ? `${s.slice(0, n - 1).trimEnd()}…` : s);

// The build.
export const B = { use: "gaming-1440p", budget: 8500, parts: {}, owned: new Set(), before: null, listeners: new Set() };
export const USES = () => ({ "gaming-1080p": L("משחקים ב־1080p", "Gaming at 1080p"), "gaming-1440p": L("משחקים ב־1440p", "Gaming at 1440p"), "gaming-4k": L("משחקים ב־4K", "Gaming at 4K"), study: L("לימודים ועבודה", "Study and work"), content: L("עריכה ותלת־ממד", "Editing and 3D") });
export const changed = () => B.listeners.forEach((f) => f());
export const ladder = (use = B.use) => INDEX.builds[use];
const fill = async (ids) => Object.fromEntries(await Promise.all(Object.entries(ids).map(async ([s, id]) => [s, await find(id)])));
export async function plan(budget = B.budget, use = B.use) { B.budget = budget; B.use = use; const row = ladder(use).findLast((r) => r.total <= budget); B.short = !row; const mine = (B.job = Symbol()); const parts = await fill((row ?? ladder(use)[0]).parts); if (B.job !== mine) return false; B.parts = parts; B.owned.clear(); changed(); return true; }
export const swap = (slot, p) => { const parts = { ...B.parts }; if (p) parts[slot] = p; else delete parts[slot]; B.parts = parts; B.last = slot; changed(); B.last = null; };
export const total = () => Object.entries(B.parts).reduce((sum, [s, p]) => sum + (B.owned.has(s) ? 0 : p.price), 0);
export const buy = () => Object.entries(B.parts).filter(([s]) => !B.owned.has(s)).map(([, p]) => p);
export function oneShop() { const list = buy(), all = new Map(); for (const p of list) for (const o of p.offers) { const r = all.get(o.shop) ?? { shop: o.shop, sum: 0, have: 0 }; r.sum += o.price; r.have += 1; all.set(o.shop, r); } const rows = [...all.values()].sort((a, b) => b.have - a.have || a.sum - b.sum); return { best: rows[0], of: list.length, shops: new Set(list.map((p) => p.offers[0].shop)).size }; }
const ABOUT = { cpu: ["cpu", "motherboard"], memory: ["memory", "motherboard"], board: ["motherboard", "case"], gpu: ["gpu", "case"], cooler: ["cooler"], psu: ["psu"], storage: ["storage"], display: ["cpu"] };
export const wrong = (slot, parts = B.parts) => checkBuild(parts).checks.find((c) => c.status === "incompatible" && ABOUT[c.id.split("-")[0]]?.includes(slot))?.message ?? null;
export function verdict(parts = B.parts) {
  const c = checkBuild(parts), of = (...n) => c.checks.filter((x) => n.includes(x.status)), bad = of("incompatible"), ok = of("compatible", "unverified"), open = of("missing");
  const [tone, head] = bad.length ? ["bad", L("יש רכיבים שלא מתאימים", "Some parts do not fit")] : !Object.keys(parts).length ? ["open", L("עוד לא נבחרו רכיבים", "No parts yet")] : c.unselected.length ? ["open", L("חסרים רכיבים", "Parts are missing")] : open.length ? ["open", L("אין התנגשות ידועה", "No known conflict")] : ["good", L("הכול מתאים לפי המפרט", "Everything fits, by the specifications")];
  return { bad, ok, open, tone, head, check: c };
}
export const conflict = (slot, p) => { const rest = { ...B.parts }; delete rest[slot]; const base = new Set(checkBuild(rest).checks.filter((c) => c.status === "incompatible").map((c) => c.id)); return checkBuild({ ...rest, [slot]: p }).checks.find((c) => c.status === "incompatible" && !base.has(c.id))?.message ?? null; };

// Comparing.
export const C = { ids: [], listeners: new Set() };
export const compare = (id) => { const at = C.ids.indexOf(id); if (at >= 0) C.ids.splice(at, 1); else { const c = BY.get(id).category; C.ids = C.ids.filter((x) => BY.get(x).category === c); if (C.ids.length > 3) C.ids.shift(); C.ids.push(id); } C.listeners.forEach((f) => f()); return at < 0; };

// Plain sentences. A few clear rules read the category, the budget and the numbers, and everything else is matched as words.
const WORDS = [["laptop", /לפטופ|(מחשב|מחשבים) ?ניי?ד(ים)?|ניידים|laptops?|notebooks?|macbook/], ["gpu", /כרטיסי? ?(מסך|גרפי)|gpus?|graphics? cards?|\brtx\b|\brx ?\d/], ["monitor", /מסכים|מסך|צגים|צג|monitors?|screens?|displays?/], ["headphones", /אוזניות?|headphones?|earbuds?|headsets?|airpods/], ["keyboards", /מקלדות|מקלדת|עכברים|עכבר|keyboards?|mouse|mice/], ["phone", /סמארטפונים|סמארטפון|טלפונים|טלפון|פלאפון|אייפון|iphones?|phones?|galaxy s\d/], ["tablet", /טאבלטים|טאבלט|אייפד|tablets?|ipads?/], ["desktop", /(מחשב|מחשבים) ?(נייח|נייחים|מוכן|מוכנים|שולחני|שולחניים)|מיני ?pc|prebuilt|desktops?|mini pc/], ["networking", /ראוטרים|ראוטר|נתב|רשת|routers?|mesh|wi-?fi/], ["motherboard", /לוחות אם|לוח אם|motherboards?/], ["cpu", /מעבדים|מעבד|processors?|cpus?|ryzen|core (i|ultra)/], ["memory", /זיכרון|זכרון|\bram\b|memory/], ["storage", /אחסון|כוננים|כונן|ssd|nvme|storage/], ["psu", /ספקי? ?כוח|\bספק\b|psu|power suppl(y|ies)/], ["case", /מארזים|מארז|\bcases?\b/], ["cooler", /קירור|coolers?|cooling/]];
const NOISE = /(^|\s)(אני|רוצה|מחפשת?|צריכה?|בשביל|עד|מתחת|ל־?|של|עם|טוב|טובה|זול|זולה|לי|בבקשה|שקל(ים)?|ש"ח|₪|תקציב|i|want|need|a|an|the|for|with|good|cheap|under|up to|below|budget|nis|ils|please)(?=\s|$)/g;
export function read(text) {
  let s = ` ${text.toLowerCase().replace(/[׳']/g, "'").replace(/(\d),(\d{3})/g, "$1$2")} `; const q = { words: [], need: [] }, take = (re, f) => { const m = s.match(re); if (m) { f(m); s = s.replace(m[0], " "); } };
  take(/(?:עד|מתחת ל-?|תקציב(?: של)?|under|up to|below|budget(?: of)?|max)\s*₪?\s*(\d+(?:\.\d+)?)\s*(אלף|k)?/, (m) => { q.max = Number(m[1]) * (m[2] ? 1000 : Number(m[1]) < 21 ? 1000 : 1); }); if (!q.max) take(/(\d{3,6})\s*(?:₪|שקל(?:ים)?|ש"ח|nis|ils)|(\d+(?:\.\d+)?)\s*(?:אלף|k)(?=\s)/, (m) => { q.max = m[1] ? Number(m[1]) : Number(m[2]) * 1000; }); if (!q.max && /\sאלפיים/.test(s)) { q.max = 2000; s = s.replace(/אלפיים/, " "); }
  take(/(\d{2,3})\s*(?:hz|הרץ)/, (m) => q.need.push(["refreshHz", Number(m[1]), "min"])); take(/(\d{2}(?:\.\d)?)\s*(?:"|''|אינץ'?|inch(?:es)?|in\b)/, (m) => q.need.push(["sizeIn", Number(m[1]), "near"]));
  for (const [c, re] of WORDS) { const m = s.match(re); if (m) { q.cat = c; if (!/rtx|rx|ryzen|core|iphone|ipad|macbook|galaxy|airpods|אייפ|ssd|nvme|mesh/.test(m[0])) s = s.replace(m[0], " "); if (c === "keyboards") q.need.push(["kind", /עכבר|mouse|mice/.test(m[0]) ? "mouse" : "keyboard", "is"]); if (/אייפון/.test(m[0])) { s = s.replace("אייפון", " iphone "); } break; } }
  if (/גיימינג|משחקים|gaming|games?/.test(s)) { q.use = "gaming"; s = s.replace(/ל?גיימינג|ל?משחקים|gaming|games?/, " "); } if (/לימודים|עבודה|סטודנט|study|work|student|office|משרד/.test(s)) { q.use = "study"; s = s.replace(/ל?לימודים|ל?עבודה|ל?סטודנט(ית)?|study|work|student|office|ל?משרד/, " "); } if (/עריכה|תלת|render|editing|3d/.test(s)) { q.use = "content"; s = s.replace(/ל?עריכ(ה|ת)( וידאו)?|render(ing)?|(video )?editing|3d/, " "); } if (/קל(?=\s)|קלה|light/.test(s)) { q.need.push(["weightKg", 1.5, "max"]); s = s.replace(/קלה?(?=\s)|light(weight)?/, " "); }
  for (const [v, re] of [["white", /לבנ(ות|ים|ה)|לבן|white/], ["black", /שחור(ות|ים|ה)?|black/], ["pink", /ורו(ד|דה|דות|דים)|pink/], ["blue", /כחול(ות|ים|ה)?|blue/]]) if (q.cat && re.test(s)) { q.need.push(["color", v, "is"]); s = s.replace(re, " "); break; } if (/אלחוטי(ת|ות|ים)?|wireless/.test(s) && ["keyboards", "headphones"].includes(q.cat)) { q.need.push(["connection", "wireless", "is"]); s = s.replace(/אלחוטי(ת|ות|ים)?|wireless/, " "); }
  if (/4k/.test(s)) q.res = "4k"; else if (/1440p?|qhd/.test(s)) q.res = "1440p"; else if (/1080p?|fhd/.test(s)) q.res = "1080p"; q.build = /(להרכיב|הרכב|תבנה|הרכיבו|בניית)|build/.test(s) || (!q.cat && /לבנות/.test(s)) || (/\sמחשב\s|\bpc\b|computer/.test(s) && !q.cat); if (!q.cat && !q.build && q.res) { q.cat = "monitor"; }
  s = s.replace(NOISE, " ").replace(NOISE, " "); q.words = s.split(/[\s]+/).map((w) => w.replace(/^ל(?=[a-z\d])/, "")).filter((w) => w.length > 1 && !/^(1440p?|1080p?|4k|ל?מחשב|pc|computer|לבנות|להרכיב|הרכבת|build)$/.test(w) || /^\d+$/.test(w)); if (q.build && !q.cat) q.cat = "desktop"; return q;
}
const fitsNeed = (p, [k, v, how]) => { const x = val(p, k); return x === undefined ? false : how === "min" ? x >= v : how === "max" ? x <= v : how === "near" ? Math.abs(x - v) < .8 : (Array.isArray(x) ? x.includes(v) : x === v) || (k === "kind" && x === "set"); };
export async function search(text, limit = 7) {
  const q = read(text); let rows = ROWS.filter((r) => (!q.cat || r.category === q.cat) && (!q.max || r.price <= q.max) && q.words.every((w) => r.text.includes(w)));
  if (!rows.length && q.cat && q.words.length) rows = ROWS.filter((r) => (!q.max || r.price <= q.max) && q.words.every((w) => r.text.includes(w)));
  if (q.cat && rows.length && (q.need.length || q.use || q.res)) { const full = new Map((await load(q.cat)).map((p) => [p.id, p])); rows = rows.filter((r) => { const p = full.get(r.id); if (!p) return false; if (!q.need.every((n) => fitsNeed(p, n))) return false; if (q.use === "gaming" && ["laptop", "desktop"].includes(q.cat) && !val(p, "gpuOptions")) return false; if (q.res && q.cat === "monitor") { const h = Number((val(p, "resolution") ?? "").split("x")[1]); return h === { "4k": 2160, "1440p": 1440, "1080p": 1080 }[q.res]; } return true; }); }
  rows.sort(q.max ? (a, b) => b.shops - a.shops || b.price - a.price : (a, b) => b.shops - a.shops || a.price - b.price); return { q, count: rows.length, rows: rows.slice(0, limit), all: rows };
}
