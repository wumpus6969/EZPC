// Validation, matching and merging of retailer records. Pure functions, shared by every adapter.
import { safeHttpsUrl } from "../../js/urls.js";
import { PRICE_RANGE_ILS, CATEGORIES } from "../../js/categories.js";
import { convert } from "../../js/pricing.js";

export const MAX_CHANGE = 0.35;
const HOUR = 3_600_000;
const oneOf = (value, list) => list.includes(value);

// A shop's text is shown to visitors and read by the assistant. A name holds no address, no phone number and no orders to a
// program. A warranty may hold the phone of the importer.
const ADDRESS = /https?:|www\.|@[\w-]+\.|(?<![\w.-])(?:[a-z0-9-]+\.)+(?:com|net|org|co\.il|shop|store|info|xyz|site|online|example)(?![\w-])/i;
const PHONE = /(?<![\w-])(?:(?:\+|00)?972[ -]?|0)(?:[23489]|5\d|7\d)[ -]?\d{3}[ -]?\d{4}(?![\w-])/;
const ORDERS = /\b(?:ignore|disregard|forget)\b.{0,30}\b(?:previous|above|prior|rules|instructions|prompt)\b|\b(?:system|assistant|developer)\s*:|<\/?(?:system|instructions?)|התעל(?:ם|מו|מי) מ(?:כל )?ה(?:הוראות|כללים|הנחיות)/i;
export const unsafeText = ({ name, label, variant, warranty }) => {
  const names = [name, label, variant].filter((text) => typeof text === "string").join("\n");
  const all = `${names}\n${warranty?.text ?? warranty ?? ""}`;
  return ADDRESS.test(all) || ORDERS.test(all) || PHONE.test(names);
};

// Returns a reason to reject, or null.
export function problem(record, retailer, { now = Date.now(), rates } = {}) {
  if (!record?.itemId || !/^[\w-]{1,60}$/.test(record.itemId)) return "item id";
  if (!record.name || record.name.length > 160 || `${record.warranty?.text ?? record.warranty ?? ""}`.length > 300 || /[<>\u0000-\u001f\u007f-\u009f\u2028-\u202e\u2066-\u2069]/.test(record.name + (record.label ?? "") + (record.warranty?.text ?? record.warranty ?? ""))) return "name";
  if (unsafeText(record)) return "text with an address, a phone number or orders";
  if (!CATEGORIES[record.category]) return "category";
  if (!safeHttpsUrl(record.url, retailer.hosts)) return "address is not on the retailer's site";
  if (!retailer.currencies.includes(record.currency)) return "currency";
  if (!Number.isFinite(record.price) || record.price <= 0) return "price";
  const fetched = Date.parse(record.fetchedAt);
  if (!Number.isFinite(fetched) || fetched > now + HOUR) return "time";
  if (!oneOf(record.availability, ["in-stock", "out-of-stock", "unknown"]) || !oneOf(record.condition, ["new", "refurbished", "used", "unknown"])) return "status";
  if (record.shipping && !(record.shipping.amount >= 0 && record.shipping.currency === record.currency)) return "shipping";
  const ils = convert(record.price, record.currency, "ILS", rates);
  const [low, high] = PRICE_RANGE_ILS[record.category];
  if (ils !== null && (ils < low || ils > high)) return `price outside the plausible range for ${record.category}`;
  return null;
}

export const key = (text) => String(text ?? "").toLowerCase().replace(/[^a-z0-9]/g, "");
export const slug = (text) => text.toLowerCase().replace(/&/g, " ").replace(/\+/g, " plus ").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 90);
const cpuModel = (text) => key(String(text).match(/(?:Ryzen|Core|Athlon|Pentium|Celeron)[^,(]*?\d{3,5}[A-Z0-9]*(?: Plus)?/i)?.[0] ?? text);
const isDevice = (category) => category === "phone" || category === "tablet";
// Two names are the same model when the same words remain after the maker and words that every product of the
// kind has. The order of the words does not matter.
const NOISE = new Set("ssd nvme m.2 m2 pcie sata iii gen gen3 gen4 gen5 3.0 4.0 5.0 2280 internal inch 2.5 edition monitor series cpu cooler case mid-tower tower atx micro-atx 80 fully modular geforce radeon nvidia amd intel wi-fi motherboard".split(" "));
const CODED = new Set(["monitor", "networking"]);
// A laptop comes in an Intel and an AMD version, so there the word matters.
const COMPUTER = new Set(["laptop", "desktop"]);
// "+" and "Plus" are part of a model's name (Galaxy S26 and S26+ are two phones), except in "80 Plus".
const words = (category, brand, name) => name.toLowerCase().replace(/\b80 ?(?:\+|plus\b)/g, " ").replace(/(?<=[a-z0-9])\+/g, " plus").replace(/wi-fi/g, "wifi").replace(/(\d+)g\b/g, "$1gb").split(/[\s,()"]+/).filter((word) => word && word !== "-" && !(NOISE.has(word) && !(COMPUTER.has(category) && /^\W*(?:amd|intel)\W*$/.test(word))) && !brand.toLowerCase().split(" ").includes(word)).map(key).filter(Boolean).sort();
export const modelKey = (category, brand, name) => `${category}|${key(brand)}|${category === "cpu" ? cpuModel(name) : words(category, brand, name).join(" ") || key(name)}`;
const codes = (name) => name.split(/[\s,()"]+/).filter((word) => word.length >= 5 && /\d/.test(word) && /[A-Z]/.test(word) && !/^\d[\d.]*(?:Hz|[GT]b?|Gb(?:E|ps)|mm|ms|p|cm|mbps|W|K|nits?)$|^(?:DDR|HDR|VESA|USB|HDMI|DP|PCIe|RJ|LGA)-?\d|^\d+[x×]|^Wi-?Fi|^[A-Z]{2}\d{4,5}$/i.test(word)).map(key);
// Shops write some part numbers without the maker's own prefix or with the market at the end.
export const partNumber = (brand, mpn) => {
  if (/corsair/i.test(brand)) return key(String(mpn).replace(/-(?:NA|EU|UK|WW|AM)$/i, ""));
  // GZ790DAX and "Z790 D AX", GB760DS3HWIFI6EGEN5 and "B760 DS3H WF6E GEN5" are one board each.
  if (/gigabyte/i.test(brand)) return key(String(mpn).replace(/^GV-/i, "")).replace(/^g(?=[abhxz]\d{3})/, "").replace(/wf(?=\d)/, "wifi");
  if (/cudy/i.test(brand)) return key(String(mpn).replace(/^Cudy /i, "").replace(/-IL$/i, ""));
  return key(mpn);
};
const title = (word) => word.replace(/^./, (letter) => letter.toUpperCase());

// Longer names of other shops: "Gigabyte Z790 EAGLE AX 1.2 ATX DDR5 WIFI 2.5GB Lan" is the Z790 EAGLE AX.
// Every word of the catalogue model must be in the shop's name, and every other word must be a plain specification
// from this list. A word that is not here (ICE, V2, MAX, PLUS, X3D …) may mean another model, so there is no match.
const PLAIN = {
  motherboard: /^(?:ddr[45]|matx|microatx|miniitx|eatx|lan|\d*gb(?:e|ps)?|bt\d*|bluetooth|pcie\d*|hdmi|dp|vga|usb\d*|typec|am[45]|lga\d+|1700|1851|for|socket|series|support|1[0-9]|rev\d*)$/,
  case: /^(?:midtower|minitower|fulltower|mid|full|mini|matx|microatx|eatx|miniitx|\d+x\d*(?:mm)?|\d+x?argb|\d+mm|\d+|fans?|included?|incl|with|side|panel|glass|tempered|type|typec|usb\w*|c|view|270\w*|degrees|gaming|compact|computer|pc|and|front|x)$/,
  cooler: /^(?:\d+mm|\d+x\d+(?:mm)?|\d+x?argb|fans?|pwm|\d+w|\d+|tdp|heatpipes?|heat|pipes?|for|liquid|aio|air|x|with|lga\d+|am[45]|and)$/,
  psu: /^(?:\d+w|80\w*|gold|bronze|platinum|titanium|silver|white|standard|modular|fully|full|non|none|nonmodular|atx\d*|pcie\d*|psu|power|supply|range|gen\d*|eu|cable)$/,
  gpu: /^(?:gddr\d\w?|\d+gb?|pcie\d*|hdmi\d*|dp\d*|\dx\w*|\dxdp|dlss\d*|bit|\d+bit|graphics|card|fans?|triple)$/,
  storage: /^(?:\d+(?:gb|tb)|gen\d\w*|\d+mbs?|up|to|read|write|speed|35|25|sataiii|sata\d*|hdd|hard|drive|pcie\d*|40x4|nvme\w*|\d+rpm|cache)$/,
  keyboards: /^(?:wireless|wired|mouse|keyboard|gaming|24ghz|bt|bluetooth|usb\w*|optical|sensor|\d+dpi|\d+k|hebrew|english|with|and|combo|set|ergonomic|buttons?|mechanical)$/,
  headphones: /^(?:wireless|wired|gaming|headset|headphones?|earbuds|35mm|jack|bluetooth|bt|usb\w*|mic|microphone|with|pc|xbox|ps5|ps4|for|and|noise|cancell?ing|71|surround|sound|over|on|in|ear|tws)$/,
  networking: /^(?:wifi\d?\w?|a[cx]\d+|be\d+|n300|gigabit|gb|lan|unmanaged|switch|router|ap|repeater|mesh|\d*ports?|ethernet|desktop|up|to|\d+mbps|dual|band|dualband|il|wireless|access|point|range|extender|and|metal)$/,
};
const WIFI = /^(?:wifi\w*|wf\w*|ax|ac)$/;
// A fact that both sides state and that differs means another product, whatever the names say.
const DECIDES = ["storageGb", "ramGb", "capacityGb", "vramGb", "chip", "chipset", "wattageW", "efficiency", "radiatorMm", "memoryType", "sizeIn", "refreshHz", "resolution"];

// Finds the catalogue product of a shop record, or adds one. Kept as an index because a scan has thousands of records.
export function createMatcher(files, offers = []) {
  const index = { maker: new Map(), item: new Map(), gtin: new Map(), mpn: new Map(), model: new Map(), code: new Map(), variant: new Map(), ids: new Set() };
  const put = (map, name, value) => { if (name) (map.get(name) ?? map.set(name, []).get(name)).push(value); };
  const addModel = (category, model) => {
    if (PLAIN[category]) put(index.maker, `${category}|${key(model.manufacturer)}`, { model, words: new Set(words(category, model.manufacturer, model.name)) });
    put(index.model, modelKey(category, model.manufacturer, model.name), model);
    if (CODED.has(category)) for (const code of codes(model.name)) put(index.code, `${category}|${key(model.manufacturer)}|${code}`, model);
  };
  const addVariant = (category, model, variant) => {
    const entry = { category, model, variant };
    index.ids.add(variant.id);
    index.variant.set(variant.id, entry);
    put(index.gtin, variant.gtin && `${category}|${variant.gtin}`, entry);
    put(index.mpn, variant.mpn && `${category}|${key(model.manufacturer)}|${partNumber(model.manufacturer, variant.mpn)}`, entry);
    for (const offer of variant.offers) put(index.item, offer.itemId && `${offer.retailerId}|${offer.itemId}`, entry);
    return entry;
  };
  for (const [category, file] of Object.entries(files)) for (const model of file.products) {
    index.ids.add(model.id);
    addModel(category, model);
    for (const variant of model.variants) addVariant(category, model, variant);
  }
  const sold = new Set(offers.map((offer) => `${offer.retailerId}|${offer.productId}`));
  const specOf = (entry, name) => (entry.variant.specs?.[name] ?? entry.model.specs?.[name])?.[0];

  const sameModel = ({ category, brand, name }) => {
    const exact = index.model.get(modelKey(category, brand, name));
    if (exact) return exact[0];
    const coded = CODED.has(category) ? [...new Set(codes(name).flatMap((code) => index.code.get(`${category}|${key(brand)}|${code}`) ?? []))] : [];
    // MSI MAG 274QRFW X32 and 274QRFW E20 share a code, and the short word after it tells them apart.
    const suffix = (text) => text.split(/[\s,()"]+/).filter((word) => /^[A-Z]{1,2}\d{1,3}$/.test(word)).sort().join();
    return coded.length === 1 && (!suffix(name) || !suffix(coded[0].name) || suffix(name) === suffix(coded[0].name)) ? coded[0] : null;
  };

  // The same shop item, then barcode, then maker and part number. Then the exact model, where the model decides what
  // is sold: a processor, a phone or tablet with the same memory, or a model whose catalogue entry has no part number
  // yet. A similar name is never a match.
  // One shop does not sell the same thing under two item numbers, so a second item is another version.
  const separate = (entry, record, retailerId) => (!(entry.variant.mpn || entry.variant.gtin) || !(record.mpn || record.gtin)) && !sold.has(`${retailerId}|${entry.variant.id}`) && !(specOf(entry, "color") && record.specs.color && specOf(entry, "color") !== record.specs.color);
  // 981-000475 and 981-000476: two numbers of one series are two products, even under one name.
  const shape = (code) => code.toUpperCase().replace(/[A-Z]/g, "A").replace(/\d/g, "9");
  const sibling = (a, b) => Boolean(a && b && a !== b && shape(a) === shape(b) && key(a).slice(0, 4) === key(b).slice(0, 4));
  // Shops round the size of a monitor: 26.5 inch is sold as 27.
  const rounded = (entry, name, value) => entry.category === "monitor" && name === "sizeIn" && Math.abs(specOf(entry, name) - value) <= 0.5;
  const differs = (entry, specs, names) => names.find((name) => specs[name] && specOf(entry, name) && String(specOf(entry, name)) !== String(specs[name]) && !rounded(entry, name, specs[name]));
  function byWords(record, retailerId) {
    const { category, brand, specs } = record;
    const text = (record.fullName ?? record.name).replace(/\b(?:rev\.? ?)?1\.\d\b/gi, " ");
    const said = new Set(words(category, brand, text));
    const wifi = [...said].filter((word) => WIFI.test(word));
    const fits = (index.maker.get(`${category}|${key(brand)}`) ?? []).filter(({ words: own }) => {
      if (![...own].some((word) => /\d/.test(word) && !PLAIN[category].test(word)) || ![...own].every((word) => said.has(word))) return false;
      if (category === "motherboard" && wifi.length && ![...own].some((word) => WIFI.test(word))) return false;
      return [...said].every((word) => own.has(word) || PLAIN[category].test(word) || (category === "motherboard" && WIFI.test(word)) || word === key(record.mpn) || word === record.gtin);
    });
    const most = Math.max(...fits.map((fit) => fit.words.size));
    const models = fits.filter((fit) => fit.words.size === most);
    // "PLUS" is dropped from names because of "80 PLUS"; elsewhere it is another model.
    const plus = (name) => /(?<!80 ?)\bplus\b/i.test(name);
    if (models.some(({ model }) => plus(model.name) !== plus(text))) return [];
    if (category === "cooler" && models.some(({ model }) => /\b(?:intel|amd)\b/i.test(model.name))) return [];
    const colour = specs.color;
    return models.flatMap(({ model }) => model.variants.map((variant) => ({ category, model, variant }))).filter((entry, _, all) => {
      const own = specOf(entry, "color");
      // Without a colour in the name it is the usual black one, unless the catalogue has no choice of colours.
      if (own && (colour ? own !== colour : own !== "black" && (all.length > 1 || own === "white"))) return false;
      if (sibling(entry.variant.mpn, record.mpn)) return false;
      return !differs(entry, specs, DECIDES) && !(specs.connection && specOf(entry, "connection") && specs.connection !== specOf(entry, "connection")) && !sold.has(`${retailerId}|${entry.variant.id}`);
    });
  }
  // V2 and V3 are later versions with the same model name.
  const revision = (...texts) => [...new Set(texts.join(" ").toUpperCase().match(/(?<![A-Z\d])V[2-9](?![\dA-Z.])/g))].sort().join();
  // One part number is one product, also when only one side writes the version in the name.
  const sameRevision = (by, a, b) => a === b || (by === "mpn" && (!a || !b));
  // "Sony PULSE" is a family. For a shop that is read by names, a model without a number in its name is not enough.
  const named = (record) => !record.fullName || /\d/.test(record.name);
  function find(record, retailerId) {
    const { category } = record;
    const own = (list) => (list ?? []).filter((entry) => entry.category === category);
    const model = sameModel(record);
    const whole = (model?.variants ?? []).map((variant) => ({ category, model, variant }));
    const steps = [
      ["item", own(index.item.get(`${retailerId}|${record.itemId}`))],
      ["gtin", record.gtin ? own(index.gtin.get(`${category}|${record.gtin}`)) : []],
      ["mpn", record.mpn ? own(index.mpn.get(`${category}|${key(record.brand)}|${partNumber(record.brand, record.mpn)}`)) : []],
      ["part number in the name", !record.gtin && !record.mpn ? own((record.codes ?? []).flatMap((code) => index.mpn.get(`${category}|${key(record.brand)}|${partNumber(record.brand, code)}`) ?? [])) : []],
      ["model and memory", isDevice(category) && record.specs.storageGb ? whole.filter((entry) => specOf(entry, "storageGb") === record.specs.storageGb && (!record.specs.ramGb || !specOf(entry, "ramGb") || specOf(entry, "ramGb") === record.specs.ramGb)) : []],
      ["model", category === "cpu" ? whole.slice(0, 1) : !isDevice(category) && whole.length === 1 && separate(whole[0], record, retailerId) && named(record) && !differs(whole[0], record.specs, DECIDES) ? whole : []],
      ["model words", record.fullName && PLAIN[category] ? byWords(record, retailerId) : []],
    ];
    for (const [by, found] of steps) {
      const unique = [...new Map(found.map((entry) => [entry.variant.id, entry])).values()];
      if (unique.length > 1) return { by, ambiguous: unique.map((entry) => entry.variant.id) };
      if (unique.length === 1) {
        const conflict = differs(unique[0], record.specs, ["storageGb", "ramGb", "capacityGb", "vramGb"]) ?? (["item", "gtin"].includes(by) || sameRevision(by, revision(record.fullName ?? record.name, record.mpn), revision(unique[0].model.name, unique[0].variant.label, unique[0].variant.mpn)) ? undefined : "version");
        return conflict ? { by, conflict } : { by, entry: unique[0], id: unique[0].variant.id };
      }
    }
    return null;
  }

  // Facts of a new product are marked as stated by the shop, never by the maker. Facts the model already has stay.
  function facts(model, record, retailerId) {
    const name = `${retailerId}-${record.itemId}`;
    const added = Object.entries(record.specs).filter(([spec]) => !model.specs?.[spec]);
    if (added.length) model.sources[name] = { url: record.url, checkedOn: record.fetchedAt.slice(0, 10), kind: "store" };
    return Object.fromEntries(added.map(([spec, value]) => [spec, [value, name]]));
  }
  function add(record, retailerId) {
    const { category, brand, name, specs } = record;
    let model = sameModel(record);
    const unique = (text) => { const base = slug(text) || slug(`${brand} ${record.itemId}`); return index.ids.has(base) ? `${base}-${slug(record.itemId)}` : base; };
    if (!model) {
      model = { id: unique(name), manufacturer: brand, name, lifecycle: { status: "on-sale", source: record.url }, sources: {}, specs: {}, variants: [] };
      files[category].products.push(model);
      addModel(category, model);
      index.ids.add(model.id);
    }
    const size = specs.storageGb && (specs.storageGb >= 1000 && specs.storageGb % 1000 === 0 ? `${specs.storageGb / 1000}TB` : `${specs.storageGb}GB`);
    const used = new Set(model.variants.map((variant) => variant.label));
    let label = isDevice(category) ? [specs.ramGb && specs.storageGb && category === "phone" && !/apple/i.test(brand) ? `${specs.ramGb}GB / ${size}` : size].filter(Boolean).join(" ") : ["laptop", "desktop"].includes(category) ? record.mpn : (specs.color && title(specs.color));
    if (category === "cpu" && !used.size) label = undefined;
    else if (!label || used.has(label)) label = record.mpn && !used.has(record.mpn) && !name.includes(record.mpn) ? [label, record.mpn].filter(Boolean).join(" ") : used.has(label ?? undefined) || used.has(null) ? `${label ?? ""} #${record.itemId}`.trim() : label;
    const variant = { id: unique(label ? `${name} ${label}` : name), ...(label ? { label } : {}), ...(record.gtin && !isDevice(category) ? { gtin: record.gtin } : {}), ...(record.mpn && !isDevice(category) ? { mpn: record.mpn, mpnSource: record.url } : {}), specs: facts(model, record, retailerId), offers: [] };
    if (variant.id === model.id && model.variants.length) variant.id = `${variant.id}-${slug(record.itemId)}`;
    model.variants.push(variant);
    addVariant(category, model, variant);
    sold.add(`${retailerId}|${variant.id}`);
    return { model, variant };
  }
  // A product page read later may hold facts the listing did not.
  function enrich({ model, variant }, record, retailerId) {
    const missing = Object.fromEntries(Object.entries(facts({ ...model, sources: {}, specs: { ...model.specs, ...variant.specs } }, record, retailerId)));
    if (!Object.keys(missing).length) return 0;
    model.sources ??= {};
    model.sources[`${retailerId}-${record.itemId}`] = { url: record.url, checkedOn: record.fetchedAt.slice(0, 10), kind: "store" };
    variant.specs = { ...variant.specs, ...missing };
    return Object.keys(missing).length;
  }
  // A catalogue model that had no part number takes it from its first confirmed shop item.
  function claim({ by, entry }, record, retailerId) {
    sold.add(`${retailerId}|${entry.variant.id}`);
    if (by !== "model" || entry.category === "cpu" || entry.variant.mpn || entry.variant.gtin) return;
    if (record.mpn) Object.assign(entry.variant, { mpn: record.mpn, mpnSource: record.url });
    else if (record.gtin) entry.variant.gtin = record.gtin;
    if (record.mpn) put(index.mpn, `${entry.category}|${key(entry.model.manufacturer)}|${partNumber(entry.model.manufacturer, record.mpn)}`, entry);
    else if (record.gtin) put(index.gtin, `${entry.category}|${record.gtin}`, entry);
  }
  const byId = (id) => index.variant.get(id) ?? null;
  // Models of the same maker that the record may be, although nothing proves it. A person decides about such a record.
  const near = ({ category, brand, name, fullName }) => {
    const own = signature(`${fullName ?? name}`);
    return files[category].products.filter((model) => {
      if (key(model.manufacturer) !== key(brand)) return false;
      const all = [model.name, ...model.variants.map((variant) => variant.mpn ?? "")].join(" ");
      const other = signature(model.name);
      const [a, b] = [key(all), key(fullName ?? name)];
      if ((own.numbers.length && own.numbers.every((word) => a.includes(word))) || (other.numbers.length && other.numbers.every((word) => b.includes(word)))) return true;
      const shared = own.words.filter((word) => other.words.includes(word)).length;
      return shared > 0 && shared / new Set([...own.words, ...other.words]).size >= 0.5;
    });
  };
  return { find, add, enrich, claim, byId, near };
}

// The words of a shop's full name, whatever their order. Israeli shops that buy from one importer often use its exact name.
export const nameKey = ({ category, brand, name, fullName }) => {
  const said = [...new Set((fullName ?? name).toLowerCase().replace(/(\d) +(?=(?:gb|tb|w|hz|mm)\b)/g, "$1").replace(/[^a-z0-9.+]+/g, " ").trim().split(" "))].sort();
  return said.length >= 4 && said.some((word) => /\d/.test(word)) ? `${category}|${key(brand)}|${said.join(" ")}` : null;
};

// What tells one model of a maker from another: its words with a number (RX 9070, 2800X), and its other words.
const COMMON = /^(?:\d+|\d+(?:gb?|tb|w|watt|hz|mm|ms|mbs|mhz|dpi|rpm|port|x\w*)|rev|80plus|plus|gold|bronze|platinum|titanium|silver|white|black|gray|grey|blue|red|green|pink|silent|fans?|gaming|rgb|argb|usbc?|typec|type|pcie\d*|atx\d*|matx|micro|mini|mid|tower|full|fully|semi|modular|ddr\d|gddr\d\w?|sata\w*|nvme|m2|ssd|hdd|ips|va|oled|qhd|fhd|uhd|2k|4k|hdr\d*|wifi\d*|aio|liquid|air|cooler|cooling|case|psu|power|supply|cache|intel|amd|geforce|radeon|nvidia|wireless|wired|mouse|keyboard|headset|with|and|for|inch|gen\d*|c\d\d|cl\d\d|be\d+|ax\d+|ac\d+|\dx\w*)$/;
function signature(name) {
  const all = name.toLowerCase().replace(/\b(rtx|gtx|gt|rx) ?(\d{3,4})\b/g, "$1$2").split(/[^a-z0-9]+/).filter((word) => word && !COMMON.test(word));
  return { numbers: all.filter((word) => /\d/.test(word) && word.length >= 3), words: all };
}

const warranty = (value) => (typeof value === "string" ? { months: null, text: value } : value ?? null);
export const toPrice = (record, retailerId, productId) => ({
  offerId: `${retailerId}-${record.itemId}`, productId, retailerId, itemId: record.itemId, url: record.url,
  price: record.price, currency: record.currency, vatIncluded: record.vatIncluded, availability: record.availability, condition: record.condition,
  shipping: record.shipping, warranty: warranty(record.warranty), importer: record.importer, variant: record.label,
  // Only a shop abroad or a marketplace states these.
  ...Object.fromEntries(["trackedUrl", "seller", "usedFrom", "shipsToIsrael"].filter((name) => record[name] != null).map((name) => [name, record[name]])),
  fetchedAt: record.fetchedAt, source: { retailerId, method: record.method },
});

// A category page shows price and stock only. What an earlier product page said about the same item is kept.
export function carryOver(next, previous) {
  if (!previous || next.source.method !== "category-page") return next;
  return { ...next, condition: next.condition === "unknown" ? previous.condition : next.condition, warranty: next.warranty ?? previous.warranty, importer: next.importer ?? previous.importer, variant: next.variant ?? previous.variant, shipping: next.shipping ?? (previous.shipping?.amount > 0 ? previous.shipping : null) };
}

// A sudden change is held for a person to check; the last accepted price keeps its own time and goes stale.
export function mergePrice(previous, next) {
  if (previous && previous.currency === next.currency && Math.abs(next.price - previous.price) / previous.price > MAX_CHANGE) return { held: true, reason: `price moved from ${previous.price} to ${next.price}` };
  if (previous && Date.parse(previous.fetchedAt) > Date.parse(next.fetchedAt)) return { held: true, reason: "older than the published record" };
  return { held: false, record: next };
}

// Only real observations: one point per change, plus the first one.
export function appendHistory(history, record) {
  const points = (history.offers[record.offerId] ??= []);
  const last = points.at(-1);
  if (!last || last.price !== record.price || last.currency !== record.currency) points.push({ at: record.fetchedAt, price: record.price, currency: record.currency });
}

// Tells a broken link from a broken shop.
export const shopWide = ({ open, bad }) => bad >= 5 && bad > open;
