// Original EZPC drawings, one per kind of product. They follow the product's own facts (colour, size,
// fans, capacity) but they are schematic: EZPC has no permission to show the makers' photographs.
// A drawing is plain data, so the page generator and the browser can both render it safely.
const BODY = {
  black: ["#232c40", "#3b4763", "#151c2c"], white: ["#eef2f9", "#ffffff", "#c2cde0"], silver: ["#cbd4e1", "#e9eef5", "#98a5b9"], gray: ["#7d899d", "#a3aec0", "#565f72"],
  blue: ["#3f62c9", "#7090ea", "#27418f"], green: ["#5c8f76", "#8fbda5", "#3c6350"], pink: ["#e5a9ba", "#f6cfd9", "#b77d8f"], red: ["#c23a45", "#e8717a", "#83222b"],
  purple: ["#8d7ac6", "#b9abe3", "#5f4f95"], gold: ["#d3b27c", "#edd6ab", "#9b7d4c"], orange: ["#e07a3c", "#f5a676", "#a4521f"], yellow: ["#e6c74c", "#f6e08b", "#a88d26"], brown: ["#7d5d48", "#a5836d", "#523a2b"], beige: ["#d9cdb8", "#efe7d8", "#a99c84"],
};
const GLOW = "#2f7bff";
const paint = (color) => BODY[color] ?? BODY.black;
const ink = (color) => (["white", "silver", "beige", "yellow", "pink", "gold"].includes(color) ? "#16203a" : "#f3f7ff");
const rect = (x, y, width, height, fill, rx = 0, extra = {}) => ["rect", { x, y, width, height, rx, fill, ...extra }];
const circle = (cx, cy, r, fill, extra = {}) => ["circle", { cx, cy, r, fill, ...extra }];
const line = (d, stroke, width = 2, extra = {}) => ["path", { d, stroke, "stroke-width": width, fill: "none", "stroke-linecap": "round", "stroke-linejoin": "round", ...extra }];
const shape = (d, fill, extra = {}) => ["path", { d, fill, ...extra }];
const word = (x, y, size, fill, text, extra = {}) => ["text", { x, y, "font-size": size, fill, "font-weight": 600, "text-anchor": "middle", ...extra }, String(text)];
const shadow = (cx, cy, rx) => ["ellipse", { cx, cy, rx, ry: 6, fill: "#0a1430", opacity: 0.16 }];
const short = (text, limit) => (String(text).length > limit ? "" : text);

function fan(cx, cy, r, [base, light, dark], glow = false) {
  const blades = Array.from({ length: 9 }, (_, index) => {
    const at = (radius, turn) => [cx + radius * Math.cos(((index * 40 + turn) * Math.PI) / 180), cy + radius * Math.sin(((index * 40 + turn) * Math.PI) / 180)].map((value) => value.toFixed(1)).join(" ");
    return shape(`M${at(r * 0.26, 0)} Q${at(r * 0.7, 8)} ${at(r * 0.88, 34)} L${at(r * 0.88, 58)} Q${at(r * 0.6, 34)} ${at(r * 0.26, 32)}Z`, light, { opacity: 0.75 });
  });
  return ["g", {}, circle(cx, cy, r, dark), ...(glow ? [circle(cx, cy, r - 1.5, "none", { stroke: GLOW, "stroke-width": 3 })] : []), ...blades, circle(cx, cy, r * 0.28, base), circle(cx, cy, r * 0.12, glow ? GLOW : light)];
}

const DRAW = {
  gpu({ color, chip, lengthMm }) {
    const c = paint(color);
    const three = lengthMm > 285 || /(70|80|90)/.test(chip ?? "");
    const fans = three ? [62, 122, 182] : [82, 164];
    return [shadow(120, 142, 96), rect(12, 40, 7, 92, "#aeb9ca", 1), rect(44, 120, 92, 10, "#1d5a49", 1), ...Array.from({ length: 14 }, (_, i) => rect(48 + i * 6, 124, 3.5, 8, "#e2b84c")),
      rect(19, 46, 208, 76, c[0], 9), shape("M28 46h190a9 9 0 0 1 9 9v5H19v-5a9 9 0 0 1 9-9z", c[1]), ...fans.map((x) => fan(x, 90, three ? 27 : 28, c, true)), word(172, 56.5, 9.5, ink(color), short(chip ?? "", 14))];
  },
  cpu({ model, socket }) {
    return [shadow(120, 144, 70), rect(62, 22, 116, 116, "#1c6b56", 7), rect(62, 22, 116, 116, "#0d2f3b", 7, { opacity: 0.35 }), ...Array.from({ length: 9 }, (_, i) => [rect(67, 32 + i * 11, 6, 5, "#e2b84c", 1), rect(167, 32 + i * 11, 6, 5, "#e2b84c", 1)]).flat(),
      shape("M86 34h68a6 6 0 0 1 6 6v6l4 4v60l-4 4v6a6 6 0 0 1-6 6H86a6 6 0 0 1-6-6v-6l-4-4V50l4-4v-6a6 6 0 0 1 6-6z", "#cdd6e4"), shape("M86 34h68a6 6 0 0 1 6 6v6l4 4v18L78 104l-2-2V50l4-4v-6a6 6 0 0 1 6-6z", "#e9eef6"),
      word(120, 82, (model ?? "").length > 8 ? 13 : 17, "#16203a", short(model ?? "", 12)), word(120, 100, 10, "#4a5a78", short(socket ?? "", 10)), shape("M66 134l8 0l-8-8z", "#e2b84c")];
  },
  motherboard({ color, chipset, formFactor }) {
    const c = paint(color);
    const small = formFactor === "Mini-ITX";
    const tall = formFactor === "ATX" || formFactor === "E-ATX" || !formFactor;
    const bottom = small ? 104 : tall ? 146 : 128;
    return [shadow(120, 150, 78), rect(48, 12, 144, bottom - 12, c[2], 5), rect(48, 12, 26, 58, c[0], 3), rect(80, 12, 50, 14, c[0], 2), rect(88, 32, 40, 40, "#aeb9ca", 3), rect(94, 38, 28, 28, "#e9eef6", 2),
      ...[140, 149, 158, 167].map((x, i) => rect(x, 20, 5, 60, i % 2 ? c[0] : GLOW, 1)), rect(80, 84, 86, 9, "#aeb9ca", 2), ...(tall ? [rect(80, 122, 86, 7, c[0], 2), rect(80, 134, 60, 6, c[0], 2)] : []), ...(small ? [] : [rect(56, 100, 60, 14, c[0], 3), rect(150, 100, 34, 22, c[0], 4), word(167, 114, 8.5, ink(color), short(chipset ?? "", 7))]), line("M52 74v6M52 84v6", GLOW, 3)];
  },
  memory({ color, capacityGb, modules, memoryType }) {
    const c = paint(color);
    const count = Math.min(modules ?? 1, 2);
    const stick = (x, y, front) => [rect(x + 6, y + 40, 158, 12, "#1c6b56", 1), ...Array.from({ length: 24 }, (_, i) => rect(x + 11 + i * 6.3, y + 45, 4, 7, "#e2b84c")), shape(`M${x} ${y + 6}l10-6h150l10 6v36H${x}z`, front ? c[0] : c[2]), shape(`M${x} ${y + 6}l10-6h150l10 6v4H${x}z`, GLOW, { opacity: front ? 1 : 0.6 }), shape(`M${x + 14} ${y + 18}h40l-8 16h-32z`, c[1], { opacity: 0.6 })];
    return [shadow(120, 142, 92), ...(count > 1 ? stick(42, 34, false) : []), ...stick(28, count > 1 ? 76 : 60, true), word(150, (count > 1 ? 76 : 60) + 32, 17, ink(color), capacityGb ? `${capacityGb}GB` : ""), word(62, (count > 1 ? 76 : 60) + 30, 9, ink(color), memoryType ?? "")];
  },
  storage({ placement, capacityGb }) {
    const size = capacityGb ? (capacityGb >= 1000 ? `${capacityGb / 1000}TB` : `${capacityGb}GB`) : "";
    if (placement === "M.2") return [shadow(120, 118, 96), rect(28, 58, 178, 44, "#16203a", 3), ...Array.from({ length: 9 }, (_, i) => rect(206, 62 + i * 4, 8, 2.6, "#e2b84c")), rect(44, 64, 150, 32, "#26324d", 3), rect(44, 64, 8, 32, GLOW, 2), word(120, 87, 20, "#f3f7ff", size), circle(31, 80, 5, "#dfe7f5")];
    if (placement === "3.5\"") return [shadow(120, 146, 62), rect(66, 14, 108, 130, "#aeb9ca", 6), rect(72, 20, 96, 118, "#d6deea", 5), circle(120, 66, 38, "#bcc7d8"), circle(120, 66, 38, "none", { stroke: "#98a5b9", "stroke-width": 1.5 }), circle(120, 66, 10, "#98a5b9"), rect(84, 112, 72, 22, "#16203a", 3), word(120, 128, 14, "#f3f7ff", size)];
    return [shadow(120, 136, 76), rect(52, 34, 136, 98, "#232c40", 8), rect(52, 34, 136, 8, "#3b4763", 4), rect(66, 54, 108, 58, "#33405d", 4), rect(66, 54, 6, 58, GLOW, 2), word(122, 92, 24, "#f3f7ff", size)];
  },
  psu({ color, wattageW }) {
    const c = paint(color);
    return [shadow(120, 144, 84), rect(40, 28, 160, 110, c[0], 7), rect(40, 28, 160, 9, c[1], 4), fan(104, 88, 40, c), ...[14, 26, 38].map((r) => circle(104, 88, r, "none", { stroke: c[1], "stroke-width": 1.5 })), rect(156, 56, 34, 60, c[2], 4), rect(156, 56, 4, 60, GLOW, 1), word(175, 92, 14, ink(color === "white" ? "white" : "black"), wattageW ?? "")];
  },
  case({ color, formFactor }) {
    const c = paint(color);
    const y = /Mini|Micro/.test(formFactor ?? "") ? 30 : 10;
    return [shadow(120, 150, 70), shape(`M78 ${y}h84a6 6 0 0 1 6 6v126a6 6 0 0 1-6 6H78a6 6 0 0 1-6-6V${y + 6}a6 6 0 0 1 6-6z`, c[0]), rect(142, y + 6, 20, 136 - y, c[2], 3), ...[0, 1, 2].map((i) => fan(152, y + 24 + i * (y > 20 ? 34 : 40), 9.5, c, true)), rect(80, y + 8, 56, 100 - (y - 10), "#0c1730", 3), rect(86, y + 16, 34, 34, "#26324d", 2), fan(103, y + 33, 13, BODY.black, true), rect(84, y + 60, 48, 12, "#33405d", 2), rect(84, y + 60, 48, 2.5, GLOW, 1), shape(`M80 ${y + 8}h30L80 ${y + 70}z`, "#ffffff", { opacity: 0.09 }), rect(80, y + 114 - (y - 10), 56, 22, c[1], 3, { opacity: 0.5 }), rect(80, 148, 14, 5, c[2]), rect(146, 148, 14, 5, c[2])];
  },
  cooler({ color, type, radiatorMm }) {
    const c = paint(color);
    if (type === "liquid") {
      const count = radiatorMm >= 360 ? 3 : radiatorMm >= 240 || !radiatorMm ? 2 : 1;
      const width = 14 + count * 54;
      const left = 120 - width / 2;
      return [shadow(120, 146, 84), line(`M${left + width - 6} 66c30 6 26 52-16 54`, c[2], 6), line(`M${left + width - 14} 66c18 10 14 42-14 46`, c[2], 6), rect(left, 12, width, 58, c[0], 5), ...Array.from({ length: count }, (_, i) => fan(left + 34 + i * 54, 41, 24, c, true)), circle(150, 116, 27, c[0]), circle(150, 116, 21, "#0c1730"), circle(150, 116, 21, "none", { stroke: GLOW, "stroke-width": 3 }), word(150, 120, 11, "#f3f7ff", radiatorMm ?? "")];
    }
    return [shadow(120, 146, 66), rect(98, 112, 44, 18, "#b3703d", 2), rect(90, 128, 60, 10, "#cbd4e1", 2), ...[104, 114, 124, 134].map((x) => rect(x - 2, 14, 4, 112, "#c98350", 2)), ...Array.from({ length: 13 }, (_, i) => rect(76, 22 + i * 7, 88, 4, i % 2 ? "#cbd4e1" : "#aeb9ca", 1)), rect(72, 18, 60, 92, c[0], 5), fan(102, 64, 27, c, true)];
  },
  phone({ color, foldable }) {
    const c = paint(color);
    return [shadow(120, 150, 54), rect(68, 12, 66, 134, c[2], 13), rect(69, 12, 64, 133, c[0], 13), rect(75, 19, 34, 38, c[1], 9), circle(85, 29, 6.5, "#0c1730"), circle(85, 47, 6.5, "#0c1730"), circle(100, 38, 6.5, "#0c1730"), circle(85, 29, 2.4, GLOW), circle(85, 47, 2.4, GLOW), circle(100, 38, 2.4, GLOW),
      rect(110, 20, 64, 128, "#0c1730", 12), rect(113, 23, 58, 122, "#17306b", 10), shape("M113 92c18-26 40-6 58-34v77a10 10 0 0 1-10 10h-38a10 10 0 0 1-10-10z", GLOW, { opacity: 0.85 }), shape("M113 116c22-18 36 2 58-20v39a10 10 0 0 1-10 10h-38a10 10 0 0 1-10-10z", "#7fb0ff", { opacity: 0.8 }), rect(133, 27, 18, 5, "#0c1730", 2.5), ...(foldable ? [line("M142 23v122", "#0c1730", 1.5)] : [])];
  },
  tablet({ color, sizeIn }) {
    const c = paint(color);
    return [shadow(120, 146, 84), rect(34, 18, 172, 122, c[0], 11), rect(41, 25, 158, 108, "#17306b", 6), shape("M41 100c40-44 76-10 158-54v81a6 6 0 0 1-6 6H47a6 6 0 0 1-6-6z", GLOW, { opacity: 0.8 }), word(120, 62, 22, "#f3f7ff", sizeIn ? `${sizeIn}"` : "")];
  },
  laptop({ color, sizeIn, gpu }) {
    const c = paint(color ?? "gray");
    return [shadow(120, 142, 104), rect(44, 16, 152, 102, c[2], 7), rect(50, 22, 140, 90, "#0c1730", 3), shape("M50 86c36-40 74-6 140-48v71a3 3 0 0 1-3 3H53a3 3 0 0 1-3-3z", gpu ? "#5a3cf0" : GLOW, { opacity: 0.85 }), word(120, 56, 20, "#f3f7ff", sizeIn ? `${sizeIn}"` : ""), shape("M24 122h192l-6 12a6 6 0 0 1-5 3H35a6 6 0 0 1-5-3z", c[0]), rect(24, 118, 192, 5, c[1], 2), rect(102, 118, 36, 4, c[2], 2)];
  },
  desktop({ color, kind, sizeIn }) {
    const c = paint(color);
    if (kind === "all-in-one") return [shadow(120, 148, 62), rect(26, 10, 188, 112, c[0], 6), rect(32, 16, 176, 88, "#17306b", 3), shape("M32 78c50-44 90-4 176-44v67a3 3 0 0 1-3 3H35a3 3 0 0 1-3-3z", GLOW, { opacity: 0.85 }), word(120, 46, 20, "#f3f7ff", sizeIn ? `${sizeIn}"` : ""), shape("M104 122h32l4 20h-40z", c[1]), rect(84, 140, 72, 6, c[2], 3)];
    if (kind === "mini") return [shadow(120, 128, 70), rect(58, 52, 124, 70, c[0], 14), shape("M58 66a14 14 0 0 1 14-14h96a14 14 0 0 1 14 14v6H58z", c[1]), circle(166, 98, 5, GLOW), rect(74, 92, 16, 6, "#0c1730", 2), rect(96, 92, 16, 6, "#0c1730", 2), circle(126, 95, 4, "#0c1730")];
    return DRAW.case({ color });
  },
  monitor({ color, sizeIn, refreshHz, curved, resolution }) {
    const c = paint(color);
    const wide = /^3440|^5120|^2560x1080|^3840x(1080|1200|1600)/.test(resolution ?? "");
    const [x, width] = wide ? [12, 216] : [34, 172];
    const bend = curved ? 7 : 0;
    const face = `M${x + 5} 17q${width / 2 - 5} ${bend} ${width - 10} 0v86q-${width / 2 - 5} ${bend} -${width - 10} 0z`;
    return [shadow(120, 150, 60), shape(`M${x} 12q${width / 2} ${bend} ${width} 0v98q-${width / 2} ${bend} -${width} 0z`, c[0]), shape(face, "#12275a"), shape(`M${x + 5} 82c${width * 0.3}-42 ${width * 0.5}-2 ${width - 10}-40v61q-${width / 2 - 5} ${bend} -${width - 10} 0z`, GLOW, { opacity: 0.85 }), word(120, 52, 24, "#f3f7ff", sizeIn ? `${sizeIn}"` : ""), word(120, 70, 11, "#cfe0ff", refreshHz ? `${refreshHz}Hz` : ""), rect(113, 110 + bend / 2, 14, 30, c[1]), shape("M84 146q36-14 72 0v3H84z", c[2])];
  },
  keyboards({ color, kind }) {
    const c = paint(color);
    const mouse = (x, y, k = 1) => ["g", { transform: `translate(${x} ${y}) scale(${k})` }, shape("M0 30a30 30 0 0 1 60 0v44a30 30 0 0 1-60 0z", c[0]), shape("M0 30a30 30 0 0 1 30-30v42H0z", c[1]), rect(26, 14, 8, 20, GLOW, 4), line("M30 42v0M4 46h52", c[2], 2)];
    if (kind === "mouse") return [shadow(120, 146, 42), mouse(82, 12, 1.26)];
    const board = (width) => [rect(16, 50, width, 72, c[2], 7), rect(16, 46, width, 70, c[0], 7), ...Array.from({ length: 4 }, (_, row) => Array.from({ length: Math.floor((width - 14) / 14) }, (_, i) => rect(24 + i * 14, 54 + row * 14.5, 11.5, 11.5, (row * 7 + i * 3) % 17 === 0 ? GLOW : c[1], 2.5))).flat()];
    return kind === "set" ? [shadow(120, 130, 104), ...board(152), mouse(180, 50, 0.74)] : [shadow(120, 130, 104), ...board(208)];
  },
  headphones({ color, kind }) {
    const c = paint(color);
    if (kind === "in-ear") return [shadow(120, 146, 60), rect(70, 78, 100, 62, c[0], 26), rect(70, 78, 100, 20, c[1], 10), circle(120, 118, 3, GLOW), ...[[92, 34], [148, 34]].flatMap(([x, y]) => [circle(x, y, 14, c[1]), rect(x - 5, y + 4, 10, 32, c[0], 5), circle(x, y, 5, "#0c1730")])];
    return [shadow(120, 148, 66), line("M62 92C54 6 186 6 178 92", c[2], 12), line("M66 88C60 14 180 14 174 88", c[1], 5), rect(46, 82, 34, 56, c[0], 14), rect(160, 82, 34, 56, c[0], 14), rect(72, 86, 14, 48, "#0c1730", 6), rect(154, 86, 14, 48, "#0c1730", 6), circle(58, 110, 6, GLOW), circle(182, 110, 6, GLOW), ...(kind === "headset" ? [line("M62 134c4 18 26 20 42 18", c[2], 4), rect(100, 147, 14, 8, c[0], 4)] : [])];
  },
  networking({ color, kind }) {
    const c = paint(color);
    if (kind === "switch") return [shadow(120, 122, 96), rect(26, 60, 188, 56, c[0], 5), rect(26, 60, 188, 8, c[1], 3), ...Array.from({ length: 8 }, (_, i) => [rect(40 + i * 20, 82, 15, 18, "#0c1730", 2), circle(47 + i * 20, 76, 2, i % 3 ? GLOW : "#38c98b")]).flat()];
    if (kind === "mesh") return [shadow(120, 142, 88), ...[34, 96, 158].flatMap((x, i) => [rect(x, i === 1 ? 32 : 54, 48, i === 1 ? 106 : 84, c[0], 16), shape(`M${x} ${(i === 1 ? 32 : 54) + 16}a16 16 0 0 1 16-16h16a16 16 0 0 1 16 16v6H${x}z`, c[1]), circle(x + 24, 122, 3, GLOW)])];
    return [shadow(120, 136, 96), ...[46, 88, 152, 194].map((x) => rect(x - 4, 22, 8, 74, c[2], 4)), rect(30, 86, 180, 44, c[0], 10), rect(30, 86, 180, 12, c[1], 6), ...[52, 66, 80, 94].map((x) => circle(x, 114, 3, GLOW)), line("M150 114a12 12 0 0 1 24 0M142 114a20 20 0 0 1 40 0", GLOW, 2.5)];
  },
  accessories({ color, kind }) {
    const c = paint(color);
    if (kind === "fan") return [shadow(120, 150, 60), rect(56, 12, 128, 132, c[0], 12), ...[[66, 22], [174, 22], [66, 134], [174, 134]].map(([x, y]) => circle(x, y, 4, c[2])), fan(120, 78, 56, c, true)];
    return [shadow(120, 140, 70), rect(62, 40, 116, 92, c[0], 10), rect(62, 40, 116, 14, c[1], 7), circle(120, 94, 20, GLOW)];
  },
};

// product: a catalogue product, or { category, specs: {} } for a plain drawing of the category.
export function drawing(product) {
  const value = (key) => product.specs?.[key]?.value;
  const model = product.category === "cpu" ? (product.modelName ?? "").match(/\b(\d{3,5}[A-Z0-9]*(?: ?(?:Plus))?)\b/)?.[1]?.replace(/ .*/, "") : undefined;
  const sizes = value("motherboardFormFactors");
  const facts = {
    color: value("color"), chip: value("chip"), lengthMm: value("lengthMm"), model, socket: value("socket"), chipset: value("chipset"), formFactor: value("formFactor") ?? (Array.isArray(sizes) && !sizes.includes("ATX") ? "Micro" : undefined),
    capacityGb: value("capacityGb"), modules: value("modules"), memoryType: value("memoryType"), placement: value("placement"), wattageW: value("wattageW"), type: value("type"), radiatorMm: value("radiatorMm"), foldable: value("foldable"),
    sizeIn: value("sizeIn"), refreshHz: value("refreshHz"), curved: value("curved"), resolution: value("resolution"), kind: value("kind"), gpu: value("gpuOptions"),
  };
  return ["svg", { viewBox: "0 0 240 160", "aria-hidden": "true", focusable: "false", class: "art" }, ...DRAW[product.category](facts)];
}

// The stamp that the page carries (scripts/build-pages.mjs): a new picture has a new address.
export const stamp = (address) => { const version = globalThis.document?.documentElement?.dataset?.pictures; return version ? `${address}?v=${version}` : address; };
export function toNode([tag, attributes, ...children]) {
  const node = document.createElementNS("http://www.w3.org/2000/svg", tag);
  for (const [name, value] of Object.entries(attributes)) if (value !== undefined) node.setAttribute(name, String(value));
  node.append(...children.map((child) => (Array.isArray(child) ? toNode(child) : child)));
  return node;
}
// The rendered picture of this look (scripts/lib/pictures.mjs), or the plain drawing when there is none. Both are illustrations.
export const art = (product) => {
  const empty = !product.id && product.category; // A place in a build that is still empty shows what belongs there.
  if (!empty && !Number.isInteger(product.picture)) return toNode(drawing(product));
  const image = document.createElement("img");
  for (const [name, value] of Object.entries({ class: "art", alt: "", width: 480, height: 360, loading: "lazy", decoding: "async", src: stamp(empty ? `/assets/hall/${empty}.webp` : `/assets/products/${product.category}/${product.picture}.webp`) })) image.setAttribute(name, value);
  return image;
};
