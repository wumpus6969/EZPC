// The owner's dashboard: retailers, scans, failures, offers and data coverage. Read only.
import { CATEGORIES } from "../js/categories.js";
import { formatDateTime, formatMoney, formatNumber, t } from "../js/i18n.js";
import { specValue, verifiedShare } from "../js/store-core.js";
import { readJson, readStore } from "../scripts/lib/catalog.mjs";

const esc = (text) => String(text ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const table = (caption, head, rows, limit = 100) => `<div class="scroll" tabindex="0" role="region" aria-label="${esc(caption)}"><table class="table"><caption>${esc(caption)}${rows.length > limit ? ` (${limit} מתוך ${rows.length})` : ""}</caption><thead><tr>${head.map((text) => `<th scope="col">${esc(text)}</th>`).join("")}</tr></thead><tbody>${rows.slice(0, limit).map((row) => `<tr>${row.map((cell, index) => (index ? `<td>${esc(cell)}</td>` : `<th scope="row"><bdi>${esc(cell)}</bdi></th>`)).join("")}</tr>`).join("") || `<tr><td colspan="${head.length}">אין רשומות</td></tr>`}</tbody></table></div>`;
// For the owners only, so these words are not in the files that visitors load.
const ACCESS = { approved: "מחוברת", open: "פעילה", blocked: "חוסמת גישה אוטומטית", forbidden: "נדרש אישור בכתב", "no-source": "אין מקור עדכני", "needs-key": "נדרש מפתח", challenge: "ממתינה לאישור סורק" };
const RESULT = { ok: "הצליחה", partial: "חלקית", failed: "נכשלה", refused: "החנות סירבה" };
const MODE = { live: "סריקה חיה", "saved-pages": "דפים שנשמרו" };

const HOUR = 3_600_000;
const plainKey = (text) => String(text ?? "").toLowerCase().replace(/[^a-z0-9]/g, "");

export async function adminData(now = Date.now()) {
  const [{ products, retailers, prices, rules }, status, quarantine, links, { retailers: access }] = await Promise.all([readStore({ now }), readJson("status", { retailers: {} }), readJson("quarantine", { products: [] }), readJson("link-status", { offers: {} }), readJson("retailer-access", { retailers: {} })]);
  const offers = products.flatMap((product) => product.offers.map((offer) => ({ product, offer })));
  const count = (state, id) => offers.filter(({ offer }) => offer.price.state === state && (!id || offer.retailerId === id)).length;
  const selling = products.filter((product) => product.offers.some((offer) => offer.price.state === "fresh"));
  const records = Object.values(prices.offers);
  const linkRows = records.map((record) => [record, links.offers[record.offerId]]);
  const names = new Map(products.map((product) => [product.id, product.name]));
  const shops = new Map(retailers.map((retailer) => [retailer.id, retailer.name]));
  const twins = [...Map.groupBy(products, (product) => `${product.category}|${plainKey(product.manufacturer)}|${plainKey(product.name)}`).values()].filter((list) => list.length > 1);
  return {
    retailers: retailers.map((retailer) => ({ retailer, access: access[retailer.id] ?? {}, scan: status.retailers[retailer.id] ?? null, fresh: count("fresh", retailer.id), stale: count("stale", retailer.id) })),
    totals: { products: products.length, selling: selling.length, active: retailers.filter((retailer) => retailer.enabled).length, retailers: retailers.length, fresh: count("fresh"), stale: count("stale"), missing: records.filter((record) => record.missingSince).length, shared: selling.filter((product) => new Set(product.offers.filter((offer) => offer.price.state === "fresh").map((offer) => offer.retailerId)).size > 1).length, quarantined: (quarantine.products ?? quarantine.records ?? []).length },
    links: { open: linkRows.filter(([, link]) => link?.ok).length, unchecked: linkRows.filter(([, link]) => !link).length, broken: linkRows.filter(([, link]) => link && !link.ok).map(([record, link]) => [names.get(record.productId), shops.get(record.retailerId), link.reason, formatDateTime(link.at)]) },
    twins: twins.map((list) => [list[0].name, list.length, list.map((product) => product.id).join(", ")]),
    categories: Object.keys(CATEGORIES).map((name) => {
      const items = products.filter((product) => product.category === name);
      const shares = items.map(verifiedShare);
      const keys = CATEGORIES[name].key;
      return { name, products: items.length, priced: items.filter((product) => product.offers.some((offer) => offer.price.state === "fresh")).length, lacking: items.filter((product) => keys.some((key) => specValue(product, key) === undefined)).length, verified: shares.reduce((sum, share) => sum + share.verified, 0), specs: shares.reduce((sum, share) => sum + share.total, 0) };
    }),
    oldest: offers.filter(({ offer }) => offer.price.state === "stale").sort((a, b) => Date.parse(a.offer.price.fetchedAt) - Date.parse(b.offer.price.fetchedAt)).slice(0, 20),
    freshnessHours: rules.freshnessHours,
  };
}

// What needs a person today. Empty when everything runs.
export function alerts({ retailers, totals, links, freshnessHours }, updates, now = Date.now()) {
  return [
    !totals.active && "אין חנות פעילה, ולכן המחירים לא מתעדכנים.",
    ...retailers.filter(({ retailer }) => retailer.enabled).flatMap(({ retailer, scan }) => [
      !scan && `${retailer.name}: עוד לא נסרקה.`,
      scan && ["failed", "refused"].includes(scan.result) && `${retailer.name}: הסריקה האחרונה ${RESULT[scan.result]}${scan.error ? ` (${scan.error})` : ""}.`,
      scan?.lastSuccess && now - Date.parse(scan.lastSuccess) > freshnessHours * HOUR && `${retailer.name}: אין סריקה מוצלחת ב־${freshnessHours} השעות האחרונות.`,
    ]),
    links.broken.length > 0 && `${links.broken.length} קישורים נשברו או מובילים למוצר אחר. ההצעות הוסרו מהאתר.`,
    updates?.last && !updates.last.published && "העדכון האחרון לא פורסם כי בדיקת הנתונים נכשלה.",
    updates === null && "עדכון אוטומטי בשרת הזה כבוי.",
  ].filter(Boolean);
}

const AI_CODE = { ok: "הצליחו", busy: "עומס", budget: "נעצרו בתקציב", "provider-busy": "הספק עמוס", provider: "תקלה אצל הספק", refused: "סירוב", incomplete: "תשובה לא שלמה", unverified: "תשובה שלא עברה אימות", "bad-request": "בקשה לא תקינה" };
const AI_KIND = { understand: "מילוי הטופס", advise: "שאלות" };

const aiPart = (usage) => `<h2>עוזר הבינה המלאכותית</h2>${usage ? `<p><strong>${usage.stopped ? "כבוי" : "פועל"}.</strong> היום: ${usage.today.calls} קריאות, ${usage.today.usd.toFixed(3)}$ מתוך ${usage.dailyUsd}$. החודש: ${usage.month.usd.toFixed(2)}$ מתוך ${usage.monthlyUsd}$.${usage.seconds ? ` זמן תשובה: ${usage.seconds.median} שניות בחציון, ${usage.seconds.slow} באחוזון 90.` : ""}</p>
<form method="post" action="/admin/?assistant=${usage.stopped ? "on" : "off"}"><button type="submit" class="button primary">${usage.stopped ? "הפעלת העוזר" : "כיבוי העוזר עכשיו"}</button></form>${table("איך הסתיימו פניות החודש", ["סוג", "תוצאה", "מספר"], (usage.outcomes ?? []).map((row) => [AI_KIND[row.kind] ?? row.kind, AI_CODE[row.code] ?? row.code, row.n]))}` : "<p>כבוי.</p>"}`;
const page = (body) => `<!doctype html><html lang="he" dir="rtl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="robots" content="noindex"><title>ניהול נתונים | EZPC</title><link rel="stylesheet" href="/assets/site.css"><script src="/js/theme.js"></script></head><body><main id="main" class="admin"><div class="page-head"><h1>ניהול נתונים</h1></div>
${body}</main></body></html>`;

// only: a server that runs the assistant alone knows nothing current about shops and scans, so it shows nothing about them.
export async function adminPage({ usage = null, updates = null, now, only = false } = {}) {
  if (only) return page(aiPart(usage));
  const data = await adminData(now);
  const { retailers, totals, categories, oldest, links, twins } = data;
  const warnings = alerts(data, updates, now);
  const issues = retailers.flatMap(({ retailer, scan }) => ["held", "rejected", "failed"].flatMap((kind) => (scan?.[kind] ?? []).map((item) => [retailer.name, { held: "מוחזקת לבדיקה", rejected: "נדחתה", failed: "לא נקראה" }[kind], item.name ?? item.itemId, item.reason])));
  const figure = (value, label) => `<div><dt>${esc(label)}</dt><dd>${esc(typeof value === "number" ? formatNumber(value) : value)}</dd></div>`;
  const rate = (scan) => (scan?.read ? `${Math.round((scan.published / scan.read) * 100)}%` : "");
  return page(`${warnings.length ? `<div class="notice" role="alert"><strong>דורש טיפול</strong><ul>${warnings.map((text) => `<li>${esc(text)}</li>`).join("")}</ul></div>` : "<p>אין התראות.</p>"}
<dl class="figures">${figure(totals.products, "מוצרים בקטלוג")}${figure(totals.selling, "מוצרים עם הצעה עדכנית")}${figure(totals.fresh, "הצעות עדכניות")}${figure(totals.stale, "הצעות שפג תוקפן")}${figure(totals.missing, "הצעות שירדו מהחנות")}${figure(totals.shared, "מוצרים בשתי חנויות ויותר")}${figure(`${totals.active} מתוך ${totals.retailers}`, "חנויות פעילות")}${figure(links.open, "קישורים שנבדקו ותקינים")}${figure(links.unchecked, "קישורים שעוד לא נבדקו")}</dl>
<p>${updates ? `עדכון אחרון: ${updates.last ? formatDateTime(updates.last.endedAt) : "עוד לא רץ מאז ההפעלה"}. ${updates.running ? "רץ עכשיו." : `הבא: מלא ב־${esc(formatDateTime(Math.max(updates.next.full, Date.now())))}, פופולריים ב־${esc(formatDateTime(Math.max(updates.next.popular, Date.now())))}.`}` : ""}</p>
${table("חנויות", ["חנות", "פעילה", "גישה", "ניסיון אחרון", "הצלחה אחרונה", "תוצאה", "פורסמו", "שיעור הצלחה", "נכשלו", "מוחזקות", "עדכניות", "פג תוקף", "מה חסר"], retailers.map(({ retailer, access, scan, fresh, stale }) => [retailer.name, retailer.enabled ? "כן" : "לא", ACCESS[access.status], scan ? formatDateTime(scan.lastAttempt) : "לא נסרקה", scan?.lastSuccess ? formatDateTime(scan.lastSuccess) : "", scan ? `${RESULT[scan.result]}, ${MODE[scan.mode]}${scan.error ? `: ${scan.error}` : ""}` : "", scan?.published ?? "", rate(scan), scan?.failed.length ?? "", scan ? scan.held.length + scan.rejected.length : "", fresh, stale, access.needs]))}
${table("קישורים שבורים או לא תואמים", ["מוצר", "חנות", "בעיה", "נבדק"], links.broken)}
${table("רשומות לבדיקה ידנית", ["חנות", "מצב", "מוצר", "סיבה"], issues)}
${table("כיסוי לפי קטגוריה", ["קטגוריה", "מוצרים", "עם מחיר עדכני", "חסר נתון מרכזי", "נתוני מפרט מאומתים מול יצרן"], categories.map((row) => [t(`cat.${row.name}`), row.products, row.priced, row.lacking, `${row.verified} מתוך ${row.specs}`]))}
${table("שמות שחוזרים על עצמם (אולי כפילות)", ["שם", "מוצרים", "מזהים"], twins)}
${table("המחירים הישנים ביותר", ["מוצר", "חנות", "מחיר", "נבדק"], oldest.map(({ product, offer }) => [product.name, offer.retailer.name, formatMoney(offer.price.price, offer.price.currency), formatDateTime(offer.price.fetchedAt)]))}
${aiPart(usage)}
<p class="muted">${esc(totals.quarantined)} רשומות בהסגר.</p>`);
}
