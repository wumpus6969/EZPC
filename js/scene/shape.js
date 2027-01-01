// Many products, one 3D model. shape() names the body a product is drawn with: only what changes its outline, its size or
// the way it is mounted. Colour, lettering and the colour of the lights are finishes, laid over the same body. So two memory
// kits of one line that differ in capacity or speed have one model, while each keeps its own facts and its own
// compatibility check (js/compat.js never reads this file).
//
// Products are never joined by name alone: the line decides the look (looks.js), and every measurement that is known for a
// product takes part in its key. A different known length is a different model.
import { detail } from "./details.js";
import { layout } from "./layout.js";
import { look } from "./looks.js";

// What details.js adds to the body. Where it was seen changes nothing in the drawing.
const drawn = (slot, part) => Object.fromEntries(Object.entries(detail(slot, part)).filter(([name]) => name !== "seen" && name !== "outer"));
const fact = (part, name) => part?.specs?.[name]?.value ?? null;
// The fields of a look that are geometry. Everything else in it is a finish.
const BODY = {
  gpu: (style, part) => ({ ...drawn("gpu", part), form: style.form, blades: style.blades, ring: Boolean(style.ring), lit: style.lit, flow: style.flow ?? null, extraFan: Boolean(style.extraFan), plug: style.plug ?? null, wood: style.trim === "wood", plugs: fact(part, "powerConnectors")?.["8-pin"] ?? 0 }),
  case: (style, part) => ({ form: style.form, pattern: style.pattern ?? null, lit: Boolean(style.lit), wood: Boolean(style.wood), edge: Boolean(style.edge), roof: Boolean(style.roof), big: style.big, ...drawn("case", part) }),
  cooler: (style, part) => (fact(part, "type") === "liquid" ? { ...drawn("cooler", part), pump: style.pump, screen: Boolean(style.screen), lit: Boolean(style.lit) } : { ...drawn("cooler", part), shape: style.shape, towers: style.towers, fans: style.fans, top: style.top, lit: Boolean(style.lit) }),
  memory: (style, part) => (detail("memory", part).plate ? drawn("memory", part) : style.bare ? { bare: true } : { side: style.side, top: style.top }),
  psu: (style, part) => { const { band, ...own } = drawn("psu", part); return { sockets: style.sockets, lit: Boolean(style.lit), ...own }; },
  motherboard: (style, part) => ({ ...drawn("motherboard", part), lean: style.lean, lit: style.lit, intel: /LGA/i.test(fact(part, "socket") ?? ""), slots: fact(part, "dimmSlots") ?? 4, wifi: fact(part, "wifi") !== false }),
  storage: (style) => ({ sink: style.sink }),
  cpu: (style) => ({ body: /AM5/.test(style.socket) ? "AM5" : style.amd ? "AM4" : "LGA" }),
};
// How many sticks a kit has changes how often its one model is used, not the model.
const room = (slot, place, plan, part) => {
  if (slot === "case") return [plan.inside.depth, plan.inside.height, plan.inside.width, plan.room];
  if (slot === "cooler") return place.kind === "liquid" ? [place.unit, place.count, ...(part.outer?.slice(2) ?? [])] : [...place.size, ...(part.outer?.slice(1) ?? [])];
  if (slot === "gpu") return [...place.size, place.fans];
  if (slot === "storage") return [place.kind];
  if (slot === "memory") return [...place.size, ...(part.outer?.slice(1) ?? [])];
  return slot === "cpu" ? [] : [...place.size];
};

// The outer sizes in data/shapes.json belong to the drawing alone: the product keeps its own facts.
// A size that details.js took from the maker's own page comes first.
export const withShape = (slot, part, shapes) => {
  const outer = part && (detail(slot, part).outer ?? shapes?.[slot]?.[part.id]);
  return outer ? { ...part, outer } : part;
};

export const SLOTS = Object.keys(BODY);
export function shape(slot, part) {
  const plan = layout({ [slot]: part });
  return { ...BODY[slot](look(slot, part), part), size: room(slot, plan.at[slot], plan, part).map((side) => (typeof side === "number" ? Math.round(side * 10) / 10 : side)) };
}

// A short code for a shape, the same in every browser and in Node (FNV-1a, 52 bits).
function code(text) {
  let high = 0xcbf29;
  let low = 0x84222325;
  for (let index = 0; index < text.length; index += 1) {
    low ^= text.charCodeAt(index);
    const wide = low >>> 0;
    low = Math.imul(wide, 0x1b3) >>> 0;
    high = (Math.imul(high, 0x1b3) + Math.floor((wide * 0x1b3) / 4294967296) + ((wide << 8) >>> 0)) >>> 0;
  }
  return (high.toString(36).padStart(7, "0") + low.toString(36).padStart(7, "0")).slice(-12);
}
export const modelKey = (slot, part) => `${slot}-${code(JSON.stringify(shape(slot, part)))}`;

// How close the drawing is to the product. Only what is recorded counts.
//   official     the maker's own file, with permission
//   checked      drawn for this model, in its outer size, and compared with the maker's pictures (details.js, "seen")
//   line         drawn in the look of its line, with its own known size; not compared yet
//   approximate  the look of its line, in a common size
//   plain        no look for this line yet
const MEASURES = { gpu: ["lengthMm", "slots"], cooler: ["heightMm", "radiatorMm"], memory: ["heightMm"], psu: ["formFactor"], motherboard: ["formFactor"], storage: ["placement"], cpu: ["socket"] };
export function level(slot, part, registry = {}) {
  if (registry.models?.[part.id]) return "official";
  const sized = slot === "gpu" ? MEASURES.gpu.every((name, index) => fact(part, name) ?? part.outer?.[index]) : part.outer;
  if (sized && detail(slot, part).seen) return "checked";
  if (!known(slot, part)) return "plain";
  if (slot === "case") return part.outer ? "line" : "approximate"; // The room inside a case does not say how large it is.
  const measured = slot === "gpu" ? sized : slot === "cooler" ? (part.outer || MEASURES.cooler.some((name) => fact(part, name))) : MEASURES[slot].every((name) => fact(part, name));
  return measured ? "line" : "approximate";
}
// Whether a rule of looks.js knows this line: its look differs from that of the same product without its name.
function known(slot, part) {
  if (slot === "cpu") return true; // Every processor of a socket has the same lid.
  if (Object.keys(drawn(slot, part)).length) return true; // details.js describes it.
  const plain = look(slot, { ...part, name: "", manufacturer: "" });
  const own = look(slot, part);
  const lettering = new Set(["text", "maker", "chip", "series", "watt", "lines", "size"]);
  return Object.keys({ ...plain, ...own }).some((name) => !lettering.has(name) && JSON.stringify(own[name]) !== JSON.stringify(plain[name]));
}
