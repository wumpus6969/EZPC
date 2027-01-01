// Every string the interface shows comes from a language file through t().
// The page's own language decides which file is loaded. The page generator switches with setLang().
// To add a language: copy strings.en.js, translate it, add it to LANGS and to content/.
export const LANGS = { he: { dir: "rtl", locale: "he-IL", base: "", name: "עברית" }, en: { dir: "ltr", locale: "en-IL", base: "/en", name: "English" } };

let strings;
export let LANG;
export let DIR;
let LOCALE;
let BASE;
export async function setLang(lang) {
  LANG = Object.hasOwn(LANGS, lang) ? lang : "he";
  ({ dir: DIR, locale: LOCALE, base: BASE } = LANGS[LANG]);
  strings = (await import(`./strings.${LANG}.js`)).default;
}
await setLang(globalThis.document?.documentElement.lang);

// The address of a page in the current language. Data, scripts and images are shared and stay as they are.
export const path = (address) => `${BASE}${address}`;

export function t(key, params = {}) {
  const text = strings[key];
  if (text === undefined) throw new Error(`Missing string: ${key}`);
  return text.replace(/\{(\w+)\}/g, (_, name) => String(params[name] ?? ""));
}
export const has = (key) => Object.hasOwn(strings, key);

// "count" picks the singular string when it exists.
export const plural = (key, count, params = {}) => t(count === 1 && has(`${key}.one`) ? `${key}.one` : key, { count: formatNumber(count), ...params });

const ZONE = { timeZone: "Asia/Jerusalem" };
export const formatDate = (value) => new Intl.DateTimeFormat(LOCALE, { dateStyle: "medium", ...ZONE }).format(new Date(value));
export const formatDateTime = (value) => new Intl.DateTimeFormat(LOCALE, { dateStyle: "short", timeStyle: "short", ...ZONE }).format(new Date(value));
const day = (value) => new Intl.DateTimeFormat("en-CA", ZONE).format(new Date(value));
// "today, 14:05" reads faster than a full date, and the full date stays when it is not today.
export const formatWhen = (value, now = Date.now()) => (day(value) === day(now) ? t("time.today", { time: new Intl.DateTimeFormat(LOCALE, { timeStyle: "short", ...ZONE }).format(new Date(value)) }) : formatDateTime(value));
export const formatNumber = (value) => new Intl.NumberFormat(LOCALE).format(value);
const SYMBOL = { ILS: "₪", USD: "$", EUR: "€", GBP: "£" };
export function formatMoney(value, currency) {
  const amount = new Intl.NumberFormat(LOCALE, { maximumFractionDigits: currency === "ILS" ? 0 : 2 }).format(value);
  const symbol = SYMBOL[currency] ?? currency;
  return LANG === "he" ? `${amount} ${symbol}` : `${symbol}${amount}`;
}
