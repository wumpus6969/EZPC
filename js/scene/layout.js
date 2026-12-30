// Where each part stands and how large it is, in millimetres. No drawing here, so it can be tested on its own.
//
// x runs from the back of the case to its front, y up, z from the motherboard tray towards the open side.
// A size comes from the product's own facts when they are known. The rest is the size its standard sets (ATX, DIMM,
// M.2) or a common size, and is reported as "typical". A drawing never decides whether parts fit: js/compat.js does.
const BOARD = { "Mini-ITX": [170, 170], "Micro-ATX": [244, 244], ATX: [244, 305], "E-ATX": [305, 305] }; // width, height
const PSU = { ATX: [150, 86, 140], SFX: [125, 63.5, 100], "SFX-L": [125, 63.5, 130] }; // z, y, x
const DRIVE = { "M.2": [80, 22, 3], '2.5"': [100, 7, 69.85], '3.5"': [146, 26.1, 101.6] };
const SLOT = 20.32;

const fact = (part, name) => part?.specs?.[name]?.value ?? null;
const largest = (list) => ["E-ATX", "ATX", "Micro-ATX", "Mini-ITX"].find((size) => list?.includes(size));

export function layout(parts) {
  const { motherboard, memory, gpu, storage, psu, case: chassis, cooler, cpu } = parts;
  const sizes = {};
  // Each measure remembers whether it was stated for this product.
  const measure = (slot, name, stated, typical) => {
    const known = Number.isFinite(stated) && stated > 0;
    (sizes[slot] ??= {})[name] = { value: known ? stated : typical, known };
    return known ? stated : typical;
  };
  const boardSize = fact(motherboard, "formFactor");
  const room = largest(fact(chassis, "motherboardFormFactors")) ?? (BOARD[boardSize] ? boardSize : "ATX");
  const [boardWidth, boardHeight] = BOARD[boardSize] ?? BOARD[room];
  const [roomWidth, roomHeight] = BOARD[room];
  const gpuRoom = measure("case", "maxGpuLengthMm", fact(chassis, "maxGpuLengthMm"), 360);
  const coolerRoom = measure("case", "maxCoolerHeightMm", fact(chassis, "maxCoolerHeightMm"), 165);
  const compact = room === "Mini-ITX";
  const floor = compact ? 12 : 100; // The power supply lies under a cover, except in a small case.
  const inside = { depth: Math.max(gpuRoom, roomWidth + 60, compact ? 330 : 0) + 30, height: floor + roomHeight + 72, width: coolerRoom + 28 };
  const top = inside.height - 66;
  const boardX = 6;
  const boardZ = 9; // Standoffs.
  const surface = boardZ + 1.6;
  const at = {};

  if (motherboard) at.motherboard = { x: boardX, y: top - boardHeight, z: boardZ, size: [boardWidth, boardHeight, 1.6] };
  measure("motherboard", "size", BOARD[boardSize] ? boardWidth : null, boardWidth);
  const socket = { x: boardX + (boardWidth === 170 ? 78 : 104), y: top - (boardWidth === 170 ? 68 : 84), z: surface };
  at.cpu = cpu && { ...socket, size: [40, 40, 7] };

  if (memory) {
    const count = Math.min(fact(memory, "modules") ?? 2, 4);
    const slots = boardWidth === 170 ? 2 : (fact(motherboard, "dimmSlots") ?? 4);
    const height = measure("memory", "heightMm", fact(memory, "heightMm"), 34);
    const first = socket.x + 62;
    // Two sticks go to the second and fourth slots.
    const used = slots === 4 && count === 2 ? [1, 3] : slots === 4 && count === 1 ? [1] : Array.from({ length: Math.min(count, slots) }, (_, index) => index);
    at.memory = { x: first, y: socket.y - 67, z: surface + 4, size: [7.5, 133.35, height], sticks: used.map((index) => index * 9.4), slots };
  }

  if (cooler) {
    if (fact(cooler, "type") === "liquid") {
      const length = measure("cooler", "radiatorMm", fact(cooler, "radiatorMm"), 240);
      const unit = length % 140 === 0 ? 140 : 120;
      const count = Math.max(1, Math.round(length / unit));
      const long = count * unit + 37;
      const above = long <= inside.depth - 6;
      at.cooler = { kind: "liquid", unit, count, long, above, x: above ? (inside.depth - long) / 2 : inside.depth - 57, y: above ? inside.height - 30 : Math.max(6, (inside.height - long) / 2), z: inside.width / 2 - unit / 2, block: socket };
    } else {
      const height = measure("cooler", "heightMm", fact(cooler, "heightMm"), 155);
      at.cooler = { kind: "air", ...socket, height, size: height > 100 ? [78, 125, height] : [95, 95, height] };
    }
  }

  // The first expansion slot, measured from the top of the board.
  const slotY = boardWidth === 170 ? top - 160 : top - 178;
  if (gpu) {
    const length = measure("gpu", "lengthMm", fact(gpu, "lengthMm"), 270);
    const slots = measure("gpu", "slots", fact(gpu, "slots"), 2.5);
    const height = measure("gpu", "heightMm", fact(gpu, "heightMm"), 125);
    at.gpu = { x: 2, y: slotY - slots * SLOT + 8, z: surface + 6, size: [length, slots * SLOT, height], fans: length >= 285 ? 3 : length >= 190 ? 2 : 1, over: Math.max(0, length - gpuRoom) };
  }

  if (storage) {
    const kind = fact(storage, "placement");
    const [x, y, z] = DRIVE[kind] ?? DRIVE["M.2"];
    measure("storage", "size", DRIVE[kind] ? x : null, x);
    at.storage = kind === '2.5"' || kind === '3.5"' ? { x: inside.depth - x - 45, y: compact ? 14 : 8, z: 26, size: [x, y, z], kind } : { x: socket.x - 36, y: socket.y - 74, z: surface + 2, size: [x, y, z], kind: "M.2" };
  }
  if (psu) {
    const form = fact(psu, "formFactor");
    const [z, y, x] = PSU[form] ?? PSU.ATX;
    measure("psu", "size", PSU[form] ? z : null, z);
    at.psu = compact ? { x: inside.depth - x - 32, y: 4, z: 16, size: [x, y, z] } : { x: 4, y: 5, z: 14, size: [x, y, z] };
  }
  return { inside, floor, compact, slotY, room, at: Object.fromEntries(Object.entries(at).filter(([, place]) => place)), sizes };
}
