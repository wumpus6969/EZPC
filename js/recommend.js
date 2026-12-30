// The deterministic recommendation engine. Same input, same answer, no model involved.
//
// The candidate lists are EZPC's own editorial order, from entry level up. They are not
// benchmark results. A candidate is used only if it is in the catalogue and has no known
// conflict with the rest of the build.
import { checkBuild } from "./compat.js";
import { isVerified, specValue } from "./store-core.js";

const GPU_LEVELS = [["RTX 3050", "RTX 5050"], ["RTX 5060", "RX 9060 XT"], ["RTX 5060 Ti", "RX 9060 XT"], ["RTX 5070", "RX 9070"], ["RTX 5070 Ti", "RX 9070 XT"], ["RTX 5080"]];
const CPU_LEVELS = {
  desk: ["intel-core-i3-14100", "intel-core-i5-14400"],
  gaming: ["amd-ryzen-5-5600", "amd-ryzen-5-7500f", "amd-ryzen-5-9600x-6-core-am5-processor", "amd-ryzen-7-9700x-8-core-am5-processor", "amd-ryzen-7-7800x3d-8-core-am5-processor", "amd-ryzen-7-9800x3d-8-core-am5-processor"],
  work: ["amd-ryzen-7-9700x-8-core-am5-processor", "amd-ryzen-9-9900x-12-core-am5-processor", "amd-ryzen-9-9950x-16-core-am5-processor"],
};
// Starting level by need. Budget, when it can be checked, only moves the level down.
const PROFILES = {
  office: { cpu: "desk", cpuLevel: 0, gpu: null, memory: 16, storage: 500 },
  study: { cpu: "desk", cpuLevel: 1, gpu: null, memory: 16, storage: 500 },
  gaming: { cpu: "gaming", memory: 32, storage: 1000, byResolution: { "1080p": { gpu: 1, cpuLevel: 1 }, "1440p": { gpu: 3, cpuLevel: 3 }, "4k": { gpu: 5, cpuLevel: 5 } } },
  content: { cpu: "work", cpuLevel: 1, gpu: 3, memory: 64, storage: 2000 },
  workstation: { cpu: "work", cpuLevel: 2, gpu: 4, memory: 64, storage: 2000 },
};
// A budget below this is planned one step lower. EZPC planning rule, not a price.
const LOW_BUDGET = { office: 2500, study: 2500, gaming: { "1080p": 4500, "1440p": 8000, "4k": 13000 }, content: 10000, workstation: 15000 };
// How a budget is split for planning. EZPC guidance, not prices.
export const SHARES = {
  desk: { cpu: 0.22, motherboard: 0.18, memory: 0.18, storage: 0.13, psu: 0.11, case: 0.11, cooler: 0.07 },
  gaming: { gpu: 0.38, cpu: 0.17, motherboard: 0.11, memory: 0.13, storage: 0.07, psu: 0.07, case: 0.05, cooler: 0.02 },
  work: { gpu: 0.27, cpu: 0.21, motherboard: 0.12, memory: 0.18, storage: 0.09, psu: 0.06, case: 0.04, cooler: 0.03 },
};
const STATUS_COST = { compatible: 0, unverified: 1, missing: 2, incompatible: Infinity };

function plan({ use, resolution, budget }) {
  const profile = PROFILES[use];
  const level = { cpuLevel: profile.cpuLevel, gpu: profile.gpu, ...profile.byResolution?.[resolution ?? "1080p"] };
  const threshold = typeof LOW_BUDGET[use] === "object" ? LOW_BUDGET[use][resolution ?? "1080p"] : LOW_BUDGET[use];
  const steps = budget && budget < threshold ? 1 : 0;
  return { list: profile.cpu, cpuLevel: Math.max(0, level.cpuLevel - steps), gpuLevel: level.gpu === null ? null : Math.max(0, level.gpu - steps), memory: steps ? Math.max(16, profile.memory / 2) : profile.memory, storage: steps ? Math.max(500, profile.storage / 2) : profile.storage, lowered: steps > 0 };
}

const score = (parts) => checkBuild(parts).checks.reduce((sum, check) => sum + STATUS_COST[check.status], 0);
const verifiedCount = (product) => Object.values(product.specs).filter(isVerified).length;

// Picks the option that adds the fewest open questions; a conflict is never accepted.
function choose(parts, slot, options, priceOf) {
  let best = null;
  for (const product of options) {
    const points = score({ ...parts, [slot]: product });
    if (points === Infinity) continue;
    const price = priceOf(product);
    const key = [points, price === null ? 1 : 0, price ?? 0];
    if (!best || key.some((value, index) => value < best.key[index] && key.slice(0, index).every((item, i) => item === best.key[i]))) best = { product, key };
  }
  return best?.product;
}

function assemble({ target, owned, preferences, products, priceOf }) {
  const of = (slot) => products.filter((product) => product.category === slot && product.lifecycle !== "discontinued").sort((a, b) => verifiedCount(b) - verifiedCount(a));
  const parts = { ...owned };
  const cpus = CPU_LEVELS[target.list];
  const byId = new Map(products.map((product) => [product.id, product]));
  if (!parts.cpu) {
    const wanted = [target.cpuLevel, ...cpus.keys()].map((index) => byId.get(cpus[index])).filter(Boolean);
    parts.cpu = wanted.find((cpu) => (!preferences.cpuBrand || cpu.manufacturer === preferences.cpuBrand) && score({ ...parts, cpu }) !== Infinity) ?? wanted.find((cpu) => score({ ...parts, cpu }) !== Infinity);
  }
  if (!parts.gpu && target.gpuLevel !== null) {
    const chips = GPU_LEVELS[target.gpuLevel].filter((chip) => !preferences.gpuBrand || chip.startsWith(preferences.gpuBrand === "AMD" ? "RX" : "RTX"));
    for (const chip of chips.length ? chips : GPU_LEVELS[target.gpuLevel]) {
      parts.gpu = choose(parts, "gpu", of("gpu").filter((gpu) => specValue(gpu, "chip") === chip && isVerified(gpu.specs.lengthMm)), priceOf);
      if (parts.gpu) break;
    }
  }
  const near = (key, value) => (a, b) => Math.abs((specValue(a, key) ?? 1e9) - value) - Math.abs((specValue(b, key) ?? 1e9) - value);
  const only = (list, key, value) => { const exact = list.filter((product) => specValue(product, key) === value); return exact.length ? exact : list.sort(near(key, value)); };
  if (!parts.motherboard) parts.motherboard = choose(parts, "motherboard", of("motherboard").filter((board) => preferences.size !== "small" || specValue(board, "formFactor") !== "ATX"), priceOf);
  if (!parts.memory) parts.memory = choose(parts, "memory", only(of("memory").filter((memory) => !parts.motherboard || specValue(memory, "memoryType") === specValue(parts.motherboard, "memoryType")), "capacityGb", target.memory), priceOf);
  if (!parts.storage) parts.storage = choose(parts, "storage", of("storage").filter((drive) => specValue(drive, "placement") === "M.2").sort(near("capacityGb", target.storage)).filter((drive, _, all) => specValue(drive, "capacityGb") === specValue(all[0], "capacityGb")), priceOf);
  if (!parts.case) parts.case = choose(parts, "case", of("case"), priceOf);
  if (!parts.psu) {
    const need = Math.max(specValue(parts.gpu, "recommendedPsuW") ?? 0, 550);
    const fits = of("psu").filter((psu) => specValue(psu, "wattageW") >= need).sort((a, b) => specValue(a, "wattageW") - specValue(b, "wattageW"));
    parts.psu = choose(parts, "psu", fits, priceOf);
  }
  if (!parts.cooler) parts.cooler = choose(parts, "cooler", of("cooler").sort((a, b) => (specValue(a, "ratedW") ?? 1e4) - (specValue(b, "ratedW") ?? 1e4)), priceOf);
  return Object.fromEntries(Object.entries(parts).filter(([, product]) => product));
}

// request: { use, resolution, budget }; owned: { cpu: product, ... }; priceOf(product) → ILS or null
export function recommendBuild(request, { products, owned = {}, preferences = {}, priceOf = () => null }) {
  if (!PROFILES[request.use]) return { ok: false, reason: "use" };
  const target = plan(request);
  const toBuy = (parts) => Object.entries(parts).filter(([slot]) => !owned[slot]).map(([, product]) => product);
  let result;
  for (;;) {
    const parts = assemble({ target, owned, preferences, products, priceOf });
    const prices = toBuy(parts).map(priceOf);
    const known = prices.reduce((sum, price) => sum + (price ?? 0), 0);
    const complete = prices.every((price) => price !== null);
    result = { ok: true, parts, target, known, complete, compatibility: checkBuild(parts), lowered: target.lowered };
    // Known prices already above the budget: step down and try again.
    if (!request.budget || known <= request.budget) break;
    if ((target.gpuLevel ?? 0) === 0 && target.cpuLevel === 0 && target.memory === 16) break;
    if (target.gpuLevel) target.gpuLevel -= 1;
    else if (target.cpuLevel) target.cpuLevel -= 1;
    else target.memory = 16;
    target.lowered = true;
  }
  result.budget = !request.budget ? "none" : result.known > request.budget ? "over" : result.complete ? "within" : "unverified";
  if (result.compatibility.status === "incompatible") return { ok: false, reason: "conflict", ...result };
  result.shares = request.budget ? Object.fromEntries(Object.entries(SHARES[target.list]).filter(([slot]) => !owned[slot]).map(([slot, share], _, all) => [slot, Math.round((request.budget * share) / all.reduce((sum, [, value]) => sum + value, 0) / 10) * 10])) : null;
  return result;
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

// Battery figures from different makers are measured differently, so iPhone and Android are never ranked together by battery.
export function recommendPhones(request, { products, priceOf = () => null }) {
  const priced = products.filter((phone) => phone.category === "phone" && (!request.os || specValue(phone, "os") === request.os) && specValue(phone, "foldable") !== true);
  const mixed = request.priority === "battery" && !request.os;
  if (mixed) return { ok: false, reason: "os" };
  const within = priced.filter((phone) => { const price = priceOf(phone); return !request.budget || price === null || price <= request.budget; });
  const rank = PHONE_ORDER[request.priority] ?? ((phone) => (specValue(phone, "refreshHz") ?? 0) * 10 + (specValue(phone, "rearCameras") ?? 0));
  const picks = distinctModels([...within].sort((a, b) => rank(b) - rank(a) || a.specs.storageGb.value - b.specs.storageGb.value)).slice(0, 3);
  return { ok: picks.length > 0, picks: picks.map((product) => ({ product, reasons: (REASONS[request.priority] ?? ["sizeIn", "refreshHz", "sim"]).filter((key) => product.specs[key]) })), budget: !request.budget ? "none" : picks.every((phone) => priceOf(phone) !== null) ? "within" : "unverified" };
}

export function recommendLaptops(request, { products, priceOf = () => null }) {
  const wantsGpu = ["gaming", "content", "workstation"].includes(request.use);
  const pool = products.filter((laptop) => laptop.category === "laptop" && (!request.os || specValue(laptop, "os") === request.os) && (!wantsGpu || specValue(laptop, "gpuOptions")) && (wantsGpu || !specValue(laptop, "gpuOptions")));
  const within = pool.filter((laptop) => { const price = priceOf(laptop); return !request.budget || price === null || price <= request.budget; });
  // Study and office: at least 16 GB of memory first, then the lighter machine.
  const memory = (laptop) => (specValue(laptop, "ramGb") ?? Math.max(0, ...(specValue(laptop, "ramOptionsGb") ?? []))) >= 16;
  const picks = distinctModels([...within].sort((a, b) => memory(b) - memory(a) || (specValue(a, "weightKg") ?? 9) - (specValue(b, "weightKg") ?? 9))).slice(0, 3);
  const keys = wantsGpu ? ["gpuOptions", "resolutionOptions", "ramOptionsGb"] : ["weightKg", "ramGb", "ramOptionsGb", "videoHours", "sizeIn"];
  return { ok: picks.length > 0, picks: picks.map((product) => ({ product, reasons: keys.filter((key) => product.specs[key]).slice(0, 3) })), budget: !request.budget ? "none" : picks.every((laptop) => priceOf(laptop) !== null) ? "within" : "unverified" };
}

// platform: { socket, memoryType, psuW, maxGpuLengthMm, connectors } as the visitor describes the computer they have.
export function upgradeOptions(kind, platform, products) {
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
  const order = (row) => GPU_LEVELS.findLastIndex((chips) => chips.includes(specValue(row.product, "chip")));
  return { fits: rows.filter((row) => !row.blockers.length && order(row) >= 0).sort((a, b) => a.open.length - b.open.length || order(b) - order(a)), blocked: rows.filter((row) => row.blockers.length).length };
}
