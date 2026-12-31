// Reads a request in plain Hebrew or English with fixed rules. This is not artificial intelligence and
// the page says so. The result is only a filled-in form: products are chosen by recommend.js.
// The optional server (server/) returns the same shape from a language model.
import { normalize } from "./search.js";

export const USES = ["office", "study", "gaming", "content", "workstation"];
export const RESOLUTIONS = ["1080p", "1440p", "4k"];
export const TYPES = ["pc", "upgrade", "laptop", "phone", "tablet", "monitor"];

export const emptyRequest = () => ({ type: null, budget: null, use: null, resolution: null, os: null, priority: null, current: { cpu: null, gpu: null }, upgrade: null });

const has = (text, ...patterns) => patterns.some((pattern) => pattern.test(text));

function readBudget(text) {
  const clean = text.replace(/(\d),(?=\d{3}\b)/g, "$1");
  const thousands = clean.match(/(\d+(?:\.\d+)?)\s*(?:אלפ|אלף|thousand|k\b)/i);
  if (thousands) return Math.round(Number(thousands[1]) * 1000);
  const words = { אלפיים: 2000, "שלושת אלפים": 3000, "ארבעת אלפים": 4000, "חמשת אלפים": 5000, "ששת אלפים": 6000, "שבעת אלפים": 7000, "שמונת אלפים": 8000, "עשרת אלפים": 10000 };
  for (const [word, value] of Object.entries(words)) if (clean.includes(word)) return value;
  const marked = clean.match(/(\d{3,6})\s*(?:₪|ש["״׳']?ח|שקל|שקלים|shekels?|nis|ils)/i) ?? clean.match(/(?:תקציב|עד|₪|budget|under|up to|below)\D{0,14}(\d{3,6})/i);
  return marked ? Number(marked[1]) : null;
}

export function understand(input) {
  const text = String(input ?? "").slice(0, 500);
  const plain = normalize(text);
  const request = emptyRequest();
  request.budget = readBudget(text);

  if (has(plain, /טאבלט|אייפד|\bipad|tablet/)) Object.assign(request, { type: "tablet", os: has(plain, /אייפד|\bipad/) ? "iPadOS" : null });
  else if (has(plain, /איפונ|אייפונ|אפונ|iphone/)) Object.assign(request, { type: "phone", os: "iOS" });
  else if (has(plain, /אנדרואיד|android|פיקסל|pixel|גלקסי/)) Object.assign(request, { type: "phone", os: "Android" });
  else if (has(plain, /טלפונ|סמארטפונ|phone/)) request.type = "phone";
  else if (has(plain, /לפטופ|נייד|laptop|notebook|macbook|מקבוק/)) request.type = "laptop";
  else if (has(plain, /שדרג|שדרוג|להחליפ|החלפת|upgrade|replace my/)) request.type = "upgrade";
  else if (has(plain, /\bמסכ\b|(?:^| )מסכ(?: |$)|\bmonitor|\bdisplay\b/) && !has(plain, /כרטיס|מחשב|graphics/)) request.type = "monitor";
  else if (has(plain, /מחשב|הרכב|מפרט|גיימינג|gaming|\bpc\b|computer|desktop/)) request.type = "pc";

  if (has(plain, /גיימינג|משחק|gaming|gamer|\bgames?\b/)) request.use = "gaming";
  else if (has(plain, /עריכ|וידאו|יוצרי תוכנ|פוטושופ|premiere|סטרימ|editing|video|photoshop|streaming|content/)) request.use = "content";
  else if (has(plain, /רינדור|תלת|הנדס|תחנת עבודה|\bcad\b|סולידוורקס|render|3d model|solidworks|workstation|engineering/)) request.use = "workstation";
  else if (has(plain, /לימוד|סטודנט|אוניברסיטה|תואר|student|studies|school|university/)) request.use = "study";
  else if (has(plain, /עבודה|משרד|אופיס|office|גלישה|\bwork\b|browsing/)) request.use = "office";

  if (has(plain, /4k|2160/)) request.resolution = "4k";
  else if (has(plain, /1440|2k|qhd/)) request.resolution = "1440p";
  else if (has(plain, /1080|full ?hd|fhd|פול ?אייצ ?די/)) request.resolution = "1080p";

  if (["phone", "laptop", "tablet"].includes(request.type)) {
    if (has(plain, /מצלמ|צילומ|camera|photo/)) request.priority = "camera";
    else if (has(plain, /סוללה|battery/)) request.priority = "battery";
    else if (has(plain, /קטנ|קומפקט|קל\b|קלה|small|compact|\blight/)) request.priority = "small";
    else if (has(plain, /גדול|large|\bbig\b/)) request.priority = "large";
  }

  const gpu = plain.match(/\b(rtx|gtx|rx) ?(\d{3,4}) ?(ti|xt|super)?\b/);
  if (gpu) request.current.gpu = `${gpu[1].toUpperCase()} ${gpu[2]}${gpu[3] ? ` ${gpu[3] === "super" ? "SUPER" : gpu[3] === "ti" ? "Ti" : "XT"}` : ""}`;
  const cpu = plain.match(/\b(?:ryzen|רייזנ) ?\d? ?(\d{4}x?3?d?g?f?)\b|\b(i[3579]) ?(\d{4,5}[a-z]{0,2})\b/);
  if (cpu) request.current.cpu = cpu[1] ? `Ryzen ${cpu[1].toUpperCase()}` : `Core ${cpu[2]}-${cpu[3].toUpperCase()}`;
  if (request.type === "upgrade") {
    const after = plain.slice(Math.max(0, plain.search(/שדרג|שדרוג|להחליפ|החלפת|upgrade|replace/)));
    request.upgrade = has(after, /מעבד|cpu|processor/) ? "cpu" : has(after, /כרטיס|gpu|מסכ|graphics/) ? "gpu" : null;
  }
  return request;
}

// What still has to be asked, most important first.
export function missingInfo(request) {
  if (!request.type) return ["type"];
  if (request.type === "pc") return [!request.use && "use", request.use === "gaming" && !request.resolution && "resolution", !request.budget && "budget"].filter(Boolean);
  if (request.type === "upgrade") return [!request.upgrade && "upgrade", "platform"].filter(Boolean);
  if (request.type === "laptop") return [!request.use && "use", !request.budget && "budget"].filter(Boolean);
  if (request.type === "monitor") return [!request.use && "use", !request.budget && "budget"].filter(Boolean);
  return [!request.budget && "budget", !request.priority && "priority"].filter(Boolean);
}

// Accepts only known values, whether they came from the address, the rules above or a server.
export function cleanRequest(raw) {
  const request = emptyRequest();
  if (!raw || typeof raw !== "object") return request;
  const pick = (value, allowed) => (allowed.includes(value) ? value : null);
  request.type = pick(raw.type, TYPES);
  request.use = pick(raw.use, USES);
  request.resolution = pick(raw.resolution, RESOLUTIONS);
  request.os = pick(raw.os, ["iOS", "Android", "Windows 11", "macOS", "iPadOS"]);
  request.priority = pick(raw.priority, ["camera", "battery", "small", "large"]);
  request.upgrade = pick(raw.upgrade, ["cpu", "gpu"]);
  const budget = Number(raw.budget);
  request.budget = Number.isFinite(budget) && budget >= 100 && budget < 1_000_000 ? Math.round(budget) : null;
  for (const key of ["cpu", "gpu"]) {
    const value = raw.current?.[key];
    request.current[key] = typeof value === "string" && /^[A-Za-z0-9 -]{3,40}$/.test(value) ? value : null;
  }
  return request;
}
