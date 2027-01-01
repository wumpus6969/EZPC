// Turns shop names and specification rows (Hebrew and English) into canonical English facts.
// Only what the shop wrote is used. A value that cannot be read with certainty is left out.
const COLOR_WORDS = [
  ["black", /שחור(?:ה|ות|ים)?|\bblack\b|midnight(?! blue)|גרפיט|\bgraphite\b|פחם|obsidian|\bonyx\b/i], ["white", /לבנ(?:ה|ות|ים)|לבן|\bwhite\b|starlight|\bsnow\b|\bice\b/i],
  ["silver", /כסופ(?:ה|ות|ים)|כסוף|כסף|\bsilver\b|platinum silver/i], ["gray", /אפור(?:ה|ות|ים)?|טיטאן|\bgr[ae]y\b|stingray|titanium|seashell/i], ["blue", /כחול(?:ה|ות|ים)?|תכלת|טורקיז|\bblue\b|glacier/i],
  ["green", /ירוק(?:ה|ות|ים)?|\bgreen\b/i], ["pink", /ורוד(?:ה|ות|ים)?|\bpink\b|\brose\b/i], ["red", /אדומ(?:ה|ות|ים)|אדום|בורדו|\bred\b|burgundy|crimson/i], ["purple", /סגול(?:ה|ות|ים)?|\bpurple\b|lavender|violet/i],
  ["gold", /זהב|\bgold\b/i], ["orange", /כתומ(?:ה|ות|ים)|כתום|\borange\b/i], ["yellow", /צהוב(?:ה|ות|ים)?|\byellow\b/i], ["brown", /חום|אגוז|\bbrown\b|walnut/i], ["beige", /בז'?|שמנת|\bbeige\b|\bcream\b/i],
];
export const COLORS = COLOR_WORDS.map(([name]) => name);
export const plain = (text) => String(text ?? "").replace(/[\u2010\u2011]/g, "-").replace(/[“”″]|''|’’/g, '"').replace(/[\u200e\u200f\u202a-\u202e\u2066-\u2069\ufeff]/g, "").replace(/\u00a0/g, " ").replace(/\s+/g, " ").trim();

// The first colour that is named. "Black/Red" is black: the body colour comes first.
export function colorOf(...texts) {
  const text = plain(texts.filter(Boolean).join(" ")).replace(/\bgold[- ]?touch\b/gi, " "); // a brand, not a colour
  const found = COLOR_WORDS.map(([name, pattern]) => [name, text.search(pattern)]).filter(([, at]) => at >= 0).sort((a, b) => a[1] - b[1]);
  return found[0]?.[0];
}

const BRANDS = { asus: "ASUS", "lian-li": "Lian Li", netac: "Netac", "g.skill": "G.Skill", "be quiet!": "be quiet!", iiyama: "iiyama", vivo: "vivo", "minis forum": "Minisforum", cudy: "Cudy", "1st player": "1stPlayer", silverstone: "SilverStone", deepcool: "DeepCool", geil: "GeIL", anker: "Anker", shokz: "Shokz", sandisk: "SanDisk", mercusys: "Mercusys", easyphone: "EasyPhone", ippon: "Ippon", hynix: "SK hynix", maxsun: "MAXSUN", gamdias: "GAMDIAS", "cooler master": "Cooler Master", "v-color": "V-Color", supermicro: "Supermicro", arktek: "Arktek" };
export const brandName = (text) => BRANDS[plain(text).toLowerCase()] ?? plain(text);
const escape = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const compact = (text) => text.toLowerCase().replace(/[^a-z0-9]/g, "");
const SHADE = "luna|cloud|space|eclipse|sand|cosmic|glacier|storm|arctic|lowkey|abyss|deep|sky|midnight|platinum|titanium|natural|awesome|jet|ice|mist|misty|phantom|iron|steel|light|dark|pure|matte|raven|mineral|cosmos|lunar|icy|pearl|frost";
const COLOR_EN = new RegExp(`[,/ -]*(?:\\b(?:in|color|colour)\\b )?(?:\\b(?:${SHADE})\\b )*\\b(?:black|white|silver|gr[ae]y|blue|green|pink|rose|red|burgundy|purple|lavender|gold|orange|yellow|brown|beige)\\b(?=$|[ ,/)])`, "gi");
// Words that describe any product of the kind and identify none.
const GENERIC = /^(?:mini|micro|itx|atx|ddr\d|nvme|m2|ssd|hdd|sata|pcie|gen\d|usb|wireless|wired|gaming|mouse|keyboard|monitor|case|cooler|cpu|aio|fan|edition|new|rgb|argb|hd|full|qhd|uhd|ips|hz|cooling|sfx|full|lga\d*|[\d.]+(?:gb|tb|w|mm|hz|rpm|mhz|x\d+)?|iii?|edition)$/i;
const distinctive = (name, brand) => name.split(/[\s,()"]+/).some((word) => compact(word).length > 1 && !GENERIC.test(compact(word)) && !compact(brand).includes(compact(word)));

// "מארז מחשב HAVN HS 360 HVN-CA-HS360-02 שחור" → "HAVN HS 360". The maker comes first; the part number is
// removed unless nothing else identifies the product. Colour is kept as a fact, not in the name.
export function productName(raw, brand, mpn, { keepColor = false, keepCode = false } = {}) {
  let name = plain(raw).replace(/[®™©]/g, "").replace(/\bObyssey\b/i, "Odyssey").replace(/(\d+(?:\.\d+)?)\s*(?:אינץ['׳']?|אינטש|אינצ['׳]|″|”|“|'')/g, '$1"').replace(/×/g, "x").replace(/\d\.\d ?מ["״]?מ/g, " ").replace(/''|""/g, " ");
  name = name.replace(/[א-ת][א-ת"״'׳־-]*/g, " ").replace(/[–—|]/g, " ");
  const codes = [mpn, mpn?.replace(/-PP$|-AA$|#\w+$/, "")].filter((code) => code && code.length > 3);
  const without = codes.reduce((text, code) => text.replace(new RegExp(`(^|[\\s(,])${escape(code)}(?=$|[\\s),])`, "ig"), "$1"), name);
  if (distinctive(without, brand) && !keepCode) name = without;
  // The same part number written with other separators, at the end of the name.
  const parts = name.trim().split(" ");
  while (!keepCode && parts.length > 2 && mpn && compact(parts.at(-1)).length > 5 && compact(mpn).startsWith(compact(parts.at(-1)))) parts.pop();
  name = parts.join(" ");
  if (!keepColor) { const next = name.replace(COLOR_EN, " "); if (compact(next).replace(compact(brand), "").length >= 3) name = next; }
  if ((name.match(/"/g) ?? []).length % 2 && !/\d"/.test(name)) name = name.replace(/"/g, " ");
  name = name.replace(/\(\s*\)|\[\s*\]/g, " ").replace(/\s+([,.)])/g, "$1").replace(/([(])\s+/g, "$1").replace(/(?:^|\s)[-,/.:+]+(?=\s|$)/g, " ").replace(/,(?=\s*,|\s*$)/g, "").replace(/\s+/g, " ").replace(/^[\s,./-]+|[\s,/(-]+$/g, "").trim();
  if ((name.match(/\(/g) ?? []).length !== (name.match(/\)/g) ?? []).length) name = name.replace(/[()]/g, " ").replace(/\s+/g, " ").trim();
  // "Prime Z890-P WIFI PRIME-Z890-P-WIFI": the same model written twice.
  const last = name.split(" ").at(-1);
  if (compact(last).length > 7 && compact(name.slice(0, -last.length)).endsWith(compact(last))) name = name.slice(0, -last.length).trim();
  const aliases = [brand, brand.replace(/ /g, ""), brand.replace(/ /g, "-"), ...({ GAMDIAS: ["GEMDIAS"], "1stPlayer": ["1st player"] }[brand] ?? [])];
  for (const alias of aliases) name = name.replace(new RegExp(`(^|\\s)${escape(alias)}(?=\\s|$)`, "ig"), " ");
  name = name.replace(/^\s*"\s*/, "");
  for (const alias of aliases) name = name.replace(new RegExp(`(^|\\s)${escape(alias)}(?=\\s|$)`, "ig"), " ");
  name = `${brand} ${name.trim()}`.replace(/\s+/g, " ").trim();
  if (!distinctive(name, brand) && mpn && !name.includes(mpn)) name = `${name} ${mpn}`;
  return name.slice(0, 120).trim();
}

const drop = (specs) => Object.fromEntries(Object.entries(specs).filter(([, value]) => value !== undefined && value !== null && value !== "" && !Number.isNaN(value) && !(Array.isArray(value) && !value.length)));
const num = (text, pattern) => { const found = plain(text).match(pattern); return found ? Number(found[1]) : undefined; };
const between = (value, low, high) => (value >= low && value <= high ? value : undefined);
const gigabytes = (text) => { const found = plain(text).match(/(\d+(?:\.\d+)?)\s*(TB|GB|T\b|G\b)/i); if (!found) return undefined; const value = Number(found[1]) * (/^T/i.test(found[2]) ? 1000 : 1); return value % 1024 === 0 ? (value / 1024) * 1000 : value; };
// A drive's size, not its speed: "Vi7000G 1TB" is 1 TB.
const DRIVES = new Set([120, 128, 240, 250, 256, 480, 500, 512, 960, 1000, 1920, 2000, 3000, 3840, 4000, 5000, 6000, 7680, 8000, 10000, 12000, 14000, 16000, 18000, 20000, 22000, 24000, 26000, 28000, 30000]);
const driveSize = (text) => [...plain(text).matchAll(/(?<![A-Za-z\d.])\d+(?:\.\d+)?\s*(?:TB|GB|T\b|G\b)/gi)].map(([size]) => gigabytes(size)).find((size) => DRIVES.has(size));
const RESOLUTIONS = [["3840x2160", /3840 ?x ?2160|\b4K\b|\bUHD\b/i], ["5120x1440", /5120 ?x ?1440|\bDQHD\b/i], ["3440x1440", /3440 ?x ?1440|\bUWQHD\b|\bWQHD 34/i], ["2560x1600", /2560 ?x ?1600|\bWQXGA\b/i], ["2880x1800", /2880 ?x ?1800/i], ["2560x1440", /2560 ?x ?1440|\bW?QHD\b|\b2K\b/i], ["1920x1200", /1920 ?x ?1200|\bWUXGA\b/i], ["1920x1080", /1920 ?x ?1080|\bFull ?HD\b|\bFHD\b/i]];
const resolutionOf = (text) => { const exact = plain(text).replace(/×/g, "x").match(/\b(\d{4}) ?x ?(\d{3,4})\b/i); return exact ? `${exact[1]}x${exact[2]}` : RESOLUTIONS.find(([, pattern]) => pattern.test(plain(text)))?.[0]; };
// "QHD" on a wide screen is short for 3440x1440, 5120x1440 or another size, so there only written numbers count.
const monitorResolution = (text, sizeIn) => { const value = resolutionOf(text); return ["2560x1440", "1920x1080"].includes(value) && !/\d{4} ?[x×] ?\d{3,4}/i.test(plain(text)) && (/ultra-?wide|21:9|32:9/i.test(plain(text)) || [29, 34, 35, 38, 39, 40, 45, 49].includes(Math.round(sizeIn))) ? undefined : value; };
const chipOf = (text) => {
  const found = plain(text).replace(/[®™]/g, "").match(/\b(RTX|GTX|RX|GT|Arc)\s?-?([AB]?\d{3,4})\s?(Ti|XTX|XT|GRE|Ada)?\b(?:\s?(SUPER))?/i);
  return found ? `${/arc/i.test(found[1]) ? "Arc" : found[1].toUpperCase()} ${found[2]}${found[3] ? ` ${{ ti: "Ti", xt: "XT", xtx: "XTX", gre: "GRE", ada: "Ada" }[found[3].toLowerCase()]}` : ""}${found[4] ? " SUPER" : ""}` : undefined;
};
const socketOf = (text) => { const value = plain(text); const amd = value.match(/\b(AM[45]|sTR[X5]?\d?|sWRX8)\b/i); if (amd) return amd[1].toUpperCase(); const intel = value.match(/(?:LGA|FCLGA|^|\b|\/ ?)(1851|1700|1200|1151|1155|1150)\b/); return intel ? `LGA${intel[1]}` : undefined; };
const boardSize = (text) => { const value = plain(text); return /mini[- ]?itx|\bITX\b/i.test(value) ? "Mini-ITX" : /micro[- ]?atx|\bm-?atx\b|uATX/i.test(value) ? "Micro-ATX" : /e-?atx|extended/i.test(value) ? "E-ATX" : /\batx\b/i.test(value) ? "ATX" : undefined; };
const boardSizes = (text) => { const value = plain(text); return [["Mini-ITX", /mini[- ]?itx|\bITX\b/i], ["Micro-ATX", /micro[- ]?atx|\bm-?atx\b/i], ["ATX", /(?<![\w-]|micro |mini |e-)ATX(?! back)/i], ["E-ATX", /\bE-?ATX\b/i]].filter(([, pattern]) => pattern.test(value)).map(([name]) => name); };
const windows = (text) => { const value = plain(text); return /windows 11/i.test(value) ? "Windows 11" : /free ?dos|ללא מערכת|\bno os\b|\bdos\b/i.test(value) ? "FreeDOS" : /mac ?os/i.test(value) ? "macOS" : /ubuntu|linux/i.test(value) ? "Linux" : /chrome ?os/i.test(value) ? "ChromeOS" : /android|harmony|oxygen|coloros|one ui|funtouch|hyperos/i.test(value) ? "Android" : /ipad ?os/i.test(value) ? "iPadOS" : /\bios\b/i.test(value) ? "iOS" : undefined; };
const panelOf = (text) => { const value = plain(text); return /QD[- ]?OLED/i.test(value) ? "QD-OLED" : /W?OLED/i.test(value) ? "OLED" : /mini[- ]?LED/i.test(value) ? "Mini LED" : /\bIPS\b/i.test(value) ? "IPS" : /\bVA\b/i.test(value) ? "VA" : /\bTN\b/i.test(value) ? "TN" : undefined; };
const wireless = (text) => (/אלחוטי|wireless|bluetooth|lightspeed|2\.4 ?ghz/i.test(plain(text)) ? "wireless" : /חוטי|\bwired\b|\bUSB\b/i.test(plain(text)) ? "wired" : undefined);
export const cpuName = (text) => { const value = plain(text).replace(/(Mac[^,]*? |iMac[^,]*? |^)(M[1-9])\b/i, "$1Apple $2").replace(/[®™]/g, "").replace(/processor|מעבד/gi, ""); const found = value.match(/\b(Core Ultra X?[3579] \d{3}\w*(?: Plus)?|Core i[3579][- ]\d{4,5}\w*|Core [3579] \d{3}\w*|Ryzen (?:AI )?(?:Max\+? )?(?:[3579] )?(?:PRO )?(?:HX )?\d{2,4}\w*|Ryzen AI [3579] (?:HX )?\d{3}\w*|N\d{2,3}\b|Apple M\d(?: (?:Pro|Max|Ultra))?|Snapdragon X\w*(?: \w+)?|Celeron \w+|Pentium \w+|Athlon \w+)/i); return found ? found[1].replace(/^Core i([3579]) /, "Core i$1-").replace(/\s+/g, " ").trim() : undefined; };

// Facts written in the product's name.
export function titleSpecs(category, raw) {
  const text = plain(raw);
  // Efficiency grades and drive families ("80 PLUS Gold", "WD Purple") are not colours.
  const color = category === "cpu" || category === "storage" ? undefined : colorOf(category === "psu" ? text.replace(/(titanium|platinum|gold|silver|bronze|white)(?= ?(?:80|\d{3,4}W|,|$))|80 ?(?:\+|plus)[ ,-]*(titanium|platinum|gold|silver|bronze|white)|זהב/gi, " ") : raw);
  const s = { color };
  if (category === "cpu") Object.assign(s, { socket: socketOf(text) });
  if (category === "gpu") Object.assign(s, { chip: chipOf(text), vramGb: between(num(text, /\b(\d{1,2}) ?GB?\b/i), 2, 48) });
  if (category === "motherboard") {
    const chipset = text.match(/\b([ABHXZW]\d{3}[EM]?)(?=[MI]?\b|ITX\b|[- ])/i)?.[1]?.toUpperCase();
    Object.assign(s, { chipset: chipset?.replace(/M$/, ""), memoryType: text.match(/\bDDR[45]\b/i)?.[0].toUpperCase() ?? (/\bD5\b/.test(text) ? "DDR5" : /\bD4\b/.test(text) ? "DDR4" : undefined), socket: socketOf(text), formFactor: boardSize(text), wifi: /wi-?fi/i.test(text) ? true : undefined });
  }
  if (category === "memory") {
    const kit = text.match(/(\d)\s?[x*]\s?(\d{1,3})\s?GB?/i) ?? (text.match(/(\d{1,3})\s?GB?\s?[x*]\s?(\d)\b/i) ? [0, text.match(/(\d{1,3})\s?GB?\s?[x*]\s?(\d)\b/i)[2], text.match(/(\d{1,3})\s?GB?\s?[x*]\s?(\d)\b/i)[1]] : null);
    const total = num(text, /\b(\d{1,3}) ?GB?\b(?! ?[x*]| ?\))/i);
    Object.assign(s, { memoryType: text.match(/\bDDR[345]\b/i)?.[0].toUpperCase(), capacityGb: kit ? Number(kit[1]) * Number(kit[2]) : between(total, 2, 256), modules: kit ? Number(kit[1]) : undefined, speedMtps: between(num(text, /\b(?:DDR[45][- ])?([2-9]\d{3})(?: ?MHz| ?MT|\b)/i), 2133, 9600), casLatency: between(num(text, /\bC(?:L| ?L)? ?-?(\d{2})\b/i), 10, 60) });
  }
  if (category === "storage") Object.assign(s, { capacityGb: driveSize(text), interface: /nvme|pcie|gen ?[345]/i.test(text) ? "NVMe" : /sata/i.test(text) ? "SATA" : undefined, placement: /m\.?2|2280|2230|2242/i.test(text) ? "M.2" : /2\.5/.test(text) ? '2.5"' : undefined, m2Size: text.match(/\b(2230|2242|2260|2280|22110)\b/)?.[1], pcieGen: num(text, /(?:PCIe|gen) ?(?:gen ?)?([345])(?:\.0|x4|\b)/i) });
  if (category === "psu") Object.assign(s, { wattageW: between(num(text, /\b(\d{3,4}) ?W\b/i) ?? num(text, /(?:RM|CX|HX|SF|GX|PX|TX|GE|GM|SP|CSK|NE|HCG|EDGE|G|B)[- ]?(\d{3,4})/i), 200, 2500), efficiency: text.match(/titanium|platinum|gold|silver|bronze/i)?.[0].toLowerCase().replace(/^./, (letter) => letter.toUpperCase()) ?? (/ברונזה/.test(text) ? "Bronze" : /זהב/.test(text) ? "Gold" : undefined), formFactor: /sfx-?l/i.test(text) ? "SFX-L" : /\bsfx\b/i.test(text) ? "SFX" : undefined });
  if (category === "cooler") Object.assign(s, { type: /נוזלי|מים|liquid|\baio\b|\bkraken\b|\bH\d{2,3}i?\b|\bML ?\d{3}/i.test(text) ? "liquid" : undefined, radiatorMm: /נוזלי|מים|liquid|aio|LCD|kraken|MasterLiquid|FROZEN|galahad|hydroshift/i.test(text) ? num(text, /\b(120|140|240|280|360|420)(?: ?mm| ?מ|\b)/i) : undefined });
  if (category === "phone") {
    const pair = text.match(/(\d{1,2}) ?GB ?[/+] ?(\d{2,4}) ?(GB|TB)/i);
    Object.assign(s, { os: /iphone/i.test(text) ? "iOS" : undefined, ramGb: pair ? Number(pair[1]) : undefined, storageGb: pair ? Number(pair[2]) * (/TB/i.test(pair[3]) ? 1000 : 1) : between(gigabytes(text), 32, 4000), foldable: /\bfold\b|\bflip\b|razr/i.test(text) ? true : undefined });
  }
  if (category === "tablet") {
    const pair = text.match(/(\d{1,2}) ?GB ?[/+] ?(\d{2,4}) ?(GB|TB)/i);
    Object.assign(s, { sizeIn: between(num(text, /(\d{1,2}(?:\.\d)?) ?(?:"|″|”|אינץ)/), 7, 15), ramGb: pair ? Number(pair[1]) : undefined, storageGb: pair ? Number(pair[2]) * (/TB/i.test(pair[3]) ? 1000 : 1) : between(gigabytes(text), 32, 4000) });
  }
  if (category === "monitor") Object.assign(s, { sizeIn: between(num(text, /(\d{2}(?:\.\d{1,2})?) ?(?:"|″|”|''|אינץ|אינטש)/), 13, 65), refreshHz: between(num(text, /\b(\d{2,3}) ?Hz/i), 50, 1000), panel: panelOf(text), curved: /קעור|curved/i.test(text) ? true : undefined, portable: /נייד|portable/i.test(text) ? true : undefined });
  if (category === "monitor") s.resolution = monitorResolution(text, s.sizeIn);
  if (category === "laptop" && /macbook/i.test(text)) Object.assign(s, { ramGb: between(num(text, /(\d{1,3}) ?GB (?:unified|RAM)/i) ?? num(text, /\/(\d{1,3})GB\//i), 8, 512), storageGb: gigabytes(text.match(/(\d+ ?[GT]B) ?SSD|\/(\d+(?:SSD|TB))/i)?.[1] ?? ""), os: "macOS" });
  if (category === "laptop" || category === "desktop") Object.assign(s, { cpu: cpuName(text), gpuOptions: chipOf(text) ? [chipOf(text)] : undefined });
  if (category === "keyboards") Object.assign(s, { kind: /סט |(?<![א-ת])ערכת|combo/i.test(text) || (/מקלדת|keyboard|\bkey\b/i.test(text) && /עכבר|mouse/i.test(text)) ? "set" : /מקלדת|keyboard|\bkeys\b/i.test(text) ? "keyboard" : /עכבר|mouse/i.test(text) ? "mouse" : undefined, connection: wireless(text) });
  if (category === "headphones") Object.assign(s, { kind: /תוך|earbud|\bbuds\b|air ?pods|in-ear|\bTWS\b/i.test(text) ? "in-ear" : /גיימינג|gaming|headset|מיקרופון/i.test(text) ? "headset" : /קשת|מעל האוזן|over[- ]ear|on[- ]ear/i.test(text) ? "over-ear" : undefined, connection: wireless(text) });
  if (category === "networking") Object.assign(s, { kind: /switch|סוויץ|מתג/i.test(text) ? "switch" : /mesh|deco|מש\b/i.test(text) ? "mesh" : /access point|נקודת גישה|\bAP\b|extender|מגדיל|range/i.test(text) ? "access-point" : /נתב|ראוטר|מודם|router|gateway|modem|mi-?fi/i.test(text) ? "router" : undefined, wifiVersion: text.match(/wi-?fi ?([4-7]E?)\b/i) ? `Wi-Fi ${text.match(/wi-?fi ?([4-7]E?)\b/i)[1].toUpperCase()}` : /\bBE\d{4,5}\b/.test(text) ? "Wi-Fi 7" : /\bAX\d{4,5}\b/.test(text) ? "Wi-Fi 6" : /\bAC\d{3,4}\b/.test(text) ? "Wi-Fi 5" : undefined, cellular: /(?<![.\d])[45]G\b|LTE|סלולרי/i.test(text) ? true : undefined });
  if (category === "accessories") Object.assign(s, { kind: accessoryKind(text), sizeMm: accessoryKind(text) !== "fan" ? undefined : num(text, /\b(80|92|120|140|200) ?(?:mm|מ)/i) });
  return drop(s);
}

const row = (rows, ...patterns) => { for (const pattern of patterns) { const found = rows.find(([label, value]) => pattern.test(label) && plain(value)); if (found) return plain(found[1]); } return undefined; };
const mm = (text) => { const value = num(text, /(\d{2,3}(?:\.\d+)?)/); return value; };
const ports = (text) => { const found = plain(text).match(/(\d)\s*[x×X]/) ?? plain(text).match(/^(\d)\b/); return found ? Number(found[1]) : undefined; };

// Facts from the specification rows on the product page: [[label, value], …].
export function rowSpecs(category, rows) {
  const s = { color: category === "cpu" || category === "storage" ? undefined : colorOf(row(rows, /^צבע/)) };
  const ram = row(rows, /^(?:נפח )?זי?כרון(?: RAM)?$|^נפח זי?כרון$|^זכרון RAM$/, /^זכרון SODIM/, /קיבולת כוללת/);
  if (category === "cpu") {
    const power = row(rows, /צריכת חשמל/) ?? "";
    Object.assign(s, { socket: socketOf(row(rows, /תושבת/) ?? ""), cores: num(row(rows, /כמות ליבות|מספר ליבות/) ?? "", /(\d+)/), integratedGraphics: row(rows, /מעבד גרפי|ליבה גרפית/) === undefined ? undefined : !/ללא|אין|^no/i.test(row(rows, /מעבד גרפי|ליבה גרפית/)), basePowerW: between(num(power, /(?:Base )?(\d{2,3}) ?W/i), 10, 400), maxPowerW: between(num(power, /Turbo (?:Power )?(\d{2,3}) ?W/i), 10, 500) });
  }
  if (category === "gpu") {
    const power = row(rows, /ספק כוח/) ?? "";
    const plugs = `${row(rows, /מחבר מתח|חיבור(?:י)? (?:מתח|חשמל)|ספק כוח וחיבור/) ?? ""}`;
    const need = {};
    const wide = plugs.match(/(\d)? ?[×x]? ?(?:16[- ]?pin|12V-?2x6|12VHPWR)/i);
    const eight = plugs.match(/(\d) ?[×x] ?8[- ]?pin/i) ?? (plugs.match(/8[- ]?pin/i) ? [0, 1] : null);
    if (wide) need["16-pin"] = Number(wide[1] ?? 1); else if (eight) need["8-pin"] = Number(eight[1]);
    const size = row(rows, /^מידות/) ?? "";
    const longest = Math.max(...(size.match(/\d{2,3}(?:\.\d+)?/g) ?? [0]).map(Number));
    Object.assign(s, { chip: chipOf(row(rows, /מעבד גרפי|שבב/) ?? ""), vramGb: between(num(row(rows, /זיכרון וידאו|זיכרון כרטיס מסך|נפח זי?כרון|^זי?כרון$/) ?? "", /(\d{1,2})/), 2, 48), vramType: (rows.map(([, value]) => plain(value)).join(" ").match(/GDDR\d\w?/) ?? [])[0], recommendedPsuW: between(num(power, /(\d{3,4}) ?W/i), 250, 1600), lengthMm: between(num(row(rows, /^אורך/) ?? "", /(\d{3}(?:\.\d+)?)/) ?? longest, 140, 400), chipPowerW: undefined, slots: undefined, powerConnectors: Object.keys(need).length ? need : undefined });
  }
  if (category === "motherboard") {
    const chipset = row(rows, /ערכת שבבים/) ?? "";
    const wifi = row(rows, /תקשורת|אלחוטי|WI-?FI/i) ?? "";
    const memory = row(rows, /סלוטים DDR|חריצ(?:י|ים).*(?:זי?כרון|DIMM)|חריצים פנויים/) ?? "";
    Object.assign(s, { socket: socketOf(row(rows, /תושבת/) ?? ""), chipset: chipset.match(/\b([ABHXZWQC]\d{3}E?)\b/i)?.[1].toUpperCase(), memoryType: (row(rows, /סוג זי?כרון|תמיכה בזיכרון/) ?? memory).match(/DDR[345]/i)?.[0].toUpperCase(), formFactor: boardSize(row(rows, /תצורת לוח|^תצורה$|גודל לוח/) ?? ""), dimmSlots: between(num(memory, /^(\d)\b/), 1, 8), maxMemoryGb: between(num(row(rows, /מקסימום זי?כרון|זי?כרון מרבי/) ?? memory, /(\d{2,3}) ?GB (?:max|ב)/i) ?? num(row(rows, /מקסימום זי?כרון|זי?כרון מרבי/) ?? "", /(\d{2,3})/), 32, 2000), sataPorts: between(ports(row(rows, /חיבורי SATA/) ?? ""), 0, 12), wifi: /wi-?fi|802\.11/i.test(wifi) ? true : undefined });
  }
  if (category === "memory") Object.assign(s, { memoryType: (row(rows, /סוג זי?כרון/) ?? "").match(/DDR[345]/i)?.[0].toUpperCase(), capacityGb: between(num(ram ?? "", /(\d{1,3}) ?GB/i), 2, 512), speedMtps: between(num(row(rows, /מהירות|תדר|קצב/) ?? "", /(\d{4})/), 1333, 9600), casLatency: between(num(row(rows, /Cas Latency|^CL$|השהיית/i) ?? "", /(\d{2})/), 9, 60), modules: between(num(row(rows, /מספר (?:ה)?מודולים/) ?? "", /^(\d)$/), 1, 8) });
  if (category === "storage") {
    const link = rows.filter(([label]) => /ממשק|חיבור|פקטור|תצורה|גודל/.test(label)).map(([, value]) => plain(value)).join(" ");
    Object.assign(s, { capacityGb: driveSize(row(rows, /נפח/) ?? ""), interface: /nvme|pci/i.test(link) ? "NVMe" : /sata/i.test(link) ? "SATA" : /\bSAS\b/.test(link) ? "SAS" : undefined, placement: /m\.2/i.test(link) ? "M.2" : /3\.5/.test(link) ? '3.5"' : /2\.5/.test(link) ? '2.5"' : undefined, m2Size: link.match(/\b(2230|2242|2260|2280|22110)\b/)?.[1], pcieGen: num(link, /PCI-?e? ?(?:gen ?)?([345])/i) });
  }
  if (category === "psu") {
    const text = (pattern) => row(rows, pattern) ?? "";
    const wide = text(/12VHPWR|12V-2x6/i);
    const eight = text(/PCI-?E Connectors|כרטיס מסך/i);
    const plugs = {};
    if (wide) plugs["16-pin"] = ports(wide) ?? num(wide, /^(\d)$/);
    if (eight) plugs["8-pin"] = ports(eight) ?? num(eight, /^(\d)$/);
    Object.assign(s, { wattageW: between(num(text(/^הספק$|^WATT$/i), /(\d{3,4})/), 200, 2500), efficiency: `${text(/תקנים/)} ${text(/נצילות/)}`.match(/80 ?PLUS ?(?:®|\+)? ?(titanium|platinum|gold|silver|bronze)/i)?.[1]?.toLowerCase().replace(/^./, (letter) => letter.toUpperCase()), sataPorts: undefined, gpuConnectors: Object.values(plugs).some(Boolean) ? drop(plugs) : undefined, formFactor: /sfx-?l/i.test(text(/תצורת ספק|גודל|תצורה/)) ? "SFX-L" : /sfx/i.test(text(/תצורת ספק|גודל|תצורה/)) ? "SFX" : /atx/i.test(text(/תצורת ספק|גודל|תצורה/)) ? "ATX" : undefined });
  }
  if (category === "case") {
    const radiator = (row(rows, /קירור נוזלי|רדיאטור/) ?? "").match(/\b(120|140|240|280|360|420)\b/g)?.map(Number);
    Object.assign(s, { motherboardFormFactors: boardSizes(row(rows, /תאימות ללוח|גודל לוח נתמך|לוחות? (?:אם )?נתמ/) ?? ""), maxGpuLengthMm: between(mm(row(rows, /כרטיס (?:מסך|גרפי)/) ?? ""), 150, 600), maxCoolerHeightMm: between(mm(row(rows, /קירור (?:ל)?מעבד|מצנן/) ?? ""), 30, 250), radiatorSizesMm: undefined, radiatorMaxMm: radiator ? Math.max(...radiator) : undefined });
  }
  if (category === "cooler") Object.assign(s, { sockets: [...new Set((rows.filter(([label]) => /תושב|תאימות|סוקט/.test(label)).map(([, value]) => plain(value)).join(" ").match(/AM[45]|1851|1700|1200|115[015]/g) ?? []).map((name) => (/^A/.test(name) ? name : `LGA${name}`)))], heightMm: between(num(row(rows, /^גובה/) ?? "", /(\d{2,3}(?:\.\d+)?)/), 20, 200), radiatorMm: num(row(rows, /רדיאטור/) ?? "", /\b(120|140|240|280|360|420)\b/), ratedW: between(num(row(rows, /TDP|הספק קירור/i) ?? "", /(\d{2,3}) ?W?/i), 60, 500), type: /נוזלי|מים|liquid/i.test(row(rows, /סוג (?:ה)?קירור/) ?? "") ? "liquid" : /אוויר|\bair\b/i.test(row(rows, /סוג (?:ה)?קירור/) ?? "") ? "air" : undefined });
  if (["phone", "tablet", "laptop", "desktop", "monitor"].includes(category)) {
    const size = num(row(rows, /גודל מסך|^מסך$|אלכסון/) ?? "", /(\d{1,2}(?:\.\d{1,2})?)/);
    const screen = rows.filter(([label]) => /מסך|רזולוצי|פאנל|תצוגה/.test(label)).map(([, value]) => plain(value)).join(" ");
    const refresh = num(row(rows, /קצב רענון|רענון|תדר/) ?? "", /(\d{2,3})/) ?? num(screen, /(\d{2,3}) ?Hz/i);
    const limits = { phone: [1.7, 9], tablet: [7, 15], laptop: [10, 19], desktop: [19, 35], monitor: [13, 65] }[category];
    Object.assign(s, { sizeIn: between(size, ...limits), resolution: category === "phone" || category === "tablet" ? undefined : (category === "monitor" ? monitorResolution : resolutionOf)(row(rows, /רזולוצי/) ?? "", size), refreshHz: between(refresh, 48, 1000), panel: panelOf(row(rows, /פאנל/) ?? screen) });
    if (category !== "monitor") {
      const system = row(rows, /מערכת הפעלה/) ?? "";
      const weight = row(rows, /משקל/) ?? "";
      const disk = row(rows, /נפח אחסון|^אחסון|כונן/) ?? "";
      const processor = row(rows, /^מעבד$|סוג מעבד|דגם מעבד|סדרת מעבד/) ?? "";
      const graphics = row(rows, /מעבד גרפי|כרטיס מסך|ליבה גרפית/) ?? "";
      Object.assign(s, { ramGb: between(num(ram ?? "", /(\d{1,3}) ?GB/i), 1, 512), storageGb: between(gigabytes(disk), 16, 16000), os: windows(system) });
  if (category === "laptop" || category === "desktop") Object.assign(s, { cpu: cpuName(processor), gpuOptions: chipOf(graphics) ? [chipOf(graphics)] : undefined, graphics: chipOf(graphics) ? undefined : /intel|radeon|adreno|apple/i.test(graphics) ? "integrated" : undefined });
      if (category === "laptop") s.weightKg = between(num(weight, /(\d(?:\.\d+)?) ?(?:kg|ק)/i), 0.6, 5);
      if (category === "phone") Object.assign(s, { batteryMah: between(num((row(rows, /סוללה/) ?? "").replace(/,/g, ""), /(\d{4,5})/), 800, 12000), weightG: between(num(weight, /(\d{2,3})/), 60, 400) });
    } else Object.assign(s, { curved: /קעור|curved/i.test(screen) || /\b\d{3,4}R\b/.test(screen) ? true : undefined, usbCPowerW: between(num(rows.map(([, value]) => plain(value)).join(" "), /USB-?C[^.]{0,40}?(\d{2,3}) ?W/i), 15, 240) });
  }
  if (["keyboards", "headphones"].includes(category)) s.connection = wireless(row(rows, /ממשק|חיבור|קישוריות|טכנולוגיה/) ?? "");
  if (category === "networking") { const wifi = rows.map(([label, value]) => `${label} ${plain(value)}`).join(" "); s.wifiVersion = /802\.11be|wi-?fi ?7/i.test(wifi) ? "Wi-Fi 7" : /wi-?fi ?6E/i.test(wifi) ? "Wi-Fi 6E" : /802\.11ax|wi-?fi ?6/i.test(wifi) ? "Wi-Fi 6" : /802\.11ac|wi-?fi ?5/i.test(wifi) ? "Wi-Fi 5" : undefined; }
  return drop(s);
}

// Socket and memory type follow from the chipset by the platform's own definition.
const CHIPSET = [[/^(X870E?|B850|B840|X670E?|B650E?|A620)$/, { socket: "AM5", memoryType: "DDR5" }], [/^(X570|B550|A520|X470|B450|B350|X370|A320)$/, { socket: "AM4", memoryType: "DDR4" }], [/^(Z890|B860|H810|W880|Q870)$/, { socket: "LGA1851", memoryType: "DDR5" }], [/^(Z790|B760|H770|Z690|B660|H610|H670|W680|Q670)$/, { socket: "LGA1700" }], [/^(Z590|B560|H510|H570|Z490|B460|H410|H470)$/, { socket: "LGA1200", memoryType: "DDR4" }]];
// Shops shorten the names: "I7-14700", "R5 7600X", "Ultra 5 225".
const fullCpu = (name) => name.replace(/processor/gi, " ").replace(/\s+/g, " ").replace(/(?:Core )?\bI([3579])[- ](?=\d{4,5})/i, "Core i$1-").replace(/\bR([3579]) (?=\d{4})/, "Ryzen $1 ").replace(/(?:Core )?\bUltra (?=[3579] \d{3})/, "Core Ultra ");
const CPU_FAMILY = [[/Core i[3579]-11\d{3}/, "Intel Core 11th Gen"], [/Core i[3579]-10\d{3}(?!X)/, "Intel Core 10th Gen"], [/Core i[3579]-9\d{3}(?!X)/, "Intel Core 9th Gen"], [/Core i[3579]-8\d{3}/, "Intel Core 8th Gen"], [/Core i[3579]-7\d{3}(?!\d*X)/, "Intel Core 7th Gen"], [/Core i[3579]-6\d{3}(?!\d*X)/, "Intel Core 6th Gen"], [/Ryzen [3579] (?:PRO )?3[1-9]00X?T?\b/, "Ryzen 3000"], [/Ryzen [3579] (?:PRO )?9\d{3}/, "Ryzen 9000"], [/Ryzen [3579] (?:PRO )?8\d{3}/, "Ryzen 8000"], [/Ryzen [3579] (?:PRO )?7\d{3}/, "Ryzen 7000"], [/Ryzen [3579] (?:PRO )?5\d{3}/, "Ryzen 5000"], [/Core Ultra [3579] 2\d{2}/, "Intel Core Ultra 200"], [/Core i[3579]-14\d{3}/, "Intel Core 14th Gen"], [/Core i[3579]-13\d{3}/, "Intel Core 13th Gen"], [/Core i[3579]-12\d{3}/, "Intel Core 12th Gen"]];
const CPU_SOCKET = [[/Ryzen (?:AI )?[3579] (?:PRO )?[789]\d{3}/, "AM5"], [/Ryzen [3579] (?:PRO )?[1-5]\d{3}/, "AM4"], [/Core Ultra [579] (?:PRO )?2\d{2}/, "LGA1851"], [/Core i[3579]-1[234]\d{3}/, "LGA1700"], [/Core i[3579]-1[01]\d{3}/, "LGA1200"], [/Core i[3579]-[89]\d{3}/, "LGA1151"]];
// "B850M" is a Micro-ATX board, unless the name says ITX. A page that states another size is wrong about one of them.
export const wrongSize = (name, size) => Boolean(size) && size !== "Micro-ATX" && /\b[ABHQWXZ]\d{3}E?M/i.test(name) && !/ITX/i.test(name);
export function complete(category, specs, name = "") {
  if (category === "motherboard" && wrongSize(name, specs.formFactor)) { const { formFactor, ...rest } = specs; specs = rest; }
  if (category === "cpu") { name = fullCpu(name); const socket = CPU_SOCKET.find(([pattern]) => pattern.test(name))?.[1]; const family = CPU_FAMILY.find(([pattern]) => pattern.test(name))?.[1]; return { ...specs, ...(socket && { socket }), ...(family && { family }) }; }
  if (category !== "motherboard" || !specs.chipset) return specs;
  const known = CHIPSET.find(([pattern]) => pattern.test(specs.chipset))?.[1] ?? {};
  if (known.socket && specs.socket && known.socket !== specs.socket) { const { socket, chipset, ...rest } = specs; return rest; } // The page contradicts itself.
  return { ...known, ...specs };
}

// Names whose shape the kind of product decides. Phones and processors are the same product whatever words a shop adds.
// What a case accessory is, from the words the shop used. Without such a word the kind stays unknown and the product is not listed.
const ACCESSORY = [
  ["dust-filter", /מסנן|פילטר/], ["display", /\bLCD\b|מסך אוניברסלי/i], ["monitoring", /ניטור/], ["ports", /מודול USB|\bTop I\/O\b/i], ["gpu-mount", /כרטיס מסך|\bGPU\b/i], ["lighting", /תאורה|לייטינג|\blighting\b/i],
  ["drive-mount", /לכונני|כלוב החלפה|\bHDD Tray\b/i], ["stand", /מעמד רצפתי/], ["card-reader", /קורא כרטיסים/], ["hub", /האב מערכת/], ["mounting", /ברגים|ידיות הרכבה/], ["panel", /\bFront Mesh\b/i], ["fan", /מאוורר|\bcase fan|\bfan kit/i],
];
const accessoryKind = (text) => ACCESSORY.find(([, pattern]) => pattern.test(plain(text)))?.[0];
const ACCESSORY_NAME = { "dust-filter": "dust filter", display: "display", monitoring: "power monitor", ports: "port module", "gpu-mount": "graphics card mount", lighting: "lighting kit", "drive-mount": "drive mount", stand: "floor stand", "card-reader": "card reader", hub: "system hub", mounting: "mounting kit", panel: "front panel", fan: "fan" };

export function canonicalName(category, raw, brand, mpn) {
  // The shop says in Hebrew that it is a filter for a case, not the case. The English name has to say so too.
  if (category === "accessories") {
    const name = productName(raw, brand, mpn);
    const kind = ACCESSORY_NAME[accessoryKind(raw)];
    return kind ? `${name} (${kind})` : name;
  }
  if (category === "cpu" && brand === "Intel") raw = plain(raw).replace(/(?<!Core )\bi([3579])[- ](?=\d{4,5})/, "Core i$1-");
  if (category === "cpu") { const model = cpuName(fullCpu(raw)); return model && !/^M\d/.test(model) ? `${brand} ${model}` : productName(raw, brand, mpn, { keepCode: true }).replace(/\b(?:AM[45]|(?:FC)?LGA ?\d{4}|1851|1700|1200|115[015]|tray|box)\b/gi, " ").replace(/\s+/g, " ").trim(); }
  if (category === "phone" || category === "tablet") {
    const name = productName(raw.replace(/\b(?:SM|TA|XT|CPH|RMX|MZB)-?\w*\d\w*(?:[/-]\w+)*/g, " ").replace(/\b\d{1,2} ?GB ?[/+] ?\d{2,4} ?[GT]B\b/gi, " ").replace(/\b\d{1,4} ?[GT]B\b/gi, " ").replace(/\b(?:dual[- ]?(?:e?sim)?|e-?sim|DCS|global|EU|nano|RAM|grunge)\b/gi, " "), brand, mpn);
    const pad = brand === "Apple" && name.match(/iPad(?: (Pro|Air|mini))?(?: (\d{2}(?:\.\d)?)"?)?(?:"| )*(?:[^(]*?)\(?\b(M\d|A\d+(?: Pro)?)\b/i);
    if (pad) return `Apple iPad${pad[1] ? ` ${pad[1]}` : ""}${pad[2] ? ` ${pad[2]}` : ""} (${pad[3]})${/cellular|5G/i.test(raw) ? " Cellular" : ""}`;
    return category === "phone" ? name.replace(/ [45]G\b/g, "").replace(/ \d{12,}$/, "").replace(/ (?:glacier|awesome \w+)$/i, "").replace(/\s+/g, " ").trim() : name.replace(/,? wi-?fi$/i, "");
  }
  const book = brand === "Apple" && category === "laptop" && plain(raw).match(/MacBook (Air|Pro|Neo)(?:[^\dMA]*(1[3-6])(?:\.\d)?\b)?.*?\b(M\d(?: (?:Pro|Max))?|A\d+ Pro)\b/i);
  if (book) return `Apple MacBook ${book[1]}${book[2] ? ` ${book[2]}` : ""}${/^A/.test(book[3]) ? "" : ` (${book[3]})`}`;
  // "… OC 8G GV-N506TEAGLE OC-8GD N506TEAGLEOC8GD": the part number, twice.
  if (category === "gpu" && brand === "Gigabyte") raw = plain(raw).replace(/ GV-[A-Z\d]+.*$/i, "");
  if (category === "motherboard") return productName(raw, brand, mpn).replace(/,? ?\bLGA ?\d{4}\b| Intel [A-Z]\d{3}\b| (?:micro|mini)[- ](?:atx|itx)$|(?<= .* )\bmotherboard\b/gi, "").replace(/\s+/g, " ").trim();
  if (category === "psu") raw = plain(raw).replace(/זהב/g, "Gold").replace(/ברונזה/g, "Bronze").replace(/(80 ?(?:\+|plus)[ ,-]*)(gold|silver|white)\b/gi, "$1$2~");
  return productName(raw, brand, mpn, { keepColor: category === "storage", keepCode: ["monitor", "networking", "psu"].includes(category) && String(mpn ?? "").length < 16 && !/^\d+$|^90|^\w{2}\.|#|^CP-|^0-/.test(mpn ?? "") }).replace(/~/g, "");
}

// Who imported the goods, only when the shop says so. A maker's own warranty ("אחריות יצרן רשמי") says nothing about it,
// and a text that names both kinds, or denies one, decides nothing.
export function importerOf(text) {
  const words = plain(text ?? "");
  if (/(?:לא|אינו|ללא|אין)\s+(?:אחריות\s+)?(?:מ?ה)?יבו?א/.test(words)) return null;
  const official = /יבואן ה?רי?שמי/.test(words) || /יבואן רי?שמית/.test(words);
  const parallel = /יי?בוא[ןנ]?י? ה?מקביל/.test(words);
  return official === parallel ? null : official ? "official" : "parallel";
}
