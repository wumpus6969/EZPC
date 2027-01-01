// Where each part stands and how large it is, in millimetres. No drawing here, so it can be tested on its own.
//
// x runs from the back of the case to its front, y up, z from the motherboard tray towards the open side.
// A size comes from the product's own facts when they are known. The rest is the size its standard sets (ATX, DIMM,
// M.2) or a common size, and is reported as "typical". A drawing never decides whether parts fit: js/compat.js does.
import { detail } from "./details.js";
import { look } from "./looks.js";

const BOARD = { "Mini-ITX": [170, 170], "Micro-ATX": [244, 244], ATX: [244, 305], "E-ATX": [305, 305] }; // width, height
const PSU = { ATX: [150, 86, 140], SFX: [125, 63.5, 100], "SFX-L": [125, 63.5, 130] }; // z, y, x
const DRIVE = { "M.2": [80, 22, 3], '2.5"': [100, 7, 69.85], '3.5"': [146, 26.1, 101.6] };
const SLOT = 20.32;

const fact = (part, name) => part?.specs?.[name]?.value ?? null;
// Outer sizes of a product, when data/shapes.json has them (see withShape in shape.js).
const outer = (part, index) => part?.outer?.[index] ?? null;
// A radiator that no fact states: the number that the maker put in the name.
const radiatorOf = (cooler) => fact(cooler, "radiatorMm") ?? (Number(/(?<!\d)(?:120|240|280|360|420)(?!\d)/.exec(cooler?.name ?? "")?.[0]) || null);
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
  // Some shops list only the smallest board a case takes, so its slot openings and the chosen board count too.
  const openings = fact(chassis, "expansionSlots") ?? 0;
  const room = largest([...(fact(chassis, "motherboardFormFactors") ?? (chassis?.outer && detail("case", chassis).board ? [detail("case", chassis).board] : BOARD[boardSize] ? [] : ["ATX"])), boardSize, openings >= 7 ? "ATX" : openings >= 4 ? "Micro-ATX" : null]);
  const [boardWidth, boardHeight] = BOARD[boardSize] ?? BOARD[room];
  const [roomWidth, roomHeight] = BOARD[room];
  const gpuRoom = measure("case", "maxGpuLengthMm", fact(chassis, "maxGpuLengthMm"), 360);
  const coolerRoom = measure("case", "maxCoolerHeightMm", fact(chassis, "maxCoolerHeightMm"), 165);
  const compact = room === "Mini-ITX";
  // A case with a glass front keeps the power supply in a second chamber behind the board, and fans on its floor.
  // A narrow one has no second chamber: its supply lies under a cover as in any tower.
  const corner = !compact && Boolean(chassis) && ((chassis.outer && detail("case", chassis).dual) ?? look("case", chassis).dual);
  const dual = corner && !(outer(chassis, 2) < 262 && outer(chassis, 2));
  const drive = storage && (DRIVE[fact(storage, "placement")] ? fact(storage, "placement") : look("storage", storage).kind);
  const behind = dual ? 110 : compact && drive === '3.5"' ? 34 : 24; // A small case keeps a large drive behind the board.
  // The card is measured first: a small case stands as high and as wide as its card needs.
  const card = gpu && look("gpu", gpu);
  const typical = card && { lengthMm: card.fans === 3 ? 305 : card.fans === 2 ? 245 : 270, slots: 2.5, heightMm: 125, ...card.typical };
  const gpuSize = card && [measure("gpu", "lengthMm", fact(gpu, "lengthMm") ?? outer(gpu, 0), typical.lengthMm), measure("gpu", "slots", fact(gpu, "slots") ?? outer(gpu, 1), typical.slots) * SLOT, measure("gpu", "heightMm", fact(gpu, "heightMm"), typical.heightMm)];
  let floor = compact ? Math.max(12, gpuSize ? gpuSize[1] - 18 : 0) : dual ? 42 : 100; // Elsewhere the supply lies under a cover.
  const common = psu && (PSU[fact(psu, "formFactor")] ?? PSU.ATX);
  const supply = psu && [outer(psu, 2) ?? common[0], outer(psu, 1) ?? common[1], outer(psu, 0) ?? common[2]];
  // The radiator hangs under the top, so the case is drawn at least as deep as the radiator is long.
  const radiator = cooler && fact(cooler, "type") === "liquid" ? radiatorOf(cooler) ?? 240 : 0;
  const roomy = { depth: Math.max(gpuRoom + 30, roomWidth + 90, compact ? 360 : dual ? 430 : 0, radiator + 56), height: floor + roomHeight + 72, width: Math.max(coolerRoom + 28, gpuSize ? gpuSize[2] + 22 : 0, supply && !dual ? (compact ? supply[1] + (radiator ? 54 : 22) : supply[0] + 12) : 0, radiator ? (radiator % 140 === 0 ? 140 : 120) + 8 : 0) };
  // With its outer size known, the case is drawn in that size, and grows only where a part would not fit inside.
  const [deep, tall, wide] = [outer(chassis, 0) - (corner ? 8 : 26), outer(chassis, 1) - 19, outer(chassis, 2) - 6 - behind];
  const real = chassis?.outer && !(fact(chassis, "maxGpuLengthMm") > deep + 30);
  // A low case for small boards has no room under the board: its supply stands in front of it, over the end of the card.
  const short = Boolean(real) && !compact && !dual && !corner && roomHeight <= 244 && tall < 92 + roomHeight + 36;
  if (short) floor = 10;
  else if (real && !compact && !dual) floor = Math.min(floor, Math.max(92, tall - roomHeight - 72));
  const inside = real ? {
    depth: Math.max(deep, roomWidth + 42, radiator + 42, compact ? 300 : 0),
    height: Math.max(tall, floor + roomHeight + (radiator ? (short ? 92 : compact ? 64 : 44) : compact ? 44 : 16)),
    width: Math.max(wide, roomy.width - (chassis && coolerRoom + 28 === roomy.width ? 18 : 0)),
  } : roomy;
  const margin = Math.min(72, inside.height - floor - roomHeight);
  const top = inside.height - margin + 6;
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
    const height = measure("memory", "heightMm", fact(memory, "heightMm") ?? outer(memory, 0), look("memory", memory).height);
    const first = socket.x + 62;
    // Two sticks go to the second and fourth slots.
    const used = slots === 4 && count === 2 ? [1, 3] : slots === 4 && count === 1 ? [1] : Array.from({ length: Math.min(count, slots) }, (_, index) => index);
    at.memory = { x: first, y: socket.y - 67, z: surface + 4, size: [7.5, 133.35, height], sticks: used.map((index) => index * 9.4), slots };
  }

  if (cooler) {
    if (fact(cooler, "type") === "liquid") {
      const length = measure("cooler", "radiatorMm", radiatorOf(cooler), 240);
      const unit = length % 140 === 0 ? 140 : 120;
      const count = Math.max(1, Math.round(length / unit));
      const long = count * unit + 37;
      at.cooler = { kind: "liquid", unit, count, long, x: (inside.depth - long) / 2, y: inside.height - 28, z: inside.width / 2 - unit / 2, block: socket };
    } else {
      const style = look("cooler", cooler);
      const height = measure("cooler", "heightMm", fact(cooler, "heightMm") ?? outer(cooler, 0), Math.min(style.typicalHeight ?? 155, chassis ? coolerRoom : Infinity));
      const twin = style.towers === 2 && height > 120;
      at.cooler = { kind: "air", ...socket, height, size: height <= 120 && style.shape !== "tower" ? [95, 95, height] : twin ? [140, 140, height] : height > 100 ? [78, 125, height] : [95, 95, height] };
    }
  }

  // How high the memory stands over the board: fans and hoses pass above it.
  if (at.cooler && at.memory) at.cooler.clear = Math.round(at.memory.size[2] + 5);

  // The first expansion slot, measured from the top of the board.
  const slotY = boardWidth === 170 ? top - 160 : top - 178;
  if (gpu) {
    const [length] = gpuSize;
    at.gpu = { x: 2, y: slotY - gpuSize[1] + 8, z: surface + 6, size: gpuSize, fans: Math.max(1, Math.min(card.fans ?? 3, length >= 250 ? 3 : length >= 165 ? 2 : 1)), connectors: fact(gpu, "powerConnectors"), over: Math.max(0, length - gpuRoom) };
  }

  if (storage) {
    const stated = fact(storage, "placement");
    const kind = drive;
    const [x, y, z] = DRIVE[kind];
    measure("storage", "size", DRIVE[stated] ? x : null, x);
    at.storage = kind === '2.5"' || kind === '3.5"' ? compact || short ? { x: inside.depth - x - 40, y: 24, z: 4 - behind, size: [x, z, y], kind } : { x: Math.min(inside.depth - x - 28, Math.max(inside.depth - x - (dual ? 150 : 60), supply ? supply[2] + 36 : 0)), y: 8, z: dual ? 3 - behind : 26, size: [x, y, z], kind } : { x: socket.x - 36, y: socket.y - 74, z: surface + 2, size: [x, y, z], kind: "M.2" };
  }
  if (psu) {
    const form = fact(psu, "formFactor");
    const [z, y, x] = supply;
    measure("psu", "size", PSU[form] ? z : null, z);
    at.psu = compact || short ? { x: inside.depth - x - (short ? 25 : 32), y: slotY + 12, z: 16, size: [x, z, y] } : dual ? { x: 6, y: 20, z: 6 - behind, size: [x, z, Math.min(y, behind - 10)] } : { x: 6, y: Math.max(0, Math.min(5, floor - 7 - y)), z: inside.width - z - 8, size: [x, y, z] }; // Under the cover, not through it.
  }
  return { inside, floor, top, compact, short, dual, behind, slotY, room, at: Object.fromEntries(Object.entries(at).filter(([, place]) => place)), sizes };
}
