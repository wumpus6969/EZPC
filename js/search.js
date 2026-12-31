// Search that accepts Hebrew or English, joined or separated model numbers, any
// word order, part numbers and small typing mistakes. Pure functions.
const FINALS = { ך: "כ", ם: "מ", ן: "נ", ף: "פ", ץ: "צ" };

// Hebrew words and spellings, mapped to what appears in product names and categories.
const HEBREW = {
  אייפון: "iphone", אפון: "iphone", איפון: "iphone", אייפד: "ipad", איפד: "ipad", מקבוק: "macbook", מק: "mac", מאק: "mac", איימק: "imac",
  אפל: "apple", גוגל: "google", פיקסל: "pixel", אסוס: "asus", גיגהבייט: "gigabyte", גיגבייט: "gigabyte", קורסייר: "corsair", קינגסטון: "kingston",
  סמסונג: "samsung", דל: "dell", אנבידיה: "geforce", נבידיה: "geforce", ראדאון: "radeon", רדאון: "radeon", אינטל: "intel", רייזן: "ryzen", ריזן: "ryzen", קור: "core",
  פרו: "pro", מקס: "max", אייר: "air", אולטרה: "ultra", מיני: "mini", פלוס: "plus", נאו: "neo", דואו: "duo", פולד: "fold",
  מעבד: "cpu", מעבדים: "cpu", מסכים: "monitor", מסכ: "monitor", צג: "monitor", זיכרונ: "memory", זכרונ: "memory", ראמ: "memory", לוח: "motherboard", אמ: "", כרטיס: "gpu", גרפי: "gpu", ספק: "psu", כוח: "",
  מארז: "case", מארזים: "case", קירור: "cooler", מאוורר: "fan", אחסונ: "storage", כוננ: "storage", כונני: "storage", טלפונ: "phone", טלפונימ: "phone", סמארטפונ: "phone", ניידימ: "laptop", נייד: "laptop", לפטופ: "laptop", לפטופימ: "laptop", טאבלט: "tablet", טאבלטימ: "tablet", מחשב: "", מקלדת: "keyboard", מקלדות: "keyboard", עכבר: "mouse", עכברימ: "mouse", אוזניות: "headphones", אוזניה: "headphones", נתב: "router", ראוטר: "router", נתבימ: "router", מתג: "switch", מאווררימ: "fan", שיאומי: "xiaomi", לנובו: "lenovo", לוגיטק: "logitech", אייסר: "acer", סוני: "sony", נוקיה: "nokia", וואנפלוס: "oneplus",
  שחור: "שחור", לבנ: "לבנ",
};
const ALIASES = { nvidia: "geforce", ram: "memory", ssd: "storage", processor: "cpu", graphics: "gpu", vga: "gpu", mobo: "motherboard", mainboard: "motherboard", phones: "phone", smartphone: "phone", notebook: "laptop", screen: "monitor", display: "monitor", chassis: "case", cooling: "cooler", aio: "liquid" };

export function normalize(text) {
  return String(text ?? "").toLowerCase().normalize("NFKC").replace(/[\u0591-\u05c7"'׳״`]/g, "").replace(/[ךםןףץ]/g, (letter) => FINALS[letter]).replace(/[^\p{L}\p{N}.]+/gu, " ").replace(/(?<!\d)\.|\.(?!\d)/g, " ").trim();
}

// "9800 x3d", "9800-X3D" and "9800x3d" all become the single token "9800x3d".
function join(text) {
  return text
    .replace(/\b(rtx|rx|gtx) ?(\d{4}) ?(ti|xt|super)?\b/g, (_, series, number, suffix) => `${series} ${number}${suffix ?? ""}`)
    .replace(/\b(\d{3,5}) (x3d|k|kf|ks|f|x|xt|g|ti)\b/g, "$1$2")
    .replace(/\b(\d+) (gb|tb|hz|w|mm)\b/g, "$1$2")
    .replace(/\bi ?([3579]) ?(\d{4,5}[a-z]*)\b/g, "i$1 $2")
    .replace(/\bddr ?([45])\b/g, "ddr$1");
}

const vocabulary = new Map([...Object.entries(HEBREW), ...Object.entries(ALIASES)].map(([word, value]) => [normalize(word), value]));

// Two-word terms where a single word would mean something else.
const PHRASES = [[/כרטיס(י)? מסכ(ימ)?|כרטיס גרפי/g, "gpu"], [/לוח(ות)? אמ/g, "motherboard"], [/ספק(י)? כוח/g, "psu"], [/מחשב(ימ)? נייד(ימ)?/g, "laptop"], [/טלפונ(ימ)? נייד(ימ)?/g, "phone"],
  [/\bpower suppl(y|ies)( units?)?\b/g, "psu"], [/\b(graphics?|video) cards?\b/g, "gpu"], [/\b(cpu|processor) coolers?\b/g, "cooler"], [/\b(pc|computer) cases?\b/g, "case"], [/\bmother ?boards?\b/g, "motherboard"], [/\bmonitors\b/g, "monitor"], [/\blaptops\b/g, "laptop"]];
// A size or a rating with its unit written out. Names say 750W and 27", and the inch sign leaves the text.
const UNITS = [[/(\d) ?(?:watts?|ו?ואט)(?![\p{L}\p{N}])/gu, "$1w"], [/(\d) ?(?:hertz|הרצ)(?![\p{L}\p{N}])/gu, "$1hz"], [/(\d) ?(?:inch(?:es)?|אינצ(?:ימ)?)(?![\p{L}\p{N}])/gu, "$1"]];

export function tokenize(query) {
  const text = [...PHRASES, ...UNITS].reduce((value, [pattern, word]) => value.replace(pattern, word), normalize(query));
  return join(join(text)).split(" ").filter(Boolean).flatMap((word) => {
    // One Hebrew prefix letter (ה, ל, ב, ו, מ) is common in free text.
    const value = vocabulary.get(word) ?? (/^[הלבומ]/.test(word) ? vocabulary.get(word.slice(1)) : undefined);
    if (value === "") return [];
    return value ? [value] : [word];
  });
}

// Edit distance, stopped once it exceeds the limit.
export function within(a, b, limit) {
  if (Math.abs(a.length - b.length) > limit) return false;
  let before = [];
  let row = Array.from({ length: b.length + 1 }, (_, index) => index);
  for (let i = 1; i <= a.length; i += 1) {
    const next = [i];
    for (let j = 1; j <= b.length; j += 1) {
      next[j] = Math.min(row[j] + 1, next[j - 1] + 1, row[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) next[j] = Math.min(next[j], before[j - 2] + 1);
    }
    if (Math.min(...next) > limit) return false;
    before = row;
    row = next;
  }
  return row[b.length] <= limit;
}

// A typing mistake is forgiven in words only. A different digit is a different product.
function wordScore(word, tokens, compact, spelled) {
  let best = 0;
  for (const token of tokens) {
    if (token === word) return 10;
    if (token.startsWith(word) && (word.length > 1 || /\d/.test(word))) best = Math.max(best, 7 - Math.min(3, token.length - word.length) * 0.5);
    else if ((word.length >= 4 || (word.length === 3 && /[a-z]/.test(word) && /\d/.test(word))) && token.includes(word)) best = Math.max(best, 4);
    else if (!spelled && word.length >= 4 && !/\d/.test(word) && within(word, token, word.length >= 8 ? 2 : 1)) best = Math.max(best, 3);
  }
  if (!best && word.length >= 5 && compact.includes(word)) best = 3;
  return best;
}

export function prepare(text) {
  const joined = join(join(normalize(text)));
  return { tokens: [...new Set(joined.split(" ").flatMap((token) => (/^\d+x\d/.test(token) ? [token, ...token.split("x")] : [token])))], compact: normalize(text).replace(/ /g, "") };
}

// "RTX 5070" asks for that card, not for the 5070 Ti, which has its own name.
const VARIANT = /^(?:ti|super|xt|xtx|gre|pro|max|plus|ultra|mini|fe|\d{3,4}(?:ti|xt|super))$/;

// entries: [{ text, category, ... }]. Every word of the query must match.
export function search(entries, query, limit = Infinity) {
  const words = tokenize(query);
  if (!words.length) return [];
  const results = [];
  for (const entry of entries) entry.prepared ??= prepare(`${entry.text} ${entry.category}`);
  // A word that stands in the catalogue as it was typed is not a mistake: "iphone" does not mean every "phone".
  const spelled = new Set(words.filter((word) => entries.some((entry) => entry.prepared.tokens.includes(word))));
  for (const entry of entries) {
    let score = 0;
    for (const word of words) {
      const points = wordScore(word, entry.prepared.tokens, entry.prepared.compact, spelled.has(word));
      if (!points) { score = 0; break; }
      score += points;
    }
    const others = entry.prepared.tokens.filter((token) => VARIANT.test(token) && !words.includes(token)).length;
    // Among equal results, a product that more shops sell is the more useful one.
    if (score) results.push({ entry, score: score - others - entry.prepared.tokens.length * 0.05 + (entry.shops ? 0.5 : 0) + Math.min(entry.shops ?? 0, 5) * 0.1 });
  }
  return results.sort((a, b) => b.score - a.score || a.entry.text.localeCompare(b.entry.text, "en")).slice(0, limit).map(({ entry }) => entry);
}

// index item: [id, category, name, manufacturer, part numbers, how many shops offer it]
export const indexEntries = ({ items }) => items.map(([id, category, name, manufacturer, codes, sold]) => ({ id, category, name, sold: Boolean(sold), shops: Number(sold) || 0, text: `${manufacturer} ${name} ${codes ?? ""}` }));
