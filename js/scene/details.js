// What a line really looks like up close, seen on its maker's own pictures. "seen" names the page that was compared, and is
// there only when the drawing was held against that very model and its outline agrees.
// Kept apart from looks.js, because the drawn product pictures of the site are bound to what that file says.
//   slats   [pitch, width] of upright wooden slats with dark gaps, in mm
//   rim     solid border around the front mesh, in mm
//   solid   how much of the open side is a closed panel, from the front, in mm
//   bare    glass meets glass: no frame on the top, the side and the front corner
//   ports   "front": sockets and power button low on the front, not on the top
//   feet    "peg", "wedge", "legs" (a wall at each end), "blocks" or the plain block
//   outer   depth, height and width in mm from the maker's own page, where data/shapes.json has none or has another model
//   form, pattern, dual: as in looks.js, for a line that has no look there. "dual" with "pano": glass from the side to the front
//   chin, brow, near, far  closed parts of the front in mm: below, above, at the window, at the far side
//   base    what closes the side under the window: true, "mesh" or "ribs".  side: "mesh" when there is no window
//   bars    [pitch, width] of upright bars.  frame: a wooden frame around the mesh.  relief: a front that is not flat
//   lines   [from, to, kind, width] over the front, each end as parts of its open area: across from the window side, and up
//   ribs: upright ribs over the closed strip at the far side.  cut: the far front corner is cut off.  raised: letters pressed into the post
//   fans    [size, number] behind the front
const ANTEC = "https://www.antec.com/product/case/";
const LIANLI = "https://lian-li.com/product/";
const ASUS_CASE = "https://www.asus.com/motherboards-components/cases/";
const WALNUT = 0x5b483c;
// Slanted ridges across the whole open area: "count" of them, each rising by "rise" parts of the height.
const slant = (count, rise, width = 5, [left, right] = [0, 1]) => Array.from({ length: count }, (_, index) => {
  const v = -Math.max(rise, 0) + ((index + 0.5) * (1 + Math.abs(rise))) / count;
  const at = (share) => [left + (right - left) * share, v + rise * share];
  const cuts = [0, 1].map((edge) => (edge - v) / rise).sort((a, b) => a - b);
  return [at(Math.max(0, cuts[0])), at(Math.min(1, cuts[1])), "ridge", width];
}).filter(([[a], [b]]) => Math.abs(b - a) > 0.04);
const FLUX = { form: "mesh", pattern: "fine", frame: WALNUT, chin: 12, brow: 12, near: 12, far: 12, lines: slant(6, 0.38, 3.5), base: "mesh", feet: "blocks" };
const LANCOOL = { form: "mesh", pattern: "fine", base: true, fans: [140, 2] };
const A3 = { form: "wood", slats: [16.4, 11], chin: 26, text: "", ports: "front", side: "mesh", outer: [443, 321.5, 194] };
const PROART = { form: "mesh", pattern: "bars", near: 5, far: 5, chin: 5, brow: 5 };
// The outlines of a honeycomb of large cells, three across.
const HIVE = Array.from({ length: 7 }, (_, row) => [0, 1, 2, 3].flatMap((column) => {
  const u = (column + (row % 2) / 2) / 3;
  const v = 0.02 + row * 0.145;
  return [[[u, v], [u, v + 0.095]], [[u, v + 0.095], [u + 1 / 6, v + 0.145]], [[u + 1 / 6, v + 0.145], [u + 1 / 3, v + 0.095]]];
})).flat().filter((line) => line.every(([u, v]) => u >= 0 && u <= 1.001 && v <= 1));
const TOWER = { form: "mesh", text: "ANTEC" };
const CASES = [
  [/ANTEC.*FLUX PRO/i, { ...FLUX, fans: [140, 3], seen: `${ANTEC}flux-pro` }],
  [/ANTEC.*FLUX M\b/i, { form: "mesh", pattern: "fine", text: "", near: 8, far: 66, chin: 8, brow: 8, ribs: true, fans: [120, 2], feet: "wedge", outer: [459, 365, 247], seen: `${ANTEC}flux-m` }],
  [/ANTEC (FLUX|CASE FLUX)(?! REAR)/i, { ...FLUX, fans: [120, 3], seen: `${ANTEC}flux` }],
  [/DF700.?FLUX/i, { ...TOWER, text: "", relief: "wave", near: 14, far: 5, chin: 8, brow: 5, fans: [120, 3], feet: "wedge", outer: [467, 486, 220], seen: `${ANTEC}df700-flux` }],
  [/DF800.?FLUX/i, { ...TOWER, relief: "gem", chin: 5, brow: 5, near: 5, far: 5, fans: [120, 3], feet: "wedge", outer: [479, 488, 220] }],
  [/DP502.?FLUX/i, { ...TOWER, pattern: "round", chin: 26, brow: 220, near: 16, far: 16, fans: [120, 2], feet: "wedge", lines: slant(14, -0.62, 6), outer: [463, 486, 220] }],
  [/P10 FLUX/i, { form: "solid", text: "ANTEC", lines: [[[0.06, 0.3], [0.06, 0.92], "dark", 4]], base: true, feet: "blocks", seen: `${ANTEC}p10-flux` }],
  [/\bAX90\b/i, { ...TOWER, pattern: "triangle", near: 20, far: 20, chin: 16, brow: 16, fans: [120, 3], feet: "wedge", seen: `${ANTEC}ax90` }],
  [/\bNX410\b/i, { ...TOWER, pattern: "fine", chin: 104, near: 7, far: 7, brow: 7, base: true, fans: [140, 2], feet: "peg", outer: [390, 485, 210], seen: `${ANTEC}nx410` }],
  [/\bNX290\b/i, { ...TOWER, pattern: "dash", near: 8, far: 8, chin: 9, brow: 9, fans: [120, 3], feet: "peg", outer: [404, 450, 206], seen: `${ANTEC}nx290` }],
  [/\bNX280\b/i, { form: "solid", text: "ANTEC", lines: [[[0.9, 0.9], [0.3, 0.58], "light", 3], [[0.3, 0.58], [0.9, 0.1], "light", 3], [[0.9, 0.1], [0.9, 0.9], "light", 3], [[0, 0.94], [0.3, 0.58], "ridge", 2], ...[0.06, 0.12, 0.18, 0.24, 0.3, 0.36, 0.42].map((v) => [[0.02, v], [0.06 + (0.42 - v) * 1.4, v - 0.04], "ridge", 4])], feet: "wedge", outer: [422, 474, 208] }],
  [/\bNX240\b/i, { ...TOWER, relief: "star", near: 6, far: 4, chin: 4, brow: 4, fans: [120, 3], feet: "peg", outer: [425, 425, 205], seen: `${ANTEC}nx240` }],
  [/\bNX300\b/i, { form: "solid", text: "ANTEC", lines: [[[0.12, 0.99], [0.66, 0.82], "light", 3.5], [[0.66, 0.82], [0.9, 0.3], "light", 3.5], [[0.66, 0.82], [0.2, 0.1], "ridge", 2], [[0.02, 0.15], [0.98, 0.04], "ridge", 4]], feet: "peg", outer: [450, 450, 220] }],
  [/\bNX800\b/i, { ...TOWER, pattern: "fine", near: 30, far: 6, chin: 18, brow: 8, big: 2, feet: "wedge", lines: [[[-0.14, 0.7], [-0.14, 0.95], "dark", 11], [[-0.14, 0.38], [-0.14, 0.64], "dark", 14], [[-0.14, 0.08], [-0.14, 0.32], "dark", 11]], outer: [470, 500, 230] }],
  [/\bNX420\b/i, { ...TOWER, text: "", pattern: "fine", near: 11, far: 11, chin: 12, brow: 12, fans: [120, 3], feet: "wedge", lines: [...[[0, 0.48], [1, 0.52]].flatMap(([from, to]) => slant(9, 0.2, 5).map(([a, b, ...rest]) => [[from + (to - from) * a[0], a[1] * 0.5], [from + (to - from) * b[0], b[1] * 0.5], ...rest])), ...[[0, 0.48], [1, 0.52]].flatMap(([from, to]) => slant(9, -0.2, 5).map(([a, b, ...rest]) => [[from + (to - from) * a[0], 0.5 + a[1] * 0.5], [from + (to - from) * b[0], 0.5 + b[1] * 0.5], ...rest])), [[0.5, 0.03], [0.5, 0.97], "light", 3.5]], outer: [416, 463, 221] }],
  [/\bNX200M\b/i, { ...TOWER, text: "", pattern: "round", near: 36, far: 8, chin: 14, brow: 14, fans: [120, 2], feet: "peg", lines: HIVE, outer: [351, 390, 200], seen: `${ANTEC}nx200m` }],
  [/\bP20CE\b/i, { ...TOWER, text: "", pattern: "triangle", near: 24, far: 9, chin: 12, brow: 12, fans: [120, 3], feet: "blocks", lines: [[[-0.07, 0.32], [-0.07, 0.99], "gold", 3], [[-0.05, 0.02], [-0.05, 0.28], "ridge", 9]], outer: [469, 490, 220] }],
  [/LANCOOL 206/i, { ...LANCOOL, chin: 30, brow: 22, near: 9, far: 9, outer: [462, 488.2, 220], seen: `${LIANLI}lancool-206/` }],
  [/LANCOOL 207/i, { ...LANCOOL, chin: 92, near: 12, far: 12 }],
  [/LANCOOL 205M.*MESH/i, { ...LANCOOL, chin: 70, base: false, fans: [120, 2] }],
  [/LANCOOL 205\b(?!.*MESH)/i, { form: "solid", base: true, feet: "blocks", lines: [[[0.02, 0.01], [0.02, 0.99], "dark", 3]], outer: [415, 485, 205], seen: `${LIANLI}lancool-205/` }],
  [/LANCOOL 215/i, { form: "mesh", pattern: "fine", chin: 34, brow: 14, near: 12, far: 12, big: 2, outer: [462, 482, 215], seen: `${LIANLI}lancool-215/` }],
  [/LIAN LI.*A3.*(A3W|WOOD)(?!.*GLASS)/i, { ...A3, trim: 0x4b3a31, seen: `${LIANLI}a3-matx/` }],
  [/LIAN LI.*A3.*WOOD.*GLASS/i, { ...A3, side: null, trim: 0x4b3a31 }],
  [/LIAN LI.*\bA3X?\b/i, { form: "mesh", pattern: "fine", chin: 26, text: "", ports: "front", side: "mesh", outer: [443, 321.5, 194] }],
  [/\bB4 MESH/i, { form: "mesh", pattern: "fine", side: "mesh", text: "", feet: "blocks", seen: `${LIANLI}b4-matx/` }],
  [/\bB4 WOOD/i, { slats: [16.5, 9], side: "mesh", text: "", feet: "blocks", seen: `${LIANLI}b4-matx/` }],
  [/ASUS A31\b/i, { form: "pano", dual: true, base: "ribs", ports: "front", feet: "blocks", outer: [435, 511, 238], seen: `${ASUS_CASE}asus/asus-a31-case/` }],
  [/ASUS A21\b/i, { form: "mesh", pattern: "fine", text: "", near: 9, far: 9, chin: 10, brow: 12, base: true, fans: [120, 3], feet: "blocks", seen: `${ASUS_CASE}asus/asus-a21-case/` }],
  [/AP201/i, { form: "mesh", pattern: "fine", text: "", near: 5, far: 5, brow: 62, chin: 14, ports: "front", side: "mesh", feet: "blocks", seen: `${ASUS_CASE}prime/asus-prime-ap201-microatx-case/` }],
  [/PA602.*WOOD/i, { ...PROART, text: "", bars: [16.4, 8], wood: true, trim: 0x4b382c }],
  [/PA602/i, { ...PROART, text: "PROART", bars: [16.4, 6], big: 2 }],
  [/PA401.*WOOD.*BLACK, GLASS/i, { ...PROART, text: "", brow: 14, bars: [17, 10.5], wood: true, trim: 0x2a221d, base: true, feet: "peg", seen: `${ASUS_CASE}proart/proart-pa401-wood-edition-tempered-glass-panel/` }],
  [/PA401/i, { ...PROART, text: "", brow: 14, bars: [17, 10.5], wood: true, trim: 0xa88a66, base: true, feet: "peg" }],
  [/GT502/i, { form: "pano", dual: true, ports: "post", raised: "TUF GAMING", feet: "blocks", seen: "https://www.asus.com/my/motherboards-components/cases/tuf-gaming/tuf-gaming-gt502/" }],
  [/\bH5 FLOW/i, { form: "mesh", pattern: "fine", text: "NZXT", chin: 44, brow: 5, near: 5, far: 5, base: "mesh", feet: "legs", fans: [120, 2], outer: [430, 465, 225], seen: "https://nzxt.com/products/h5-flow" }],
  [/\bH7 FLOW/i, { form: "mesh", pattern: "fine", text: "NZXT", chin: 48, brow: 5, near: 5, far: 5, feet: "legs", fans: [120, 3], outer: [468, 544, 244], seen: "https://nzxt.com/products/h7-flow" }],
  [/FRACTAL.*NORTH(?! XL)/i, { slats: [18.6, 9.6], solid: 78, feet: "peg", seen: "https://www.fractal-design.com/products/cases/north-series/north/north-chalk-white/" }],
  [/CORSAIR.*\b4000D/i, { rim: 27, feet: "wedge", seen: "https://www.corsair.com/us/en/p/pc-cases/cc-9011200-ww/4000d-airflow-tempered-glass-mid-tower-atx-case-black-cc-9011200-ww" }],
  [/FRACTAL.*NORTH XL/i, { slats: [18.6, 9.6], solid: 78, feet: "peg" }],
  [/O11 VISION(?![ -]*(M\b|COMPACT))/i, { bare: true, ports: "front", feet: "wedge", seen: "https://lian-li.com/product/o11-vision/" }],
  [/O11 VISION/i, { bare: true, ports: "front", feet: "wedge" }],
  [/H6 FLOW/i, { ports: "front", cut: true, feet: "blocks", seen: "https://nzxt.com/products/h6-flow" }],
  [/\b3500X/i, { seen: "https://www.corsair.com/us/en/explorer/diy-builder/cases/corsair-3500-series-cases-everything-you-need-to-know/" }],
];
// Graphics cards. Lengths are parts of the card's length, counted from the bracket.
//   windows  openings in the long side, above the cover: the fins and the board are seen through them
//   edge     lettering on the long side: [text, middle, width, "dark" when it is pressed into the cover]
//   back     "prime", "dual", "tuf" or "wave": the lines of the back plate
//   vent     what crosses the opening at the end of the back plate: "open", "truss", "arrow" or the plain slats
//   corners  bright plates at the corners of the face; face: "lines" are thin bright lines between the fans
const PRIME = { windows: [[0.08, 0.43], [0.54, 0.93]], edge: [["chip", 0.22, 0.32], ["PRIME", 0.7, 0.46, "dark"]], back: "prime", vent: "open", face: "lines" };
const DUAL = { windows: [[0.1, 0.48], [0.56, 0.86]], edge: [["chip", 0.22, 0.34], ["ASUS", 0.58, 0.17]], back: "dual", vent: "open", corners: true };
const TUF = { shell: 0x494b50, windows: [[0.1, 0.4], [0.46, 0.68], [0.76, 0.93]], edge: [["chip", 0.48, 0.3]], back: "tuf", vent: "truss", corners: true };
const EPIC = { edge: [["chip", 0.3, 0.34], ["PNY", 0.76, 0.12]], back: "wave", vent: "arrow" };
const ASUS = "https://www.asus.com/motherboards-components/graphics-cards/";
const CARDS = [
  [/ASUS PRIME.*RTX 5070(?! Ti)(?!.*WHITE)/i, { ...PRIME, seen: `${ASUS}prime/prime-rtx5070-o12g/` }],
  [/ASUS PRIME/i, PRIME],
  [/ASUS DUAL.*RTX 5060(?! Ti)(?!.*WHITE)/i, { ...DUAL, seen: `${ASUS}dual/dual-rtx5060-o8g/` }],
  [/ASUS DUAL.*(50[56]0|9060)/i, DUAL],
  [/TUF.*RTX 5070 Ti/i, { ...TUF, seen: `${ASUS}tuf-gaming/tuf-rtx5070ti-o16g-gaming/` }],
  [/TUF.*(50[789]0|9070)/i, TUF],
  [/PNY.*RTX 5070(?! Ti).*EPIC-X/i, { ...EPIC, seen: "https://www.pny.com/geforce-rtx-5070-models" }],
];
const LISTS = { case: CASES, gpu: CARDS };

export function detail(slot, part) {
  const name = `${part?.manufacturer ?? ""} ${part?.name ?? ""}`.replace(/^(\S+) \1 /i, "$1 ");
  if (slot === "case" && /FRAME 4000D/i.test(name)) return {};
  return LISTS[slot]?.find(([line]) => line.test(name))?.[1] ?? {};
}
