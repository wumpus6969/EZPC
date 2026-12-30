// The owner's dashboard: retailers, scans, failures, offers and data coverage. Read only.
import { CATEGORIES } from "../js/categories.js";
import { formatDateTime, formatMoney, formatNumber, t } from "../js/i18n.js";
import { verifiedShare } from "../js/store-core.js";
import { readJson, readStore } from "../scripts/lib/catalog.mjs";

const esc = (text) => String(text ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const table = (caption, head, rows) => `<div class="scroll" tabindex="0" role="region" aria-label="${esc(caption)}"><table class="table"><caption>${esc(caption)}</caption><thead><tr>${head.map((text) => `<th scope="col">${esc(text)}</th>`).join("")}</tr></thead><tbody>${rows.map((row) => `<tr>${row.map((cell, index) => (index ? `<td>${esc(cell)}</td>` : `<th scope="row"><bdi>${esc(cell)}</bdi></th>`)).join("")}</tr>`).join("") || `<tr><td colspan="${head.length}">אין רשומות</td></tr>`}</tbody></table></div>`;
const RESULT = { ok: "הצליחה", partial: "חלקית", failed: "נכשלה", refused: "החנות סירבה" };
const MODE = { live: "סריקה חיה", "saved-pages": "דפים שנשמרו" };

export async function adminData(now = Date.now()) {
  const [{ products, retailers }, status, quarantine] = await Promise.all([readStore({ now }), readJson("status", { retailers: {} }), readJson("quarantine", { products: [] })]);
  const offers = products.flatMap((product) => product.offers.map((offer) => ({ product, offer })));
  const count = (state, id) => offers.filter(({ offer }) => offer.price.state === state && (!id || offer.retailerId === id)).length;
  return {
    retailers: retailers.map((retailer) => ({ retailer, scan: status.retailers[retailer.id] ?? null, fresh: count("fresh", retailer.id), stale: count("stale", retailer.id) })),
    totals: { products: products.length, active: retailers.filter((retailer) => retailer.enabled).length, retailers: retailers.length, fresh: count("fresh"), stale: count("stale"), quarantined: (quarantine.products ?? quarantine.records ?? []).length },
    categories: Object.keys(CATEGORIES).map((name) => {
      const items = products.filter((product) => product.category === name);
      const shares = items.map(verifiedShare);
      return { name, products: items.length, priced: items.filter((product) => product.offers.some((offer) => offer.price.state === "fresh")).length, verified: shares.reduce((sum, share) => sum + share.verified, 0), specs: shares.reduce((sum, share) => sum + share.total, 0) };
    }),
    oldest: offers.filter(({ offer }) => offer.price.state === "stale").sort((a, b) => Date.parse(a.offer.price.fetchedAt) - Date.parse(b.offer.price.fetchedAt)).slice(0, 20),
  };
}

export async function adminPage({ usage = null, now } = {}) {
  const { retailers, totals, categories, oldest } = await adminData(now);
  const issues = retailers.flatMap(({ retailer, scan }) => ["held", "rejected", "failed"].flatMap((kind) => (scan?.[kind] ?? []).map((item) => [retailer.name, { held: "מוחזקת לבדיקה", rejected: "נדחתה", failed: "לא נקראה" }[kind], item.name ?? item.itemId, item.reason])));
  return `<!doctype html><html lang="he" dir="rtl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="robots" content="noindex"><title>ניהול נתונים | EZPC</title><link rel="stylesheet" href="/assets/site.css"><script src="/js/theme.js"></script></head><body><main id="main"><div class="page-head"><h1>ניהול נתונים</h1><p>${esc(totals.active)} מתוך ${esc(totals.retailers)} חנויות פעילות. ${esc(formatNumber(totals.fresh))} הצעות עם מחיר עדכני, ${esc(formatNumber(totals.stale))} שפג תוקפן.</p></div>
${totals.active ? "" : '<p class="notice">אין חנות פעילה, ולכן המחירים לא מתעדכנים. מה חסר לכל חנות מופיע בטבלה.</p>'}
${table("חנויות", ["חנות", "פעילה", "גישה", "סריקה אחרונה", "תוצאה", "פורסמו", "נכשלו", "מוחזקות", "עדכניות", "פג תוקף", "מה חסר"], retailers.map(({ retailer, scan, fresh, stale }) => [retailer.name, retailer.enabled ? "כן" : "לא", t(`access.${retailer.access.status}`), scan ? formatDateTime(scan.lastAttempt) : "לא נסרקה", scan ? `${RESULT[scan.result]}, ${MODE[scan.mode]}${scan.error ? `: ${scan.error}` : ""}` : "", scan?.published ?? "", scan?.failed.length ?? "", scan ? scan.held.length + scan.rejected.length : "", fresh, stale, retailer.access.needs]))}
${table("רשומות שדורשות בדיקה", ["חנות", "מצב", "מוצר", "סיבה"], issues)}
${table("כיסוי לפי קטגוריה", ["קטגוריה", "מוצרים", "עם מחיר עדכני", "נתוני מפרט מאומתים מול יצרן"], categories.map((row) => [t(`cat.${row.name}`), row.products, row.priced, `${row.verified} מתוך ${row.specs}`]))}
${table("המחירים הישנים ביותר", ["מוצר", "חנות", "מחיר", "נבדק"], oldest.map(({ product, offer }) => [product.name, offer.retailer.name, formatMoney(offer.price.price, offer.price.currency), formatDateTime(offer.price.fetchedAt)]))}
<h2>עזרה בבינה מלאכותית</h2><p>${usage ? `היום: ${usage.today.calls} פניות, ${usage.today.usd.toFixed(3)}$ מתוך ${usage.dailyUsd}$. החודש: ${usage.month.usd.toFixed(2)}$ מתוך ${usage.monthlyUsd}$.` : "כבויה."}</p>
<p class="muted">${esc(formatNumber(totals.products))} מוצרים בקטלוג, ${esc(totals.quarantined)} רשומות בהסגר.</p></main></body></html>`;
}
