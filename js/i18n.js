// Every string the interface shows comes from a language file through t().
// To add a language: copy strings.he.js, translate it and select it here.
import he from "./strings.he.js";

const strings = he;
export const LANG = "he";
export const DIR = "rtl";
const LOCALE = "he-IL";

export function t(key, params = {}) {
  const text = strings[key];
  if (text === undefined) throw new Error(`Missing string: ${key}`);
  return text.replace(/\{(\w+)\}/g, (_, name) => String(params[name] ?? ""));
}
export const has = (key) => key in strings;

// "count" picks the singular string when it exists.
export const plural = (key, count, params = {}) => t(count === 1 && has(`${key}.one`) ? `${key}.one` : key, { count, ...params });

export const formatDate = (value) => new Intl.DateTimeFormat(LOCALE, { dateStyle: "medium", timeZone: "Asia/Jerusalem" }).format(new Date(value));
export const formatDateTime = (value) => new Intl.DateTimeFormat(LOCALE, { dateStyle: "short", timeStyle: "short", timeZone: "Asia/Jerusalem" }).format(new Date(value));
export const formatNumber = (value) => new Intl.NumberFormat(LOCALE).format(value);
const SYMBOL = { ILS: "₪", USD: "$", EUR: "€", GBP: "£" };
export const formatMoney = (value, currency) => `${new Intl.NumberFormat(LOCALE, { maximumFractionDigits: currency === "ILS" ? 0 : 2 }).format(value)} ${SYMBOL[currency] ?? currency}`;
