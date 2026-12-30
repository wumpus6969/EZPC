// Deterministic compatibility rules.
//
// Each check returns one of:
//   compatible    every fact used was verified against a manufacturer source and matches
//   incompatible  the known facts conflict
//   unverified    the known facts match, but at least one was not verified
//   missing       a fact needed for the rule is not in the catalogue
//
// Missing data never becomes a positive result.
import { t } from "./i18n.js";
import { isVerified } from "./store-core.js";

export const REQUIRED = ["cpu", "motherboard", "memory", "storage", "psu", "case", "cooler"];
export const POWER_HEADROOM = 1.3; // EZPC engineering margin, not a manufacturer figure.
const BOARD_SIZE = ["Mini-ITX", "Micro-ATX", "ATX", "E-ATX"];

const isKnown = (spec) => spec !== undefined && spec !== null && spec.value !== null && spec.value !== undefined && spec.value !== "";
const spec = (part, name) => part?.specs?.[name];

// facts: { name: [part category, spec] }. The names are used by the test and in "missing" messages.
function rule(id, facts, test) {
  const label = t(`check.${id}`);
  const absent = Object.entries(facts).filter(([, [, fact]]) => !isKnown(fact));
  if (absent.length) return { id, label, status: "missing", message: t("compat.missing", { facts: absent.map(([, [category]]) => t(`cat.${category}.one`)).filter((name, index, all) => all.indexOf(name) === index).join(", ") }) };
  const { ok, message, action } = test(Object.fromEntries(Object.entries(facts).map(([name, [, fact]]) => [name, fact.value])));
  if (!ok) return { id, label, status: "incompatible", message, action };
  const verified = Object.values(facts).every(([, fact]) => isVerified(fact));
  return { id, label, status: ok === "unsure" || !verified ? "unverified" : "compatible", message, action };
}

function cpuBoard(cpu, board) {
  const socket = rule("cpu-socket", { a: ["cpu", spec(cpu, "socket")], b: ["motherboard", spec(board, "socket")] }, ({ a, b }) => ({ ok: a === b, message: a === b ? t("compat.socket.ok", { a }) : t("compat.socket.bad", { a, b }) }));
  if (socket.status === "incompatible") return [socket];
  const list = spec(board, "supportedCpus");
  const families = spec(board, "supportedFamilies");
  if (isKnown(list)) {
    return [socket, rule("cpu-bios", { list: ["motherboard", list] }, ({ list: supported }) => {
      if (!(cpu.id in supported)) return isKnown(families) ? familyCheck(cpu, families.value) : { ok: false, message: t("compat.bios.unlisted") };
      const bios = supported[cpu.id];
      return bios ? { ok: true, message: t("compat.bios.from", { bios }), action: t("action.bios", { bios }) } : { ok: true, message: t("compat.bios.all") };
    })];
  }
  if (!isKnown(families)) return [socket, platformCheck(cpu, board)];
  return [socket, rule("cpu-bios", { families: ["motherboard", families], family: ["cpu", spec(cpu, "family")] }, (facts) => familyCheck(cpu, facts.families))];
}

// When neither the board's list nor its maker's families are known, the platform itself still says something: some
// chipsets came out before a processor family and need newer firmware, and some never got support although the
// socket is the same. "Ready" is never proof for one board, so the answer stays "unverified".
const PLATFORM = [
  { ready: /^(B840|B850|X870E?)$/, update: /^(A620|B650E?|X670E?)$/, families: ["Ryzen 8000", "Ryzen 9000"] },
  { ready: /^(A620|B650E?|X670E?|B840|B850|X870E?)$/, families: ["Ryzen 7000"] },
  { update: /^(A520|B550|X570|B450|X470)$/, families: ["Ryzen 5000"] },
  { ready: /^(H610|B660|H670|Z690|B760|H770|Z790)$/, families: ["Intel Core 12th Gen"] },
  { ready: /^(B760|H770|Z790)$/, update: /^(H610|B660|H670|Z690)$/, families: ["Intel Core 13th Gen"] },
  { update: /^(H610|B660|H670|Z690|B760|H770|Z790)$/, families: ["Intel Core 14th Gen"] },
  { ready: /^(H810|B860|Z890|W880|Q870)$/, families: ["Intel Core Ultra 200"] },
  { ready: /^(H510|B560|H570|Z590)$/, update: /^(H470|Z490)$/, never: /^(H410|B460)$/, families: ["Intel Core 11th Gen"] },
  { ready: /^(H410|B460|H470|Z490|H510|B560|H570|Z590)$/, families: ["Intel Core 10th Gen"] },
  { ready: /^(H310|B360|B365|H370|Z370|Z390)$/, never: /^([HBZQ](1[1-7]0|2[57]0))$/, families: ["Intel Core 8th Gen", "Intel Core 9th Gen"] },
  { ready: /^([HBZQ](1[1-7]0|2[57]0))$/, never: /^(H310|B360|B365|H370|Z370|Z390)$/, families: ["Intel Core 6th Gen", "Intel Core 7th Gen"] },
];
function platformCheck(cpu, board) {
  const facts = { family: ["cpu", spec(cpu, "family")], chipset: ["motherboard", spec(board, "chipset")] };
  const row = PLATFORM.find(({ families }) => families.includes(facts.family[1]?.value));
  const kind = row && ["never", "ready", "update"].find((name) => row[name]?.test(facts.chipset[1]?.value ?? ""));
  if (!kind) return rule("cpu-bios", { families: ["motherboard", null] });
  return rule("cpu-bios", facts, (values) => ({ ok: kind === "never" ? false : "unsure", message: t(`compat.platform.${kind}`, values), action: kind === "never" ? undefined : t("action.biosUnknown") }));
}

function familyCheck(cpu, families) {
  const family = spec(cpu, "family")?.value;
  return families.includes(family) ? { ok: "unsure", message: t("compat.bios.family", { family }), action: t("action.biosUnknown") } : { ok: false, message: t("compat.bios.unlisted") };
}

function memoryBoard(memory, board) {
  return [
    rule("memory-type", { a: ["memory", spec(memory, "memoryType")], b: ["motherboard", spec(board, "memoryType")] }, ({ a, b }) => ({ ok: a === b, message: a === b ? t("compat.memory.ok", { a }) : t("compat.memory.bad", { a, b }) })),
    rule("memory-slots", { a: ["memory", spec(memory, "modules")], b: ["motherboard", spec(board, "dimmSlots")] }, ({ a, b }) => ({ ok: a <= b, message: t("compat.memory.slots", { a, b }) })),
    rule("memory-capacity", { a: ["memory", spec(memory, "capacityGb")], b: ["motherboard", spec(board, "maxMemoryGb")] }, ({ a, b }) => ({ ok: a <= b, message: t("compat.memory.capacity", { a, b }) })),
  ];
}

function boardCase(board, chassis) {
  return rule("board-case", { size: ["motherboard", spec(board, "formFactor")], list: ["case", spec(chassis, "motherboardFormFactors")] }, ({ size, list }) => {
    if (list.includes(size)) return { ok: true, message: t("compat.board.ok", { size }) };
    const largest = Math.max(...list.map((item) => BOARD_SIZE.indexOf(item)));
    if (BOARD_SIZE.indexOf(size) > largest) return { ok: false, message: t("compat.board.bad", { size, largest: BOARD_SIZE[largest] }) };
    return { ok: "unsure", message: t("compat.board.unsure", { size }) };
  });
}

function gpuCase(gpu, chassis) {
  return [
    rule("gpu-length", { a: ["gpu", spec(gpu, "lengthMm")], b: ["case", spec(chassis, "maxGpuLengthMm")] }, ({ a, b }) => ({ ok: a <= b, message: t(a <= b ? "compat.gpu.length" : "compat.gpu.long", { a, b }) })),
    rule("gpu-slots", { a: ["gpu", spec(gpu, "slots")], b: ["case", spec(chassis, "expansionSlots")] }, ({ a, b }) => ({ ok: Math.ceil(a) <= b, message: t("compat.gpu.slots", { a, b }) })),
  ];
}

function cooling({ cpu, cooler, case: chassis, memory }) {
  const checks = [];
  if (cpu) {
    checks.push(rule("cooler-socket", { a: ["cpu", spec(cpu, "socket")], list: ["cooler", spec(cooler, "sockets")] }, ({ a, list }) => ({ ok: list.includes(a), message: t(list.includes(a) ? "compat.cooler.ok" : "compat.cooler.bad", { a }) })));
    const heat = isKnown(spec(cpu, "maxPowerW")) ? spec(cpu, "maxPowerW") : spec(cpu, "basePowerW");
    checks.push(rule("cooler-thermal", { a: ["cpu", heat], b: ["cooler", spec(cooler, "ratedW")] }, ({ a, b }) => {
      if (a <= b) return { ok: true, message: t("compat.cooler.watts", { a, b }) };
      const base = spec(cpu, "basePowerW")?.value;
      return base && base <= b ? { ok: "unsure", message: t("compat.cooler.peak", { a, b, base }), action: t("action.cooler") } : { ok: false, message: t("compat.cooler.weak", { a, b }) };
    }));
  }
  if (chassis) {
    checks.push(spec(cooler, "type")?.value === "liquid"
      ? isKnown(spec(chassis, "radiatorSizesMm")) || !isKnown(spec(chassis, "radiatorMaxMm")) ? rule("cooler-radiator", { a: ["cooler", spec(cooler, "radiatorMm")], list: ["case", spec(chassis, "radiatorSizesMm")] }, ({ a, list }) => ({ ok: list.includes(a), message: t(list.includes(a) ? "compat.radiator.ok" : "compat.radiator.bad", { a, list: list.join(", ") }) }))
        // Only the largest size is known. A smaller one usually fits, but 120 mm and 140 mm mounts differ.
        : rule("cooler-radiator", { a: ["cooler", spec(cooler, "radiatorMm")], b: ["case", spec(chassis, "radiatorMaxMm")] }, ({ a, b }) => ({ ok: a > b ? false : a === b ? true : "unsure", message: a > b ? t("compat.radiator.bad", { a, list: b }) : t("compat.radiator.ok", { a }) }))
      : rule("cooler-height", { a: ["cooler", spec(cooler, "heightMm")], b: ["case", spec(chassis, "maxCoolerHeightMm")] }, ({ a, b }) => ({ ok: a <= b, message: t(a <= b ? "compat.cooler.height" : "compat.cooler.tall", { a, b }) })));
  }
  if (memory && spec(cooler, "type")?.value === "air") {
    checks.push(rule("cooler-memory", { a: ["memory", spec(memory, "heightMm")], b: ["cooler", spec(cooler, "maxMemoryHeightMm")] }, ({ a, b }) => ({ ok: a <= b, message: t("compat.cooler.memory", { a, b }) })));
  }
  return checks;
}

function power({ cpu, gpu, psu, case: chassis }) {
  const checks = [];
  const rating = spec(psu, "wattageW");
  const heat = isKnown(spec(cpu, "maxPowerW")) ? spec(cpu, "maxPowerW") : spec(cpu, "basePowerW");
  // Without the card's own power figure, the card maker's supply recommendation below is the check.
  if (cpu && (!gpu || isKnown(spec(gpu, "chipPowerW")))) {
    checks.push(rule("psu-load", { a: ["cpu", heat], ...(gpu ? { g: ["gpu", spec(gpu, "chipPowerW")] } : {}), b: ["psu", rating] }, ({ a, g = 0, b }) => {
      const load = a + g;
      if (b < load) return { ok: false, message: t("compat.psu.small", { load, b }) };
      if (b < load * POWER_HEADROOM) return { ok: "unsure", message: t("compat.psu.margin", { load, b }), action: t("action.psu") };
      return { ok: true, message: t("compat.psu.ok", { load, b }) };
    }));
  }
  if (gpu) {
    checks.push(
      rule("psu-gpu-recommendation", { a: ["gpu", spec(gpu, "recommendedPsuW")], b: ["psu", rating] }, ({ a, b }) => ({ ok: b >= a, message: t(b >= a ? "compat.psu.recommended" : "compat.psu.below", { a, b }) })),
      rule("psu-connectors", { need: ["gpu", spec(gpu, "powerConnectors")], have: ["psu", spec(psu, "gpuConnectors")] }, ({ need, have }) => {
        const lacking = Object.entries(need).filter(([type, count]) => (have[type] ?? 0) < count);
        return { ok: !lacking.length, message: lacking.length ? t("compat.psu.connectors", { list: lacking.map(([type, count]) => `${count} × ${type}`).join(", ") }) : t("compat.psu.connected") };
      }),
    );
  }
  if (chassis) checks.push(rule("psu-case", { a: ["psu", spec(psu, "formFactor")], list: ["case", spec(chassis, "psuFormFactors")] }, ({ a, list }) => ({ ok: list.includes(a), message: t(list.includes(a) ? "compat.psu.size" : "compat.psu.wrongSize", { a, list: list.join(", ") }) })));
  return checks;
}

function storageBoard(storage, board) {
  if (spec(storage, "placement")?.value === "external") return [{ id: "storage", label: t("check.storage"), status: "incompatible", message: t("compat.storage.external") }];
  if (spec(storage, "interface")?.value === "SATA") return [rule("storage", { a: ["motherboard", spec(board, "sataPorts")] }, ({ a }) => ({ ok: a > 0, message: t("compat.storage.sata", { a }) }))];
  return [rule("storage", { type: ["storage", spec(storage, "interface")], size: ["storage", spec(storage, "m2Size")], slots: ["motherboard", spec(board, "m2Slots")] }, ({ type, size, slots }) => {
    const fit = slots.filter((slot) => slot.sizes.includes(size) && slot.interfaces.includes(type));
    return { ok: fit.length > 0, message: fit.length ? t("compat.storage.m2", { size }) : t("compat.storage.none", { size }) };
  })];
}

// A build without a graphics card needs a processor with graphics of its own.
function display(cpu) {
  return rule("display", { a: ["cpu", spec(cpu, "integratedGraphics")] }, ({ a }) => ({ ok: a === true, message: t(a ? "compat.display.ok" : "compat.display.none") }));
}

// parts: { cpu, motherboard, memory, gpu, storage, psu, case, cooler } (products or undefined)
export function checkBuild(parts) {
  const { cpu, motherboard, memory, gpu, storage, psu, case: chassis, cooler } = parts;
  const checks = [];
  if (cpu && motherboard) checks.push(...cpuBoard(cpu, motherboard));
  if (memory && motherboard) checks.push(...memoryBoard(memory, motherboard));
  if (motherboard && chassis) checks.push(boardCase(motherboard, chassis));
  if (gpu && chassis) checks.push(...gpuCase(gpu, chassis));
  if (storage && motherboard) checks.push(...storageBoard(storage, motherboard));
  if (psu) checks.push(...power(parts));
  if (cooler) checks.push(...cooling(parts));
  const unselected = REQUIRED.filter((category) => !parts[category]);
  if (cpu && !gpu && !unselected.length) checks.push(display(cpu));

  let status = "compatible";
  if (checks.some((check) => check.status === "incompatible")) status = "incompatible";
  else if (unselected.length) status = "incomplete";
  else if (checks.some((check) => check.status !== "compatible")) status = "not-verified";
  return { status, unselected, checks };
}

// The most useful next steps, at most three: conflicts, then missing parts, then what to confirm.
export function nextActions({ checks, unselected }, limit = 3) {
  const by = (status) => checks.filter((check) => check.status === status);
  const actions = by("incompatible").map((check) => ({ kind: "fix", id: check.id, text: check.message }));
  if (unselected.length) actions.push({ kind: "choose", id: "choose", text: t("action.choose", { list: unselected.map((category) => t(`cat.${category}.one`)).join(", ") }) });
  for (const check of checks) if (check.action && check.status !== "incompatible") actions.push({ kind: "confirm", id: check.id, text: check.action });
  const open = [...by("missing"), ...by("unverified").filter((check) => !check.action)];
  if (open.length) actions.push({ kind: "confirm", id: "open", text: t("action.open", { list: open.map((check) => check.label).filter((label, index, all) => all.indexOf(label) === index).join(", ") }) });
  return actions.slice(0, limit);
}
