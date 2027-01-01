// The deterministic recommendation engine. Same input and same prices, same answer, no model involved.
//
// A suggestion is made only of products a shop offers right now. The ladders below are EZPC's own
// editorial order, from basic to strong. They are not benchmark results. The engine prices every step
// and takes the highest one that fits the budget with no known conflict.
import { checkBuild } from "./compat.js";
import { isVerified, specValue } from "./store-core.js";

const CPUS = {
  igpu1: ["Core i3-12100", "Core i3-14100", "Ryzen 5 8500G"],
  igpu2: ["Core i5-12400", "Core i5-14400", "Core Ultra 5 225", "Ryzen 5 8600G", "Ryzen 5 7600"],
  igpu3: ["Core Ultra 5 245K", "Core i5-14600K", "Ryzen 7 9700X", "Ryzen 7 7700"],
  game1: ["Ryzen 5 5500", "Ryzen 5 5600", "Core i5-12400F", "Core i3-14100F"],
  game2: ["Ryzen 5 7500F", "Ryzen 5 8400F", "Ryzen 5 9500F", "Ryzen 5 7600X", "Core Ultra 5 225F", "Core i5-14400F"],
  game3: ["Ryzen 5 9600X", "Ryzen 5 7500X3D", "Core i5-14600KF", "Core Ultra 5 245KF", "Core Ultra 5 250KF Plus"],
  game4: ["Ryzen 7 7800X3D"],
  game5: ["Ryzen 7 9800X3D", "Ryzen 7 9850X3D"],
  work1: ["Core i5-14600K", "Core Ultra 5 245K", "Core Ultra 5 250K Plus", "Ryzen 7 9700X", "Ryzen 7 7700X"],
  work2: ["Core Ultra 7 265KF", "Core Ultra 7 265K", "Core Ultra 7 270K Plus", "Ryzen 9 9900X", "Ryzen 9 7900X"],
  work3: ["Ryzen 9 9950X", "Core Ultra 9 285K"],
};
const GPUS = [["RTX 3050"], ["RX 7600", "RTX 5060"], ["RTX 5060 Ti", "RX 9060 XT"], ["RX 9070 GRE", "RTX 5070", "RX 9070"], ["RX 9070 XT", "RTX 5070 Ti"], ["RTX 5080"], ["RTX 5090"]];
// Used when neither the card nor another card with the same chip states a recommended supply. EZPC planning margin, not a maker figure.
const PSU_FLOOR = [550, 600, 650, 750, 850, 850, 1200];

const step = (cpu, gpu, memory, storage) => ({ cpu, gpu, memory, storage });
const OFFICE = [step("igpu1", null, 16, 500), step("igpu2", null, 16, 1000), step("igpu3", null, 32, 1000)];
const GAMING = [step("game1", 0, 16, 500), step("game1", 1, 16, 1000), step("game2", 1, 16, 1000), step("game2", 1, 32, 1000), step("game2", 2, 32, 1000), step("game3", 3, 32, 1000), step("game4", 3, 32, 1000), step("game4", 4, 32, 1000), step("game5", 4, 32, 2000), step("game5", 5, 32, 2000), step("game5", 6, 64, 2000)];
const WORK = [step("work1", 1, 32, 1000), step("work2", 1, 32, 2000), step("work2", 2, 64, 2000), step("work2", 3, 64, 2000), step("work3", 4, 64, 2000), step("work3", 5, 64, 4000)];
// from: the lowest step that suits the use. to: a higher one would not be noticed. start: the step without a budget.
const PROFILES = {
  office: { ladder: OFFICE, from: 0, to: 1, start: 0 },
  study: { ladder: OFFICE, from: 0, to: 2, start: 1 },
  gaming: { ladder: GAMING, "1080p": { from: 0, to: 6, start: 3 }, "1440p": { from: 1, to: 9, start: 5 }, "4k": { from: 4, to: 10, start: 9 } },
  content: { ladder: WORK, from: 0, to: 5, start: 2 },
  workstation: { ladder: WORK, from: 1, to: 5, start: 4 },
};
// A question the data leaves open costs this many shekels in the choice, so a slightly dearer part we know more about wins.
const OPEN_QUESTION = 70;
const bareName = (cpu) => cpu.modelName.replace(/^(AMD|Intel) /, "");

function makeContext(products, priceOf) {
  const bySlot = Map.groupBy(products.filter((product) => product.lifecycle !== "discontinued" && priceOf(product) !== null), (product) => product.category);
  const supply = new Map();
  const length = new Map();
  for (const gpu of products) if (gpu.category === "gpu") for (const [map, key] of [[supply, "recommendedPsuW"], [length, "lengthMm"]]) map.set(specValue(gpu, "chip"), Math.max(map.get(specValue(gpu, "chip")) ?? 0, specValue(gpu, key) ?? 0));
  return { of: (slot) => bySlot.get(slot) ?? [], supply, length, priceOf };
}

// The cheapest option once open questions are counted. A conflict is never accepted.
function choose(context, parts, slot, options) {
  let best = null;
  for (const product of options) {
    const price = context.priceOf(product);
    if (best && price >= best.cost) continue;
    const { checks } = checkBuild({ ...parts, [slot]: product });
    if (checks.some((check) => check.status === "incompatible")) continue;
    const cost = price + checks.filter((check) => check.status === "missing").length * OPEN_QUESTION;
    if (!best || cost < best.cost) best = { product, cost };
  }
  return best?.product;
}

function assemble(context, target, owned, preferences) {
  const { of } = context;
  const has = (...keys) => (product) => keys.every((key) => specValue(product, key) !== undefined);
  const complete = (cpu) => {
    const parts = { ...owned, cpu };
    if (!parts.gpu && target.gpu !== null) {
      const chips = GPUS[target.gpu].filter((chip) => !preferences.gpuBrand || chip.startsWith(preferences.gpuBrand === "AMD" ? "RX" : "RTX"));
      parts.gpu = choose(context, parts, "gpu", of("gpu").filter((gpu) => chips.includes(specValue(gpu, "chip")) && (target.gpu !== 2 || (specValue(gpu, "vramGb") ?? 0) >= 8)));
      if (!parts.gpu) return null;
    }
    const pick = (slot, options) => { if (!parts[slot]) parts[slot] = choose(context, parts, slot, options); return parts[slot]; };
    const small = preferences.size === "small";
    if (!pick("motherboard", of("motherboard").filter(has("socket", "memoryType")).filter((board) => (small ? ["Micro-ATX", "Mini-ITX"].includes(specValue(board, "formFactor")) : true)))) return null;
    if (!pick("memory", of("memory").filter((memory) => specValue(memory, "capacityGb") === target.memory && specValue(memory, "memoryType") === specValue(parts.motherboard, "memoryType")))) return null;
    if (!pick("storage", of("storage").filter((drive) => specValue(drive, "placement") === "M.2" && specValue(drive, "interface") === "NVMe" && specValue(drive, "capacityGb") >= target.storage * 0.9))) return null;
    // The length of this card may be unknown. Then a case with room for the longest card of the same chip comes first. The fit stays unverified.
    const cases = of("case").filter(has("motherboardFormFactors")).filter((chassis) => !parts.gpu || specValue(chassis, "maxGpuLengthMm") !== undefined);
    const longest = parts.gpu && specValue(parts.gpu, "lengthMm") === undefined ? context.length.get(specValue(parts.gpu, "chip")) ?? 0 : 0;
    if (!pick("case", cases.filter((chassis) => !longest || specValue(chassis, "maxGpuLengthMm") >= longest)) && !pick("case", cases)) return null;
    if (!pick("cooler", of("cooler").filter(has("sockets", "type")))) return null;
    const load = (specValue(cpu, "maxPowerW") ?? specValue(cpu, "basePowerW") ?? 100) + (specValue(parts.gpu, "chipPowerW") ?? 0);
    const wanted = parts.gpu ? Math.max(specValue(parts.gpu, "recommendedPsuW") ?? context.supply.get(specValue(parts.gpu, "chip")) ?? 0, target.gpu === null ? 0 : context.supply.get(specValue(parts.gpu, "chip")) ? 0 : PSU_FLOOR[target.gpu], load * 1.3) : Math.max(450, load * 1.3);
    if (!pick("psu", of("psu").filter((psu) => specValue(psu, "wattageW") >= wanted && specValue(psu, "efficiency") !== undefined))) return null;
    return parts;
  };
  if (owned.cpu) return complete(owned.cpu);
  // Every processor of the step gets its own full build, because the board and memory it needs also cost money.
  const cpus = of("cpu").filter((cpu) => CPUS[target.cpu].includes(bareName(cpu)) && (!preferences.cpuBrand || cpu.manufacturer === preferences.cpuBrand) && (target.gpu !== null || owned.gpu || specValue(cpu, "integratedGraphics") === true));
  return cpus.map(complete).filter(Boolean).map((parts) => ({ parts, total: sum(context, parts, owned) })).sort((a, b) => a.total - b.total)[0]?.parts ?? null;
}
const sum = (context, parts, owned) => Object.entries(parts).reduce((total, [slot, product]) => total + (owned[slot] || !product ? 0 : context.priceOf(product) ?? 0), 0);

const label = (parts) => [bareName(parts.cpu), specValue(parts.gpu, "chip")].filter(Boolean).join(" + ");

// request: { use, resolution, budget }; owned: { cpu: product, ... }; priceOf(product) → ILS or null
export const recommendBuild = (request, options) => planBuild(request, options)(request.budget);

// The same engine for a budget that moves: every step is worked out once, and then each budget is answered from them.
export function planBuild(wish, { products, owned = {}, preferences = {}, priceOf = () => null }) {
  const request = { ...wish };
  const profile = PROFILES[request.use];
  if (!profile) return () => ({ ok: false, reason: "use" });
  const range = profile[request.resolution ?? "1080p"] ?? profile;
  const context = makeContext(products, priceOf);
  const steps = [];
  const at = (index) => {
    if (index < range.from || index > range.to) return null;
    steps[index] ??= (() => { const parts = assemble(context, profile.ladder[index], owned, preferences); return parts ? { index, target: profile.ladder[index], parts, total: sum(context, parts, owned), label: label(parts) } : { index }; })();
    return steps[index].parts ? steps[index] : null;
  };
  const all = () => Array.from({ length: range.to - range.from + 1 }, (_, i) => at(range.from + i)).filter(Boolean);
  return (budget) => {
    request.budget = budget;
    let chosen;
    if (request.budget) {
      const priced = all();
      chosen = priced.findLast((row) => row.total <= request.budget) ?? priced.reduce((low, row) => (!low || row.total < low.total ? row : low), null);
    } else {
      chosen = at(range.start) ?? all()[0];
    }
    if (!chosen) return { ok: false, reason: Object.keys(owned).length ? "conflict" : "none" };
    const compatibility = checkBuild(chosen.parts);
    if (compatibility.status === "incompatible") return { ok: false, reason: "conflict" };
    const differs = (row) => row && row.label !== chosen.label && row.total !== chosen.total;
    const cheaper = all().filter((row) => row.index < chosen.index && row.total < chosen.total * 0.96 && differs(row)).at(-1) ?? null;
    const stronger = all().find((row) => row.index > chosen.index && row.total > chosen.total && differs(row)) ?? null;
    const over = Boolean(request.budget) && chosen.total > request.budget;
    const { gpu, memory, motherboard } = chosen.parts;
    const free = (specValue(motherboard, "dimmSlots") ?? 0) - (specValue(memory, "modules") ?? Infinity);
    const tradeoffs = [
      gpu && !owned.gpu && request.use === "gaming" && { key: "gpu", share: Math.round((priceOf(gpu) / chosen.total) * 100) },
      !gpu && { key: "nogpu" },
      ["content", "workstation"].includes(request.use) && { key: "work" },
      free > 0 && !owned.memory && { key: "memory", amount: specValue(memory, "capacityGb"), slots: free },
      request.budget && stronger && !over && { key: "lower", name: chosen.label, next: stronger.label, amount: stronger.total },
    ].filter(Boolean);
    return { ok: true, parts: chosen.parts, known: chosen.total, label: chosen.label, compatibility, cheaper, stronger, tradeoffs, budget: !request.budget ? "none" : over ? "over" : "within" };
  };
}

const distinctModels = (products) => {
  const seen = new Set();
  return products.filter((product) => !seen.has(product.modelId) && seen.add(product.modelId));
};
const PHONE_ORDER = {
  camera: (phone) => (specValue(phone, "opticalZoom") ?? 0) * 100 + (specValue(phone, "rearCameras") ?? 0) * 10,
  battery: (phone) => (specValue(phone, "videoHours") ?? 0) * 100 + (specValue(phone, "batteryMah") ?? 0) / 100,
  small: (phone) => -(specValue(phone, "sizeIn") ?? 99) * 100 - (specValue(phone, "weightG") ?? 999) / 100,
  large: (phone) => specValue(phone, "sizeIn") ?? 0,
};
const REASONS = { camera: ["rearCameras", "opticalZoom", "cameraMp"], battery: ["videoHours", "batteryMah"], small: ["sizeIn", "weightG"], large: ["sizeIn", "resolution"] };
const PICKS = 6;
// Without a stated priority: the most the budget buys, or the middle of the range when there is no budget.
const byPrice = (budget, priceOf) => (budget ? (a, b) => priceOf(b) - priceOf(a) : (a, b) => priceOf(a) - priceOf(b));

// all: what suits, in order. suitable: how many that is, and the cheapest of them, because the picks are only the first few.
function finish(all, keys, request, priceOf) {
  const rows = distinctModels(all).slice(0, PICKS);
  const suitable = { all, count: all.length, cheapest: all.reduce((low, product) => (!low || priceOf(product) < priceOf(low) ? product : low), null) };
  return { suitable, ok: rows.length > 0, picks: rows.map((product) => ({ product, reasons: keys.filter((key) => product.specs[key]).slice(0, 3) })), budget: request.budget ? "within" : "none" };
}

// Battery figures from different makers are measured differently, so iPhone and Android are never ranked together by battery.
export function recommendPhones(request, { products, priceOf = () => null }) {
  if (request.priority === "battery" && !request.os) return { ok: false, reason: "os" };
  const pool = products.filter((phone) => phone.category === "phone" && priceOf(phone) !== null && (!request.os || specValue(phone, "os") === request.os) && specValue(phone, "os") && specValue(phone, "foldable") !== true && (!request.budget || priceOf(phone) <= request.budget));
  const rank = PHONE_ORDER[request.priority];
  const known = rank ? pool.filter((phone) => REASONS[request.priority].some((key) => phone.specs[key])) : pool;
  const order = byPrice(request.budget, priceOf);
  return finish([...known].sort((a, b) => (rank ? rank(b) - rank(a) : 0) || order(a, b)), REASONS[request.priority] ?? ["sizeIn", "ramGb", "batteryMah", "sim"], request, priceOf);
}

export function recommendLaptops(request, { products, priceOf = () => null }) {
  const wantsGpu = ["gaming", "content", "workstation"].includes(request.use);
  const gpuOf = (laptop) => specValue(laptop, "gpuOptions") ?? (specValue(laptop, "graphics") === "integrated" ? undefined : specValue(laptop, "graphics"));
  // At least 16 GB of memory, where the memory is known. A machine whose memory we do not know is not suggested.
  const pool = products.filter((laptop) => laptop.category === "laptop" && priceOf(laptop) !== null && (!request.os || specValue(laptop, "os") === request.os) && (specValue(laptop, "ramGb") ?? 0) >= 16 && (!wantsGpu || gpuOf(laptop) || (request.use === "content" && specValue(laptop, "os") === "macOS")) && (!request.budget || priceOf(laptop) <= request.budget));
  return finish([...pool].sort(byPrice(request.budget, priceOf)), wantsGpu ? ["gpuOptions", "graphics", "cpu", "ramGb"] : ["cpu", "ramGb", "storageGb", "weightKg"], request, priceOf);
}

const TABLET_REASONS = { small: ["sizeIn", "weightG"], large: ["sizeIn", "resolution"] };
export function recommendTablets(request, { products, priceOf = () => null }) {
  const pool = products.filter((tablet) => tablet.category === "tablet" && priceOf(tablet) !== null && (!request.os || specValue(tablet, "os") === request.os) && specValue(tablet, "sizeIn") !== undefined && specValue(tablet, "storageGb") !== undefined && (!request.budget || priceOf(tablet) <= request.budget));
  const side = { small: 1, large: -1 }[request.priority] ?? 0;
  return finish([...pool].sort((a, b) => side * (specValue(a, "sizeIn") - specValue(b, "sizeIn")) || byPrice(request.budget, priceOf)(a, b)), TABLET_REASONS[request.priority] ?? ["sizeIn", "storageGb", "ramGb"], request, priceOf);
}

const LINES = { "1080p": 1080, "1440p": 1440, "4k": 2160 };
// What each use asks of a monitor. The facts decide: nothing here is a measurement of picture quality.
const MONITOR_FIT = {
  office: ({ size, hz, panel }) => size >= 22 && size <= 32 && hz <= 120 && panel !== "TN",
  study: ({ size, panel }) => size >= 22 && size <= 28 && panel !== "TN",
  gaming: ({ hz, size }) => hz >= 144 && size >= 23,
  content: ({ lines, panel, size }) => lines >= 1440 && /IPS|OLED/.test(panel ?? "") && size >= 24,
  workstation: ({ lines, size }) => lines >= 1440 && size >= 27,
};
export function recommendMonitors(request, { products, priceOf = () => null }) {
  const facts = (monitor) => ({ size: specValue(monitor, "sizeIn"), hz: specValue(monitor, "refreshHz") ?? 60, panel: specValue(monitor, "panel"), lines: Number(String(specValue(monitor, "resolution") ?? "").split("x")[1]) });
  const wanted = LINES[request.resolution];
  const pool = products.filter((monitor) => {
    if (monitor.category !== "monitor" || priceOf(monitor) === null || specValue(monitor, "portable") === true || (request.budget && priceOf(monitor) > request.budget)) return false;
    const known = facts(monitor);
    return known.size && known.lines && (!wanted || known.lines === wanted) && (MONITOR_FIT[request.use] ?? (() => true))(known);
  });
  // A sharper screen first when there is a budget, then a faster one for games. Without a budget, the cheapest that fits.
  const value = (monitor) => (request.budget ? facts(monitor).lines * 1000 + (request.use === "gaming" ? facts(monitor).hz : 0) : 0);
  return finish([...pool].sort((a, b) => value(b) - value(a) || priceOf(a) - priceOf(b)), request.use === "gaming" ? ["resolution", "refreshHz", "sizeIn"] : ["sizeIn", "resolution", "panel"], request, priceOf);
}

// platform: { socket, memoryType, psuW, maxGpuLengthMm, connectors } as the visitor describes the computer they have.
export function upgradeOptions(kind, platform, products, priceOf = () => 0) {
  if (kind === "cpu") {
    const all = products.filter((product) => product.category === "cpu" && product.lifecycle !== "discontinued");
    const same = all.filter((cpu) => specValue(cpu, "socket") === platform.socket).sort((a, b) => (specValue(b, "cores") ?? 0) - (specValue(a, "cores") ?? 0) || a.name.localeCompare(b.name));
    return { same, needsPlatform: same.length === 0 };
  }
  const rows = products.filter((product) => product.category === "gpu").map((gpu) => {
    const blockers = [];
    const open = [];
    const test = (key, limit, fits, name) => {
      const value = specValue(gpu, key);
      if (!limit || value === undefined) open.push(name);
      else if (!fits(value, limit)) blockers.push(name);
      else if (!isVerified(gpu.specs[key])) open.push(name);
    };
    test("recommendedPsuW", platform.psuW, (need, have) => need <= have, "psu");
    test("lengthMm", platform.maxGpuLengthMm, (need, have) => need <= have, "length");
    return { product: gpu, blockers, open };
  });
  const order = (row) => GPUS.findLastIndex((chips) => chips.includes(specValue(row.product, "chip")));
  return { fits: rows.filter((row) => !row.blockers.length && order(row) >= 0).sort((a, b) => a.open.length - b.open.length || order(b) - order(a)), blocked: rows.filter((row) => row.blockers.length).length };
}
