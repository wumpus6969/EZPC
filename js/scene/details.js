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
const LISTS = { case: CASES };

export function detail(slot, part) {
  const name = `${part?.manufacturer ?? ""} ${part?.name ?? ""}`;
  if (slot === "case" && /FRAME 4000D/i.test(name)) return {};
  return LISTS[slot]?.find(([line]) => line.test(name))?.[1] ?? {};
}
