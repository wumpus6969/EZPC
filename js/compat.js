// Deterministic compatibility rules.
//
// Each check returns one of:
//   compatible    every fact used was verified against a manufacturer source and matches
//   incompatible  the known facts conflict
//   unverified    the known facts match, but at least one was not verified
//   missing       a fact needed for the rule is not in the catalog
//
// Missing data never becomes a positive result.
export const REQUIRED = ["CPU", "Motherboard", "Memory", "Storage", "PSU", "Case"];
export const POWER_HEADROOM = 1.3; // EZPC engineering margin, not a manufacturer figure.
const BOARD_SIZE = ["Mini-ITX", "Micro-ATX", "ATX", "E-ATX"];

const isKnown = (spec) => spec !== undefined && spec !== null && spec.value !== null && spec.value !== undefined && spec.value !== "";
const isVerified = (spec) => Boolean(spec.verifiedOn && /^https:\/\//.test(spec.source ?? ""));

function rule(id, label, facts, test) {
  const absent = Object.entries(facts).filter(([, spec]) => !isKnown(spec)).map(([name]) => name);
  if (absent.length) return { id, label, status: "missing", message: `Not checked. Missing: ${absent.join(", ")}.` };
  const values = Object.fromEntries(Object.entries(facts).map(([name, spec]) => [name, spec.value]));
  const { ok, message } = test(values);
  if (!ok) return { id, label, status: "incompatible", message };
  if (ok === "unsure" || !Object.values(facts).every(isVerified)) {
    return { id, label, status: "unverified", message: `${message} Confirm with the manufacturer before buying.` };
  }
  return { id, label, status: "compatible", message };
}

const spec = (part, name) => part?.specs?.[name];

function cpuBoard(cpu, board) {
  const checks = [
    rule("cpu-socket", "CPU socket", { "CPU socket": spec(cpu, "socket"), "motherboard socket": spec(board, "socket") }, (v) => ({
      ok: v["CPU socket"] === v["motherboard socket"],
      message: v["CPU socket"] === v["motherboard socket"]
        ? `Both use ${v["CPU socket"]}.`
        : `The CPU uses ${v["CPU socket"]} but the motherboard uses ${v["motherboard socket"]}.`,
    })),
  ];
  // supportedCpus maps a CPU catalog id to the first BIOS version that supports it.
  if (checks[0].status !== "incompatible") {
    checks.push(rule("cpu-bios", "CPU support and BIOS version", { "motherboard CPU support list": spec(board, "supportedCpus") }, (v) => {
      const bios = v["motherboard CPU support list"][cpu.id];
      return bios
        ? { ok: true, message: `Supported from BIOS ${bios}. Check which version the board ships with.` }
        : { ok: false, message: "This CPU is not on the motherboard's CPU support list." };
    }));
  }
  return checks;
}

function memoryBoard(memory, board) {
  const checks = [
    rule("memory-type", "Memory type", { "memory type": spec(memory, "memoryType"), "motherboard memory type": spec(board, "memoryType") }, (v) => ({
      ok: v["memory type"] === v["motherboard memory type"],
      message: v["memory type"] === v["motherboard memory type"]
        ? `Both use ${v["memory type"]}.`
        : `The kit is ${v["memory type"]} but the motherboard takes ${v["motherboard memory type"]}.`,
    })),
    rule("memory-slots", "Memory slots", { "number of modules": spec(memory, "modules"), "number of memory slots": spec(board, "dimmSlots") }, (v) => ({
      ok: v["number of modules"] <= v["number of memory slots"],
      message: `${v["number of modules"]} modules for ${v["number of memory slots"]} slots.`,
    })),
    rule("memory-capacity", "Memory capacity", { "kit capacity": spec(memory, "capacityGb"), "maximum motherboard memory": spec(board, "maxMemoryGb") }, (v) => ({
      ok: v["kit capacity"] <= v["maximum motherboard memory"],
      message: `${v["kit capacity"]} GB kit, board maximum ${v["maximum motherboard memory"]} GB.`,
    })),
  ];
  return checks;
}

function boardCase(board, chassis) {
  return rule("board-case", "Motherboard size", { "motherboard form factor": spec(board, "formFactor"), "case motherboard support": spec(chassis, "motherboardFormFactors") }, (v) => {
    const size = v["motherboard form factor"];
    const list = v["case motherboard support"];
    if (list.includes(size)) return { ok: true, message: `The case lists ${size} support.` };
    const largest = Math.max(...list.map((item) => BOARD_SIZE.indexOf(item)));
    if (BOARD_SIZE.indexOf(size) > largest) return { ok: false, message: `The motherboard is ${size} but the largest size listed for the case is ${BOARD_SIZE[largest]}.` };
    return { ok: "unsure", message: `The case does not list ${size} explicitly, although it lists a larger size.` };
  });
}

function gpuCase(gpu, chassis) {
  return [
    rule("gpu-length", "Graphics card length", { "graphics card length": spec(gpu, "lengthMm"), "case graphics card clearance": spec(chassis, "maxGpuLengthMm") }, (v) => ({
      ok: v["graphics card length"] <= v["case graphics card clearance"],
      message: `Card ${v["graphics card length"]} mm, clearance ${v["case graphics card clearance"]} mm.`,
    })),
    rule("gpu-height", "Graphics card height", { "graphics card height": spec(gpu, "heightMm"), "case card height clearance": spec(chassis, "maxGpuHeightMm") }, (v) => ({
      ok: v["graphics card height"] <= v["case card height clearance"],
      message: `Card ${v["graphics card height"]} mm, clearance ${v["case card height clearance"]} mm.`,
    })),
    rule("gpu-slots", "Expansion slots", { "graphics card slot width": spec(gpu, "slots"), "case expansion slots": spec(chassis, "expansionSlots") }, (v) => ({
      ok: Math.ceil(v["graphics card slot width"]) <= v["case expansion slots"],
      message: `Card takes ${v["graphics card slot width"]} slots, the case has ${v["case expansion slots"]}.`,
    })),
  ];
}

function cooling({ CPU, Cooler, Case, Memory }) {
  if (!Cooler) {
    return [{ id: "cooler", label: "CPU cooler", status: "missing", message: "Not checked. EZPC does not list CPU coolers yet. Choose one that fits the CPU socket and the case." }];
  }
  const checks = [];
  if (CPU) {
    checks.push(
      rule("cooler-socket", "Cooler mounting", { "CPU socket": spec(CPU, "socket"), "cooler sockets": spec(Cooler, "sockets") }, (v) => ({
        ok: v["cooler sockets"].includes(v["CPU socket"]),
        message: v["cooler sockets"].includes(v["CPU socket"]) ? `The cooler supports ${v["CPU socket"]}.` : `The cooler does not list ${v["CPU socket"]}.`,
      })),
      rule("cooler-thermal", "Cooling capacity", { "CPU power": spec(CPU, "tdpW"), "cooler rated capacity": spec(Cooler, "ratedW") }, (v) => ({
        ok: v["CPU power"] <= v["cooler rated capacity"],
        message: `CPU ${v["CPU power"]} W, cooler rated for ${v["cooler rated capacity"]} W.`,
      })),
    );
  }
  if (Case) {
    if (Cooler.specs.type?.value === "liquid") {
      checks.push(rule("cooler-radiator", "Radiator support", { "radiator size": spec(Cooler, "radiatorMm"), "case radiator support": spec(Case, "radiatorSizesMm") }, (v) => ({
        ok: v["case radiator support"].includes(v["radiator size"]),
        message: `${v["radiator size"]} mm radiator; the case lists ${v["case radiator support"].join(", ")} mm.`,
      })));
    } else {
      checks.push(rule("cooler-height", "Cooler height", { "cooler height": spec(Cooler, "heightMm"), "case cooler clearance": spec(Case, "maxCoolerHeightMm") }, (v) => ({
        ok: v["cooler height"] <= v["case cooler clearance"],
        message: `Cooler ${v["cooler height"]} mm, clearance ${v["case cooler clearance"]} mm.`,
      })));
    }
  }
  if (Memory && Cooler.specs.type?.value !== "liquid") {
    checks.push(rule("cooler-memory", "Memory height under the cooler", { "memory height": spec(Memory, "heightMm"), "cooler memory clearance": spec(Cooler, "maxMemoryHeightMm") }, (v) => ({
      ok: v["memory height"] <= v["cooler memory clearance"],
      message: `Memory ${v["memory height"]} mm, clearance ${v["cooler memory clearance"]} mm.`,
    })));
  }
  return checks;
}

function power({ CPU, GPU, PSU, Case }) {
  const checks = [];
  if (CPU) {
    const facts = { "CPU power": spec(CPU, "tdpW"), "power supply rating": spec(PSU, "wattageW") };
    if (GPU) facts["graphics card power"] = spec(GPU, "powerW");
    checks.push(rule("psu-load", "Power supply rating", facts, (v) => {
      const load = v["CPU power"] + (v["graphics card power"] ?? 0);
      const rating = v["power supply rating"];
      const text = `CPU${GPU ? " and graphics card" : ""}: ${load} W listed, power supply: ${rating} W.`;
      if (rating < load) return { ok: false, message: `${text} The power supply is too small.` };
      if (rating < load * POWER_HEADROOM) return { ok: "unsure", message: `${text} This is below the 30% margin EZPC uses for peaks and other parts.` };
      return { ok: true, message: text };
    }));
  }
  if (GPU) {
    checks.push(
      rule("psu-gpu-recommendation", "Graphics card maker's power supply recommendation", { "recommended power supply": spec(GPU, "recommendedPsuW"), "power supply rating": spec(PSU, "wattageW") }, (v) => ({
        ok: v["power supply rating"] >= v["recommended power supply"],
        message: `Recommended ${v["recommended power supply"]} W, selected ${v["power supply rating"]} W.`,
      })),
      rule("psu-connectors", "Power connectors", { "graphics card connectors": spec(GPU, "powerConnectors"), "power supply connectors": spec(PSU, "gpuConnectors") }, (v) => {
        const lacking = Object.entries(v["graphics card connectors"]).filter(([type, count]) => (v["power supply connectors"][type] ?? 0) < count);
        return { ok: lacking.length === 0, message: lacking.length ? `Missing connectors: ${lacking.map(([type, count]) => `${count} x ${type}`).join(", ")}.` : "The required connectors are listed." };
      }),
    );
  }
  if (Case) {
    checks.push(rule("psu-case", "Power supply size", { "power supply form factor": spec(PSU, "formFactor"), "case power supply support": spec(Case, "psuFormFactors") }, (v) => ({
      ok: v["case power supply support"].includes(v["power supply form factor"]),
      message: `Power supply ${v["power supply form factor"]}; the case lists ${v["case power supply support"].join(", ")}.`,
    })));
  }
  return checks;
}

function storageBoard(storage, board) {
  const placement = spec(storage, "placement");
  if (placement?.value === "external") {
    return [{ id: "storage", label: "Storage connection", status: "incompatible", message: "This is an external drive. Choose an internal drive for the build." }];
  }
  if (spec(storage, "interface")?.value === "SATA") {
    return [rule("storage-sata", "SATA ports", { "motherboard SATA ports": spec(board, "sataPorts") }, (v) => ({ ok: v["motherboard SATA ports"] > 0, message: `${v["motherboard SATA ports"]} SATA ports.` }))];
  }
  // m2Slots: [{ sizes: ["2280"], interfaces: ["NVMe"], sharesLanesWith: "..." }]
  return [
    rule("storage-m2", "M.2 slot", { "drive interface": spec(storage, "interface"), "drive M.2 size": spec(storage, "m2Size"), "motherboard M.2 slots": spec(board, "m2Slots") }, (v) => {
      const fit = v["motherboard M.2 slots"].filter((slot) => slot.sizes.includes(v["drive M.2 size"]) && slot.interfaces.includes(v["drive interface"]));
      if (!fit.length) return { ok: false, message: `No M.2 slot is listed for a ${v["drive M.2 size"]} ${v["drive interface"]} drive.` };
      const free = fit.find((slot) => !slot.sharesLanesWith);
      return free ? { ok: true, message: "A matching M.2 slot is listed." } : { ok: "unsure", message: `The matching M.2 slot shares lanes with ${fit[0].sharesLanesWith}.` };
    }),
  ];
}

// parts: { CPU, Motherboard, Memory, GPU, Storage, PSU, Case, Cooler } (catalog products or undefined)
export function checkBuild(parts) {
  const { CPU, Motherboard, Memory, GPU, Storage, PSU, Case } = parts;
  const checks = [];
  if (CPU && Motherboard) checks.push(...cpuBoard(CPU, Motherboard));
  if (Memory && Motherboard) checks.push(...memoryBoard(Memory, Motherboard));
  if (Motherboard && Case) checks.push(boardCase(Motherboard, Case));
  if (GPU && Case) checks.push(...gpuCase(GPU, Case));
  if (Storage && Motherboard) checks.push(...storageBoard(Storage, Motherboard));
  if (PSU) checks.push(...power(parts));
  if (CPU && (Case || parts.Cooler)) checks.push(...cooling(parts));

  const unselected = REQUIRED.filter((category) => !parts[category]);
  let status = "compatible";
  if (checks.some((check) => check.status === "incompatible")) status = "incompatible";
  else if (unselected.length) status = "incomplete";
  else if (checks.some((check) => check.status !== "compatible")) status = "not-verified";
  return { status, unselected, checks };
}
