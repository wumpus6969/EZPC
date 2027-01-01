// The page that explains where every fact and price comes from.
import { formatDate, LANG, t } from "../js/i18n.js";

const TEXT = {
  he: (date) => ({
    intro: `<h2>מפרט</h2><p>מאיפה מגיע כל נתון בעמוד המוצר:</p><ul><li><strong>יצרן:</strong> קראנו את הנתון באתר היצרן בתאריך שמצוין.</li><li><strong>בלי סימון:</strong> הנתון נלקח מעמוד המוצר בחנות ולא הושווה ליצרן.</li><li><strong>מאגר OpenDB:</strong> הנתון מגיע ממאגר פתוח של נתוני חומרה ולא הושווה ליצרן.</li><li><strong>לא אומת:</strong> אין לנו מקור מתועד.</li></ul><p>רק נתוני יצרן נחשבים מאומתים בבדיקת ההתאמה.</p>
<h2>מחיר</h2><p>מחיר מופיע רק אם קראנו אותו בעמוד של חנות, עם שם החנות ושעת הבדיקה. מחיר מתאים להשוואה, למיון ולתקציב במשך 24 שעות. אחרי זה המוצר יורד מהרשימות עד לבדיקה הבאה, ובעמוד שלו המחיר מסומן "נצפה" עם תאריך.</p><p>"הנמוך מבין החנויות שנבדקו" מופיע רק כשיש מחיר עדכני משתי חנויות לפחות לאותו מוצר בדיוק. כשעלות המשלוח ידועה בכל החנויות אנחנו משווים את הסכום הכולל, ואחרת את מחיר המוצר לפני משלוח, וזה כתוב ליד המחירים. זה לא אומר שהוא הנמוך בכל השוק.</p>
<h2>משלוח ועלויות נוספות</h2><p>עלות משלוח מופיעה לפי מה שהחנות מפרסמת. אם לא מצאנו אותה, כתוב "לא ידוע" ולא אפס.</p>
<h2>איך מחברים בין חנויות</h2><p>הצעות מחנויות שונות מחוברות לאותו מוצר לפי ברקוד, לפי יצרן ומק״ט, או לפי דגם מדויק עם אותו נפח ואותה תצורה. אם יש ספק, או אם המחיר רחוק מאוד מזה של חנויות אחרות ואין מק״ט שמוכיח התאמה, ההצעה לא מוצגת. מוצר מחודש או משומש לא מושווה למוצר חדש, ומעבד בלי קופסה לא מושווה למעבד בקופסה.</p>
<h2 id="order">סדר ההצגה</h2><p>ברירת המחדל מציגה קודם מוצרים שנמכרים ביותר חנויות, ואחריהם מוצרים עם יותר נתונים. אף חנות לא משלמת על מיקום, ואין קישורי שותפים.</p>
<h2>התאמה בין רכיבים</h2><p>הבדיקה פועלת לפי כללים קבועים: תושבת, BIOS, זיכרון, מידות, חשמל, קירור וחיבורים. אם חסר נתון, התוצאה היא "חסר נתון" ולא "מתאים".</p>
<h2>הצעת הרכבה</h2><p>ההצעה מורכבת ממוצרים שיש להם מחיר עדכני. EZPC קובע סדר של מעבדים וכרטיסי מסך מהבסיסי לחזק, והמנוע בוחר את הרמה הגבוהה ביותר שנכנסת לתקציב בלי התנגשות. זה לא מבחן ביצועים.</p>
<h2>איורים</h2><p>האיורים באתר סכמטיים. EZPC צייר אותם לפי סוג המוצר, הצבע והמידות, ולכן הם לא נראים בדיוק כמו המוצר. תמונות של חנויות ויצרנים יופיעו רק אם נקבל רשות.</p>`,
    stores: `<h2>${t("method.retailers")}</h2><p>אנחנו קוראים את robots.txt ואת התקנון של כל חנות, ולא עוקפים חסימות. המצב נבדק ב־${date}.</p>`,
    credit: `<h2>מאגר OpenDB</h2><p>חלק מהמידות והחיבורים מגיעים מ<a href="https://github.com/buildcores/buildcores-open-db/tree/2ec94628fa91bcd175742da900b89d56ddcb810d" rel="noopener noreferrer external">BuildCores OpenDB</a>, בגרסה שפורסמה ברישיון <a href="https://opendatacommons.org/licenses/by/1-0/" rel="noopener noreferrer external">ODC-By 1.0</a>.</p>`,
  }),
  en: (date) => ({
    intro: `<h2>Specifications</h2><p>Where each fact on a product page comes from:</p><ul><li><strong>Maker:</strong> we read the fact on the maker's site on the date shown.</li><li><strong>No mark:</strong> the fact comes from the store's product page and was not compared with the maker.</li><li><strong>OpenDB database:</strong> the fact comes from an open hardware database and was not compared with the maker.</li><li><strong>Not verified:</strong> we have no recorded source.</li></ul><p>Only maker facts count as verified in the compatibility check.</p>
<h2>Prices</h2><p>A price appears only if we read it on a store's page, with the store's name and the time we checked. It is used for comparison, sorting and budgets for 24 hours. After that the product leaves the lists until the next check, and its own page shows the price as "seen" with a date.</p><p>"Lowest of the stores checked" appears only when at least two stores have a current price for exactly the same product. When every store's delivery cost is known we compare the totals; otherwise we compare the product's price before delivery, and the page says so. It does not mean the lowest price on the market.</p>
<h2>Shipping and other costs</h2><p>Shipping is shown as the store publishes it. If we did not find it, the page says "Unknown" and never zero.</p>
<h2>How offers are matched</h2><p>Offers from different stores are joined to one product by barcode, by maker and part number, or by the exact model with the same storage and configuration. When in doubt, or when the price is far from other stores' and no part number proves the match, the offer is not shown. Refurbished and used goods are not compared with new ones, and a bare processor is not compared with a boxed one.</p>
<h2 id="order">Order of results</h2><p>By default, products sold by more stores come first, then products with more known facts. No store pays for its position, and there are no affiliate links.</p>
<h2>Compatibility</h2><p>The check follows fixed rules: socket, BIOS, memory, dimensions, power, cooling and connections. If a fact is missing, the result is "No data" and never "Fits".</p>
<h2>Suggested builds</h2><p>A suggestion is made of products with a current price. EZPC keeps an order of processors and graphics cards from basic to strong, and the engine picks the highest level that fits the budget without a conflict. This is not a benchmark.</p>
<h2>Drawings</h2><p>The drawings on this site are schematic. EZPC draws them from the product type, color and dimensions, so they do not look exactly like the product. Photos from stores and makers will appear only with permission.</p>`,
    stores: `<h2>${t("method.retailers")}</h2><p>We read each store's robots.txt and terms, and we do not get around blocks. Status checked on ${date}.</p>`,
    credit: `<h2>OpenDB</h2><p>Some dimensions and connectors come from <a href="https://github.com/buildcores/buildcores-open-db/tree/2ec94628fa91bcd175742da900b89d56ddcb810d" rel="noopener noreferrer external">BuildCores OpenDB</a>, in the version published under <a href="https://opendatacommons.org/licenses/by/1-0/" rel="noopener noreferrer external">ODC-By 1.0</a>.</p>`,
  }),
};

export function methodology(retailers, esc) {
  const { intro, stores, credit } = TEXT[LANG](formatDate(retailers[0].access.checkedOn));
  const needs = (retailer) => (LANG === "en" ? retailer.access.needsEn : retailer.access.needs);
  const rows = retailers.map((retailer) => `<tr><th scope="row"><bdi>${esc(LANG === "en" ? retailer.nameEn ?? retailer.name : retailer.name)}</bdi></th><td>${t(`access.${retailer.access.status}`)}</td><td>${esc(needs(retailer))}</td></tr>`).join("");
  return `${intro}${stores}<div class="scroll" tabindex="0" role="region" aria-label="${t("method.retailers")}"><table class="table"><thead><tr><th scope="col">${t("method.retailer")}</th><th scope="col">${t("method.state")}</th><th scope="col">${t("method.needs")}</th></tr></thead><tbody>${rows}</tbody></table></div>${credit}`;
}
