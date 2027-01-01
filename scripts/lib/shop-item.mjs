// Turns one product of any shop (a raw name, a price and what the shop says about it) into a record.
// Shared by the adapters that read a documented product feed or structured data. An item is used only when its
// kind and maker are clear; bundles, changed computers, spare parts and used items are left out.
import { importerOf, canonicalName, complete, plain, titleSpecs, brandName } from "./product-text.mjs";

// The first line that fits decides. The name of the product comes first in Israeli shops: "כרטיס מסך …".
const KIND = [
  [null, /^(?:כבל|מתאם|מפצל|תיק|תרמיל|מטען|זרוע|מעמד|זכוכית|צד |פאנל|סוללה|סוללת|כיסוי|מגן|נרתיק|עט|טלוויזי|רמקול|מדפסת|שעון|מצלמ|כיסא|משטח|פד|תחנת|קופסא|מארז (?:ל?כונן|ל?דיסק|חיצוני)|קונסול|אחריות|הרחבת|תומך|מאריך|מברג|ערכת ניקוי|משחה)|חיצוני|external|טלוויזיה|\bUPS\b|אל[- ]?פסק|מטען|riser|זרוע|מתקן תליי/i],
  ["laptop", /^(?:מחשב )?נייד(?:ים)?(?= |\|)|^מחשב (?:גיימינג )?נייד|^מקבוק|\bmacbook\b/i],
  ["desktop", /^מחשב (?!נייד)|all[- ]in[- ]one|\bmini pc\b|^מיני מחשב/i],
  ["gpu", /^כרטיסי? (?:מסך|גרפי)/],
  ["motherboard", /^לוח(?: אם| ל?אינטל| ל?AMD| גיימינג)/i],
  ["cpu", /^מעבד(?! גרפי)/],
  ["memory", /^(?:זי?כרון|ערכת זי?כרון|ערכת זיכרונות|זכרונות)(?! (?:נייד|פלאש|כיס))/],
  ["storage", /^(?:דיסק|כונן|כונן SSD|SSD|הארד)\b|^(?:דיסק|כונן|הארד)/i],
  ["psu", /^ספק(?: כו?ח| כוח)?/],
  ["case", /^מארז/],
  ["cooler", /^(?:מערכת )?קירור|^מצנן|^צלעות/],
  ["monitor", /^מסך(?!ים? מגע לרכב)/],
  ["tablet", /^טאבלט|^אייפד|\bipad\b/i],
  ["phone", /^(?:טלפון|סמארטפון|מכשיר סלולרי|אייפון|סמסונג גלקסי|שיאומי)|\biphone \d|^apple iphone|^samsung galaxy [sazm]/i],
  ["headphones", /^אוז?ניות/],
  ["keyboards", /^(?:מקלדת|עכבר|סט (?:אלחוטי|מקלדת|חוטי|עכבר)|ערכת מקלדת)/],
  ["networking", /^(?:נתב|ראוטר|מתג|סוויץ|סוויצ'|נקודת גישה|מגדיל|מערכת mesh|מודם|רשת mesh)/i],
];
const NOT = {
  memory: /sodimm|so-dimm|\bSO\b|לנייד|למחשב נייד|\bDDR[23]\b|\bECC\b.*REG|sd card|micro ?sd|flash|disk on key/i,
  cooler: /למארז|case fan|משחה|תושבת|ל?מאוורר(?! ?מעבד)|M\.2/i,
  phone: /כיסוי|מגן|מטען|שעון|קווי|אלחוטי ביתי/i,
  tablet: /כיסוי|מגן|מקלדת|עט|לילדים/i,
  laptop: /תיק|מטען|סוללה|מעמד|תחנת/i,
  headphones: /מעמד|כריות|מתאם/i,
  case: /^מארז.*(?:מאוורר(?!ים)|זכוכית)|rackmount|לדיסק|לכונן|M\.2|NVME/i,
  desktop: /תיק|מעמד/i,
  networking: /כבל|אנטנה|מתאם|כרטיס/i,
  keyboards: /משטח|מדבק|כיסוי/i,
  gpu: /מעמד|תומך/i,
};
// A computer that the shop changed or sells with extras is not the maker's configuration.
const CHANGED = /office|אופיס|כולל (?:windows|מערכת|אוזני|תיק|עכבר|מקלדת|מטען|שדרוג)|משודרג|שדרוג|מתנה|באנדל|bundle|\+ ?(?:תיק|עכבר|אוזניות|מקלדת|מטען|משחק|שעון|[A-Z][a-z]+ Buds)/i;
export const USED = /משופצ|מחודש|מוחדש|refurb|renewed|משומש|יד 2|יד שני|open ?box|מציאון|עודפי|מתצוגה|תצוגה בלבד/i;

// Every shop's name passes this, also where the shop's own department decides the category. In Hebrew the kind of the
// product is a word of the name: "כיסוי לאוזניות" is a cover, and "אוזניות" is inside it only with a prefix. So a Hebrew
// name must hold the word of its category by itself, and must not begin as an accessory, a part, a licence or a bundle.
const NOUN = {
  cpu: "מעבד", gpu: "כרטיס(?:י)? (?:מסך|גרפי)|כרטיס", motherboard: "לוח(?:ות)?(?: אם)?", memory: "זי?כרונ?ו?ת?ן?|קיט", storage: "כונן|דיסק|הארד", psu: "ספק|מזין", case: "מארז|מגדל|קייס|תיבת", cooler: "קירור|מאוורר|מאורר|קולרי?ם?|מקרר|מצנן|צלעות",
  phone: "טלפון|סמארטפון|אייפון|מכשיר|גלקסי", tablet: "טאבלט|אייפד", laptop: "מחשב|נייד|מקבוק", desktop: "מחשב|תחנת עבודה|מיני", monitor: "מסך|צג|פאנל מגע אינטראקטיבי", keyboards: "מקלדת|עכבר|ערכת גיימינג|סט", headphones: "אוזני(?:ות|ית|ה)|אוזנית|אזניות", networking: "נתב|ראוטר|מודם|מתג|סוויץ|רכזת|נקודת גישה|מגדיל|מרחיב|מערכת|ערכת|רשת",
};
// The same word in English, for names that are Hebrew only in their colour: "HP Mouse wireless 200 שחור".
const NOUN_EN = { memory: "DDR[45]", storage: "SSD|HDD", keyboards: "mouse|keyboard|combo", headphones: "headsets?|headphones?|earbuds|buds|shokz", networking: "router|switch|access point|mesh|extender", desktop: "Mac mini|iMac|mini PC|desktop", laptop: "laptop|macbook|notebook", monitor: "monitor|display", cooler: "cooler", psu: "PSU|power supply", case: "case|tower", gpu: "RTX|GTX|RX|Radeon|GeForce", cpu: "Ryzen|Core", motherboard: "motherboard|WIFI|ATX", phone: "iPhone|Galaxy|Pixel|Redmi", tablet: "iPad|tab" };
const ACCESSORY = /^(?:כיסוי|קייס ל|מגן|מגיני|נרתיק|תיק|תרמיל|רצוע|כבל|מתאם|ממיר|מפצל|מטען|סולל|מעמד|סטנד|זרוע|תושבת|מתלה|משענת|מנח|כרית|כריות|ספוגי|רפידות|מסנן|פילטר|מסגרת|פאנל(?! מגע אינטראקטיבי)|מזרק|רישיון|רישוי|אחריות|הרחבת אחריות|דיבורית|חבילת|חלק|חלפים|ערכת (?:ניקוי|תיקון|התקנה|הרכבה)|משחה|משטח|פד |מקלט|דונגל|שלט|קונסול|מנהל|בקר|מודול מחשב|מארז ?[-–+])/;
const ENGLISH = /\b(?:(?:silicone|protective|leather|carrying|charging|screen|privacy|replacement|spare)\s+(?:case|cover|sleeve|skin|protector|film|glass|cushions?|pads?|parts?|batter(?:y|ies)|keycaps?|strap|cable)|(?:case|cover|sleeve|skin|protector|strap|holder|mount|stand|bracket|adapter|charger|cable|dock)\s+(?:for|fits|compatible)|(?:ear|cushion)\s?pads|palm rest|wrist rest|screen protector|licen[cs]e key|extended warranty|poe injector)\b/i;
// Parts of servers and of display walls do not fit a home computer, whatever their size or socket says.
const SERVER = { memory: /\bL?RDIMM\b|registered|ThinkSystem|ProLiant|PowerEdge/i, storage: /\bU\.[23]\b|Ultrastar DC SN|\bSAS\b/i, psu: /\b[12]U\b/i, case: /\b[1-4]U\b|rackmount/i, cooler: /\b[12]U\b/i, desktop: /\bOPS\b/, monitor: /\bKVM\s+(?:console|switch box)|\bVK\d{3}\b/i, keyboards: /numeric keypad|^לוח מקשים נומרי/i, gpu: /עכבר|מקלדת/ };
export function otherThing(category, name) {
  const text = plain(name);
  // A maker's name in front, in Latin letters, does not hide the word: "Target כיסוי סיליקון".
  const start = text.replace(/^[^א-ת]*/, "");
  if (ACCESSORY.test(text) || (ACCESSORY.test(start) && !/^(?:מסגרת|פאנל|מעמד|תיק|מטען|סולל|כבל|מקלט|שלט|בקר|מתאם|תושבת|ערכת)/.test(start)) || ENGLISH.test(text)) return "an accessory or a part";
  if (SERVER[category]?.test(text)) return "not for a home computer";
  if (NOUN[category] && /[א-ת]{3}/.test(text) && !new RegExp(`(?<![א-ת])(?:${NOUN[category]})`).test(text.replace(/(?<![א-ת])(?:בצבע|צבע)\s+\S+/g, " ")) && !new RegExp(`\\b(?:${NOUN_EN[category]})\\b`, "i").test(text)) return "another kind of product";
  return null;
}

const ALIAS = [["Gigabyte", /\baorus\b/i], ["ASUS", /\b(?:rog|tuf gaming|zenbook|vivobook|expertbook)\b/i], ["Apple", /\biphone\b|\bipad\b|\bmacbook\b|\bimac\b|\bairpods\b|אייפון|אייפד/i], ["Samsung", /\bgalaxy\b|גלקסי|סמסונג/i], ["Xiaomi", /\bredmi\b|\bpoco\b|שיאומי/i], ["Lenovo", /\b(?:thinkpad|thinkbook|ideapad|legion|thinkcentre)\b/i], ["Dell", /\b(?:alienware|latitude|inspiron)\b/i], ["Western Digital", /\bWD\b/], ["HP", /\b(?:probook|elitebook|omnibook)\b/i], ["Seagate", /\bbarracuda\b|\bironwolf\b/i]];
const CHIP_MAKERS = new Set(["NVIDIA", "AMD", "Intel"]);
const escape = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const same = (a, b) => a.toLowerCase().replace(/[^a-z0-9]/g, "") === b.toLowerCase().replace(/[^a-z0-9]/g, "");

export function kindOf(name) {
  const text = plain(name);
  const category = KIND.find(([, pattern]) => pattern.test(text))?.[0] ?? null;
  return category && !NOT[category]?.test(text) ? category : null;
}

// `brands` are the makers the catalogue already has in this category; an unknown maker is not guessed.
export function makerOf(name, stated, brands) {
  const own = stated && brands.find((brand) => same(brand, brandName(stated)));
  if (own && !CHIP_MAKERS.has(own)) return own;
  const text = plain(name);
  const found = brands.map((brand) => [brand, text.search(new RegExp(`(?<![A-Za-z0-9])${escape(brand).replace(/[ -]/g, "[ -]?")}(?![A-Za-z0-9])`, "i"))]).filter(([, at]) => at >= 0).sort((a, b) => CHIP_MAKERS.has(a[0]) - CHIP_MAKERS.has(b[0]) || a[1] - b[1]);
  if (found[0] && !CHIP_MAKERS.has(found[0][0])) return found[0][0];
  const alias = ALIAS.find(([brand, pattern]) => pattern.test(text) && brands.includes(brand))?.[0];
  return alias ?? own ?? found[0]?.[0] ?? null;
}

export const isGtin = (text) => /^\d{12,14}$/.test(text) && [...text.padStart(14, "0")].reduce((sum, digit, index) => sum + Number(digit) * (index % 2 ? 1 : 3), 0) % 10 === 0;
const barcode = (text) => (isGtin(text) ? text.padStart(13, "0").slice(-13) : null);
// Words of the name that look like a maker's part number. They count only when the catalogue already has that exact number.
export const codesIn = (name) => [...new Set(plain(name).split(/[\s,()|]+/).map((word) => word.replace(/^[^\w]+|[^\w]+$/g, "")).filter((word) => word.length >= 6 && /\d/.test(word) && /[A-Z]/i.test(word) && /^[\w./#+-]+$/.test(word) && !/^\d+(?:hz|gb|tb|mm|ms|mhz|w|mah)$|^DDR|^Wi-?Fi|^\d+x\d+/i.test(word)))];

const CAPACITY = /(\d+(?:\.\d+)?) ?([GT])B/gi;
const sizes = (text) => new Set([...plain(text).matchAll(CAPACITY)].map(([, number, unit]) => Number(number) * (/t/i.test(unit) ? 1000 : 1)));

// item: { itemId, url, name, brand, mpn, gtin, price, available, condition, warranty, importer, shipping, method }
export function shopRecord(item, { brands, fetchedAt, adds = [] }) {
  const raw = plain(item.name);
  // A feed can know the category from the exact part number. Otherwise the name decides.
  const category = item.category ?? kindOf(raw);
  if (!category || CHANGED.test(raw) || otherThing(category, raw)) return null;
  if (USED.test(raw) || (item.condition && item.condition !== "new")) return null;
  const brand = makerOf(raw, item.brand, brands[category] ?? []);
  if (!brand) return null;
  const device = category === "phone" || category === "tablet";
  const specs = titleSpecs(category, raw);
  // The address of the page and the name disagree on the capacity: the shop reused a page, so it is not trusted.
  if (device) {
    const [inName, inUrl] = [sizes(raw), sizes(decodeURI(item.url).replace(/-/g, " "))];
    const big = (set) => [...set].filter((size) => size >= 64);
    if (big(inUrl).length && big(inName).length && !big(inUrl).some((size) => inName.has(size))) return null;
    if (!specs.storageGb) return null;
  }
  const stated = plain(item.mpn ?? "").replace(/^\d+(?:-\d+){2,}$/, (code) => code.replace(/-/g, ""));
  const gtin = barcode(stated) ?? barcode(String(item.gtin ?? "")) ?? codesOfDigits(raw);
  const mpn = stated && !/^\d{9,}$/.test(stated) && !/[א-ת]/.test(stated) ? stated : null;
  const importer = item.importer ?? importerOf(raw) ?? (device && /מקביל/.test(raw) && !/יבואן ה?רי?שמי/.test(raw) ? "parallel" : null);
  // Importers' names and the kind of SIM are not part of a phone's name.
  const clean = (device ? raw.replace(/\b(?:get ?cell|c-?data|hemilton|dual sim|sim)\b/gi, " ").replace(/\s*,\s*$/, "") : raw).replace(/[|–-]?\s*(?:יבואן|אחריות).*$/, "").replace(/\s\|\s/g, " ");
  return {
    itemId: item.itemId, url: item.url, category, brand, name: canonicalName(category, clean, brand, CODE_IS_NAME.has(category) ? null : mpn), fullName: clean.replace(/[א-ת][א-ת"\u05f4'׳־-]*/g, " "), label: device ? specs.color ?? null : category === "cpu" ? pack(raw, mpn) : null,
    gtin: device ? null : gtin, mpn: device ? null : mpn, codes: device ? [] : codesIn(raw), specs: complete(category, specs, clean), matchOnly: !adds.includes(category) || !(mpn || gtin || device),
    price: item.price, currency: "ILS", vatIncluded: true, availability: item.available === true ? "in-stock" : item.available === false ? "out-of-stock" : "unknown", condition: item.condition ?? "unknown",
    warranty: item.warranty ?? null, importer, shipping: item.shipping ?? null, fetchedAt, method: item.method,
  };
}
// In these kinds the model name and the part number are the same words, so it stays in the name.
const CODE_IS_NAME = new Set(["motherboard", "monitor", "networking", "keyboards", "headphones"]);
// Intel sells boxed processors under BX… and bare ones under CM… and AT…; AMD adds BOX or WOF to the boxed ones.
const pack = (name, mpn) => (/\btray\b|טריי/i.test(name) || /^(?:CM8|AT8)/.test(mpn ?? "") ? "Tray" : /\bbox\b/i.test(name) || /^BX|BOX$|WOF$/.test(mpn ?? "") ? "Box" : null);
const codesOfDigits = (name) => name.split(/\s+/).map(barcode).find(Boolean) ?? null;
