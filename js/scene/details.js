// What a line really looks like up close, seen on its maker's own pictures. "seen" names the page that was compared, and is
// there only when the drawing was held against that very model and its outline agrees.
// Kept apart from looks.js, because the drawn product pictures of the site are bound to what that file says.
//   slats   [pitch, width] of upright wooden slats with dark gaps, in mm
//   rim     solid border around the front mesh, in mm
//   solid   how much of the open side is a closed panel, from the front, in mm
//   bare    glass meets glass: no frame on the top, the side and the front corner
//   ports   "front": sockets and power button low on the front, not on the top
//   feet    "peg", "wedge" or the plain block
const CASES = [
  [/FRACTAL.*NORTH(?! XL)/i, { slats: [18.6, 9.6], solid: 78, feet: "peg", seen: "https://www.fractal-design.com/products/cases/north-series/north/north-chalk-white/" }],
  [/CORSAIR.*\b4000D/i, { rim: 27, feet: "wedge", seen: "https://www.corsair.com/us/en/p/pc-cases/cc-9011200-ww/4000d-airflow-tempered-glass-mid-tower-atx-case-black-cc-9011200-ww" }],
  [/FRACTAL.*NORTH XL/i, { slats: [18.6, 9.6], solid: 78, feet: "peg" }],
  [/O11 VISION(?![ -]*(M\b|COMPACT))/i, { bare: true, ports: "front", feet: "wedge", seen: "https://lian-li.com/product/o11-vision/" }],
  [/O11 VISION/i, { bare: true, ports: "front", feet: "wedge" }],
  [/H6 FLOW/i, { ports: "front" }], // Its front corner is cut at an angle (https://nzxt.com/products/h6-flow), which is not drawn yet.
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
