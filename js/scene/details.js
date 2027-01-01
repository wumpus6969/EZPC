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
//   strip   a dark closed band behind the front glass at the far side, in mm.  plank: a wooden board over the closed far strip
//   sides, below, deck   how many fans stand beside the board, on the floor and on the cover of the power supply of a glass corner case
//   portholes  large round openings with fans in a closed front, behind glass.  screen: a screen over the closed part below
//   board   the largest board it takes, from the maker's page, for a product whose own facts do not say; for the drawing only
//   sill    a wooden strip along the bottom of the open side.  base "fins": upright fins
const ANTEC = "https://www.antec.com/product/case/";
const LIANLI = "https://lian-li.com/product/";
const ASUS_CASE = "https://www.asus.com/motherboards-components/cases/";
const COOLCASE = "https://www.coolermaster.com/en-global/products/";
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
  [/ANTEC.*FLUX REAR/i, { form: "mesh", pattern: "fine", text: "", near: 7, far: 42, chin: 98, brow: 16, fans: [140, 2], base: "mesh", feet: "wedge", lines: [[[1.04, -0.24], [1.04, 1.02], "wood", 9]], outer: [460, 460, 240], seen: `${ANTEC}flux-rear` }],
  [/ANTEC.*\bP30\b/i, { form: "mesh", pattern: "fine", text: "", near: 22, far: 12, chin: 104, brow: 10, fans: [140, 2], base: "mesh", feet: "blocks", lines: [[[-0.05, -0.02], [-0.05, 1.01], "wood", 9], [[0, 0.5], [1, 0.95], "dark", 7], [[0, 0.06], [1, 0.52], "dark", 7]], outer: [478, 465, 222], seen: `${ANTEC}p30-argb` }],
  [/ANTEC.*P120 CRYSTAL/i, { form: "pano", dual: true, sides: 0, feet: "wedge", outer: [476, 485, 234], seen: `${ANTEC}p120-crystal` }],
  [/ANTEC.*AX1000 ARGB(?! LITE)/i, { ...TOWER, text: "", pattern: "round", near: 20, far: 20, chin: 8, brow: 8, fans: [140, 3], feet: "wedge", lines: [[[-0.05, 0.02], [-0.05, 0.3], "ridge", 5], [[-0.05, 0.3], [0.06, 0.36], "ridge", 5], [[0.06, 0.36], [0.06, 0.64], "ridge", 5], [[0.06, 0.64], [-0.05, 0.7], "ridge", 5], [[-0.05, 0.7], [-0.05, 0.98], "ridge", 5], [[1.05, 0.02], [1.05, 0.3], "ridge", 5], [[1.05, 0.3], [0.94, 0.36], "ridge", 5], [[0.94, 0.36], [0.94, 0.64], "ridge", 5], [[0.94, 0.64], [1.05, 0.7], "ridge", 5], [[1.05, 0.7], [1.05, 0.98], "ridge", 5]], outer: [480, 470, 235], seen: `${ANTEC}ax1000-argb` }],
  [/ANTEC.*AX61/i, { ...TOWER, text: "", pattern: "fine", near: 24, far: 14, chin: 16, brow: 48, fans: [120, 3], feet: "peg", outer: [405, 449, 200] }],
  [/ANTEC.*AX67/i, { ...TOWER, text: "", pattern: "fine", near: 24, far: 10, chin: 22, brow: 30, fans: [120, 3], feet: "peg", lines: [[[0, 0.98], [0.62, 0.74], "dark", 7], [[0.38, 0.27], [1, 0.03], "dark", 7]], outer: [405, 449, 200], seen: `${ANTEC}ax67-argb` }],
  [/ANTEC.*AX83/i, { ...TOWER, text: "", relief: "star", near: 8, far: 8, chin: 8, brow: 8, fans: [120, 3], feet: "peg", outer: [380, 486, 218] }],
  [/ANTEC.*NX292/i, { ...TOWER, text: "", relief: "star", near: 13, far: 13, chin: 14, brow: 14, fans: [120, 3], feet: "peg", outer: [406, 450, 206], seen: `${ANTEC}nx292` }],
  [/ANTEC.*NX500M/i, { ...TOWER, pattern: "round", near: 9, far: 9, chin: 34, brow: 22, base: true, feet: "peg", outer: [384, 451, 200] }],
  [/ANTEC C2M/i, { form: "pano", dual: true, base: "ribs", ports: "front", feet: "wedge", strip: 14, outer: [440, 440, 222], seen: `${ANTEC}c2m-argb` }],
  [/ANTEC C3 /i, { form: "pano", dual: true, sides: 3, feet: "wedge", strip: 26, outer: [470, 485, 210], seen: `${ANTEC}c3` }],
  [/ANTEC C5 CURVE/i, { form: "pano", dual: true, sides: 0, feet: "wedge", strip: 14, outer: [465, 400, 285] }],
  [/ANTEC C5 /i, { form: "pano", dual: true, sides: 3, feet: "wedge", strip: 16, outer: [469, 400, 285], seen: `${ANTEC}c5` }],
  [/ANTEC C6 CURVE/i, { form: "pano", dual: true, sides: 0, deck: 2, base: "fins", ports: "front", feet: "wedge", outer: [480, 470, 235] }],
  [/ANTEC C6 WOOD/i, { form: "pano", dual: true, sides: 0, deck: 2, base: true, ports: "front", feet: "wedge", sill: 0xa9704a, outer: [455, 485, 235], seen: `${ANTEC}c6-wood` }],
  [/ANTEC C7 /i, { form: "pano", dual: true, sides: 3, base: "mesh", ports: "front", feet: "wedge", strip: 26, outer: [485, 504, 241], seen: `${ANTEC}c7-argb` }],
  [/ANTEC C8 CURVE/i, { form: "pano", dual: true, sides: 0, below: 0, feet: "wedge", wood: false, plank: 0x5b483c, outer: [464, 476, 303] }],
  [/ANTEC C8 WOOD/i, { form: "pano", dual: true, sides: 0, below: 0, feet: "wedge", wood: false, plank: 0x5b483c, outer: [464, 476, 303], seen: `${ANTEC}c8-wood` }],
  [/ANTEC C8 ARGB/i, { form: "pano", dual: true, sides: 0, below: 2, feet: "wedge", outer: [464, 476, 303], seen: `${ANTEC}c8-argb` }],
  [/ANTEC C8 CASE/i, { form: "pano", dual: true, sides: 0, below: 0, feet: "wedge", outer: [464, 476, 303], seen: `${ANTEC}c8` }],
  [/ANTEC CX ?MIRROR/i, { form: "pano", dual: true, sides: 3, feet: "wedge", outer: [438, 400, 275], seen: `${ANTEC}cx-mirror` }],
  [/ANTEC CX200M RGB ELITE/i, { board: "Micro-ATX", form: "pano", dual: true, sides: 0, deck: 2, base: "mesh", ports: "front", feet: "peg", strip: 12, outer: [350, 392, 210], seen: `${ANTEC}cx200m-rgb-elite` }],
  [/ANTEC CX300 ARGB/i, { form: "pano", dual: true, sides: 3, feet: "wedge", strip: 26, outer: [450, 456, 219], seen: `${ANTEC}cx300-argb` }],
  [/ANTEC CX500M ARGB/i, { form: "pano", dual: true, base: "mesh", ports: "front", feet: "wedge", strip: 22, outer: [436, 446, 210], seen: `${ANTEC}cx500m-argb` }],
  [/ANTEC CX60M ARGB/i, { form: "pano", dual: true, sides: 0, feet: "wedge", outer: [346, 354, 275], seen: `${ANTEC}cx60m-argb` }],
  [/ANTEC CX700/i, { form: "pano", dual: true, sides: 2, base: "mesh", ports: "front", feet: "wedge", strip: 22, outer: [436, 486, 210] }],
  [/ANTEC CX800/i, { form: "pano", dual: true, sides: 0, feet: "wedge", outer: [435, 390, 302] }],
  [/ANTEC AX20/i, { ...TOWER, pattern: "dash", near: 18, far: 10, chin: 34, brow: 16, fans: [120, 3], base: true, feet: "peg", outer: [358, 451, 207] }],
  [/ANTEC PERFORMANCE 1 M/i, { ...TOWER, text: "", pattern: "bars", bars: [6.4, 4], near: 6, far: 6, chin: 6, brow: 6, side: "mesh", feet: "legs", outer: [424, 260, 175] }],
  [/ANTEC CX705 ARGB/i, { form: "pano", dual: true, base: "mesh", ports: "front", feet: "blocks", strip: 10, outer: [460, 466, 222], seen: `${ANTEC}cx705-argb` }],
  [/HAF 500\b/i, { form: "mesh", dual: false, text: "", pattern: "fine", near: 20, far: 20, chin: 26, brow: 20, fans: [180, 2], feet: "wedge", outer: [516, 510, 224], seen: `${COOLCASE}haf-500.html` }],
  [/MASTERBOX MB511 ARGB/i, { form: "mesh", dual: false, text: "", pattern: "fine", near: 32, far: 32, chin: 34, brow: 26, fans: [120, 3], feet: "wedge", lines: HIVE, outer: [496, 469, 217], seen: `${COOLCASE}masterbox-mb511-argb.html` }],
  [/MASTERBOX NR200P/i, { form: "solid", dual: false, text: "", side: "mesh", feet: "wedge", lines: [], outer: [376, 292, 185], seen: `${COOLCASE}masterbox-nr200p.html` }],
  [/MASTERBOX PRO 5 ARGB/i, { form: "glass", dual: false, text: "", near: 26, far: 26, chin: 10, brow: 10, fans: [120, 3], feet: "wedge", lines: [[[-0.03, 0], [-0.03, 1], "light", 2], [[1.03, 0], [1.03, 1], "light", 2]], outer: [500, 475, 223], seen: `${COOLCASE}masterbox-pro-5-argb.html` }],
  [/MASTERBOX TD500 CRYSTAL/i, { form: "glass", dual: false, text: "", near: 24, far: 24, chin: 18, brow: 22, fans: [120, 3], feet: "wedge", outer: [493, 468, 217] }],
  [/MASTERBOX TD500 MESH/i, { form: "mesh", dual: false, text: "", relief: "star", near: 24, far: 24, chin: 18, brow: 26, fans: [120, 3], feet: "wedge", outer: [493, 469, 217], seen: `${COOLCASE}masterbox-td500-mesh.html` }],
  [/MASTERBOX TD300 MESH/i, { form: "mesh", dual: false, text: "", relief: "star", near: 14, far: 14, chin: 18, brow: 24, fans: [120, 2], base: true, feet: "wedge", outer: [433, 420.5, 210], seen: `${COOLCASE}td300-mesh.html` }],
  [/LANCOOL 206/i, { ...LANCOOL, chin: 30, brow: 22, near: 9, far: 9, outer: [462, 488.2, 220], seen: `${LIANLI}lancool-206/` }],
  [/LANCOOL 207 DIGITAL/i, { ...LANCOOL, chin: 92, brow: 9, near: 12, far: 12, fans: [140, 2], screen: true, outer: [455.6, 456, 219], seen: `${LIANLI}lancool-207-digital/` }],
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
  [/PA602/i, { ...PROART, text: "PROART", bars: [16.4, 6], big: 2, outer: [593, 560, 245], seen: `${ASUS_CASE}proart/proart-pa602/` }],
  [/PA401.*WOOD.*BLACK, GLASS/i, { ...PROART, text: "", brow: 14, bars: [17, 10.5], wood: true, trim: 0x2a221d, base: true, feet: "peg", seen: `${ASUS_CASE}proart/proart-pa401-wood-edition-tempered-glass-panel/` }],
  [/PA401/i, { ...PROART, text: "", brow: 14, bars: [17, 10.5], wood: true, trim: 0xa88a66, base: true, feet: "peg" }],
  [/GT301\b/i, { form: "mesh", dual: false, text: "", pattern: "round", near: 42, far: 42, chin: 44, brow: 44, fans: [120, 3], base: true, feet: "wedge", lines: [[[-0.1, 0.94], [1.1, 0.68], "ridge", 14], [[-0.1, 0.46], [1.1, 0.66], "ridge", 24], [[-0.1, 0.36], [1.1, 0.1], "ridge", 14]], outer: [426, 482, 214], seen: `${ASUS_CASE}tuf-gaming/tuf-gaming-gt301/` }],
  [/GT302\b/i, { form: "mesh", dual: false, text: "", pattern: "open", near: 14, far: 26, chin: 10, brow: 40, fans: [140, 3], base: false, feet: "wedge", outer: [485, 520, 235], seen: `${ASUS_CASE}tuf-gaming/tuf-gaming-gt302-argb/` }],
  [/HELIOS II\b/i, { form: "glass", dual: false, text: "", near: 9, far: 9, chin: 9, brow: 9, fans: [140, 3], feet: "blocks", outer: [591, 565, 250] }],
  [/GT502/i, { form: "pano", dual: true, ports: "post", raised: "TUF GAMING", feet: "blocks", seen: "https://www.asus.com/my/motherboards-components/cases/tuf-gaming/tuf-gaming-gt502/" }],
  [/\bH5 FLOW/i, { form: "mesh", pattern: "fine", text: "NZXT", chin: 44, brow: 5, near: 5, far: 5, base: "mesh", feet: "legs", fans: [120, 2], outer: [430, 465, 225], seen: "https://nzxt.com/products/h5-flow" }],
  [/\bH7 FLOW/i, { form: "mesh", pattern: "fine", text: "NZXT", chin: 48, brow: 5, near: 5, far: 5, feet: "legs", fans: [120, 3], outer: [468, 544, 244], seen: "https://nzxt.com/products/h7-flow" }],
  [/FRACTAL.*NORTH(?! XL)/i, { slats: [18.6, 9.6], solid: 78, feet: "peg", seen: "https://www.fractal-design.com/products/cases/north-series/north/north-chalk-white/" }],
  [/CORSAIR.*\b4000D/i, { rim: 27, feet: "wedge", seen: "https://www.corsair.com/us/en/p/pc-cases/cc-9011200-ww/4000d-airflow-tempered-glass-mid-tower-atx-case-black-cc-9011200-ww" }],
  [/FRACTAL.*NORTH XL/i, { slats: [18.6, 9.6], solid: 78, feet: "peg" }],
  [/LANCOOL 217 INF/i, { form: "solid", text: "LIAN LI", portholes: 2, pattern: "none", near: 9, far: 9, chin: 22, brow: 12, base: true, feet: "blocks", outer: [482, 503, 238], seen: `${LIANLI}lancool-217-inf/` }],
  [/LANCOOL 217/i, { form: "mesh", pattern: "bars", bars: [19, 9], text: "", near: 13, far: 13, chin: 13, brow: 13, frame: 0x6b4f3c, big: 2, base: true, feet: "blocks", outer: [482, 503, 238], seen: `${LIANLI}lancool-217/` }],
  [/VECTOR V150/i, { form: "solid", dual: false, text: "LIAN LI", portholes: 2, pattern: "none", near: 9, far: 9, chin: 22, brow: 12, base: true, feet: "blocks", outer: [470, 443.9, 221.5], seen: `${LIANLI}vector-v150inf/` }],
  [/VECTOR V100R? MINI/i, { form: "pano", dual: true, sides: 3, base: true, feet: "wedge", strip: 22, outer: [436, 443.9, 221.5], seen: `${LIANLI}vector-v100-mini/` }],
  [/VECTOR V100/i, { form: "pano", dual: true, sides: 3, base: true, feet: "wedge", strip: 16, outer: [446, 484.7, 235.5], seen: `${LIANLI}vector-v100/` }],
  [/LIAN LI.*SUP01/i, { form: "mesh", dual: false, pattern: "fine", text: "", near: 5, far: 5, chin: 104, brow: 5, base: true, feet: "blocks", lines: [[[-0.02, -0.01], [1.02, -0.01], "light", 3]], outer: [403.5, 534, 212], seen: `${LIANLI}sup-01/` }],
  [/LIAN LI.*A4[- ]?H2O/i, { form: "solid", dual: false, text: "", side: "mesh", ports: "side", lines: [], outer: [326, 244, 140] }],
  [/O11 VISION[ -]*M\b/i, { form: "pano", dual: true, roof: false, sides: 0, below: 0, feet: "wedge", outer: [419.6, 395.2, 275.1], seen: `${LIANLI}o11-vision-m/` }],
  [/O11 VISION COMPACT/i, { bare: true, ports: "front", sides: 0, below: 0, feet: "wedge", outer: [447.5, 446.4, 287.5], seen: `${LIANLI}o11-vision-compact/` }],
  [/O11 DYNAMIC MINI V2 FLOW/i, { form: "pano", dual: true, ports: "front", feet: "blocks", outer: [423.6, 392, 273.3] }],
  [/O11 DYNAMIC MINI V2/i, { form: "pano", dual: true, sides: 0, below: 0, ports: "front", feet: "blocks", outer: [423.6, 392, 273.3], seen: `${LIANLI}o11-dynamic-mini-v2/` }],
  [/LIAN LI.*(O11|011) DYNAMIC MINI/i, { form: "pano", dual: true, sides: 0, below: 0, feet: "wedge", outer: [420, 380, 269.5] }],
  [/LIAN LI.*PC-?(O11|011) DYNAMIC/i, { form: "pano", dual: true, sides: 0, below: 0, ports: "post", feet: "wedge" }],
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
//   corners  bright plates at the corners of the face; face: "lines" are thin bright lines between the fans,
//           "panels" bright plates between and beside them, "slash" bright slanted plates, "plain" nothing
const PRIME = { windows: [[0.08, 0.43], [0.54, 0.93]], edge: [["chip", 0.22, 0.32], ["PRIME", 0.7, 0.46, "dark"]], back: "prime", vent: "open", face: "lines" };
const DUAL = { windows: [[0.1, 0.48], [0.56, 0.86]], edge: [["chip", 0.22, 0.34], ["ASUS", 0.58, 0.17]], back: "dual", vent: "open", face: "panels" };
const TUF = { shell: 0x494b50, windows: [[0.1, 0.4], [0.46, 0.68], [0.76, 0.93]], edge: [["chip", 0.48, 0.3]], back: "tuf", vent: "truss", corners: true };
const EPIC = { edge: [["chip", 0.3, 0.34], ["PNY", 0.76, 0.12]], back: "wave", vent: "arrow" };
const ASUS = "https://www.asus.com/motherboards-components/graphics-cards/";
const CARDS = [
  [/ASUS PRIME.*RTX 5060(?! Ti)/i, { ...PRIME, face: "plain", seen: `${ASUS}prime/prime-rtx5060-o8g/` }],
  [/ASUS PRIME.*RTX 5060 Ti/i, { ...PRIME, seen: `${ASUS}prime/prime-rtx5060ti-o16g/` }],
  [/ASUS PRIME.*RTX 5070 Ti/i, { ...PRIME, seen: `${ASUS}prime/prime-rtx5070ti-o16g/` }],
  [/ASUS PRIME.*RTX 5070/i, { ...PRIME, seen: `${ASUS}prime/prime-rtx5070-o12g/` }],
  [/ASUS PRIME.*RTX 5080/i, { ...PRIME, seen: `${ASUS}prime/prime-rtx5080-o16g/` }],
  [/ASUS PRIME.*9070 XT(?!.*WHITE)/i, { ...PRIME, seen: `${ASUS}prime/prime-rx9070xt-o16g/` }],
  [/ASUS PRIME.*9070(?! (XT|EVO))/i, { ...PRIME, seen: `${ASUS}prime/prime-rx9070-o16g/` }],
  [/ASUS PRIME.*9060/i, { ...PRIME, seen: `${ASUS}prime/prime-rx9060xt-o16g/` }],
  [/ASUS PRIME/i, PRIME],
  [/ASUS.*\bDUAL\b.*RTX 5060 Ti|ASUS.*RTX 5060 Ti DUAL/i, { ...DUAL, seen: `${ASUS}dual/dual-rtx5060ti-o8g/` }],
  [/ASUS DUAL.*RTX 5060/i, { ...DUAL, seen: `${ASUS}dual/dual-rtx5060-o8g/` }],
  [/ASUS DUAL.*RTX 5050/i, { ...DUAL, face: "plain", seen: `${ASUS}dual/dual-rtx5050-o8g/` }],
  [/ASUS DUAL.*9060/i, { ...DUAL, face: "plain", edge: [["ASUS", 0.28, 0.17], ["chip", 0.74, 0.32]], seen: `${ASUS}dual/dual-rx9060xt-16g/` }],
  [/ASUS DUAL.*RTX 3050/i, { face: "slash" }],
  [/TUF.*RTX 5070 Ti/i, { ...TUF, seen: `${ASUS}tuf-gaming/tuf-rtx5070ti-o16g-gaming/` }],
  [/TUF.*RTX 5070/i, { ...TUF, seen: `${ASUS}tuf-gaming/tuf-rtx5070-o12g-gaming/` }],
  [/TUF.*RTX 5080/i, { ...TUF, seen: `${ASUS}tuf-gaming/tuf-rtx5080-o16g-gaming/` }],
  [/TUF.*RTX 5090/i, { ...TUF, seen: `${ASUS}tuf-gaming/tuf-rtx5090-o32g-gaming/` }],
  [/TUF.*9070 XT/i, { ...TUF, seen: `${ASUS}tuf-gaming/tuf-rx9070xt-o16g-gaming/` }],
  [/TUF.*(50[6789]0|9070)/i, TUF],
  [/PNY.*RTX 5070(?! Ti).*EPIC-X/i, { ...EPIC, seen: "https://www.pny.com/geforce-rtx-5070-models" }],
];
// Coolers. outer: an air cooler's height, depth (with its fans, along the air) and width; a radiator's length, width and thickness.
//   body    depth and width for the drawing, from the pictures, where the maker gives no size
//   fan     size of the fan; thick: its depth; round: no square frame; blade: its colour; glow: "blades", "ring" or null
//   set     "single", "pull" (a second fan behind) or "twin" (two blocks with a fan between them)
//   fins, pipes, pipe   colours of the fins and the pipes, and how many pipes; tips: their ends stand out of the top
//   roof    "plain", "grooves", "trace", "mirror", "slash", "hive", "ribs" or "bare" (only fins)
//   mark    the six-sided mark of Cooler Master on the roof
//   house   the front fan stands in a housing as high as the block; face: the colour of its front
//   dome    a round cooler that blows down
// Liquid:  head [form, width, height above the board]: "round", "cube", "square", "hex" or "panel" (then also its height)
//   art     "mirror", "arc", "rim", "full", "vrm", "stripes", "screen", "digits" or "text"
//   edge    lights of the fans: "strip" along their sides, "corner" across their corners
const COOL = "https://www.antec.com/product/cooling/";
const CM = "https://www.coolermaster.com/en-global/products/";
const COPPER = 0xb9714a;
const ALUMINIUM = 0xc3c8cf;
const SMOKE = 0x3b3f48;
const APEX = { mark: true, set: "pull", roof: "plain", house: true, blade: 0x26282c, pipes: 6, outer: [159, 114, 127] };
const V8 = { set: "twin", roof: "ribs", thick: 30, blade: 0x3a3c40, pipes: 6, outer: [167.3, 138.95, 136.47] };
const HYPER = { mark: true, roof: "bare", tips: true, pipes: 4 };
const KRAKEN = { head: ["round", 80, 60], art: "screen", rim: true };
const HYDRO = { head: ["round", 91, 62], art: "screen", rim: true, outer: [400, 122, 24] };
const CORE = { art: "screen" };
const COOLERS = [
  [/ANTEC A30\b/i, { fan: 92, round: true, blade: SMOKE, fins: ALUMINIUM, pipe: COPPER, pipes: 2, tips: true, roof: "bare", body: [66, 92] }],
  [/ANTEC A35/i, { fan: 92, glow: "blades", fins: 0xe2e5e9, pipe: COPPER, pipes: 2, tips: true, roof: "bare", outer: [128, 61, 90], seen: `${COOL}a35-frgb.php` }],
  [/ANTEC A40\b/i, { fan: 92, blade: SMOKE, smoke: true, fins: 0x8d939c, pipe: 0x9aa0a8, pipes: 4, tips: true, roof: "bare", cap: 0x565c66, body: [76, 100] }],
  [/ANTEC C40\b/i, { fan: 92, blade: SMOKE, smoke: true, fins: 0x9a9fa7, pipe: 0x9aa0a8, pipes: 4, tips: true, roof: "bare", cap: 0x24262a, body: [76, 100] }],
  [/ANTEC C400/i, { fan: 120, blade: SMOKE, smoke: true, fins: 0xa9aeb6, pipe: COPPER, pipes: 4, tips: true, roof: "bare", cap: 0x24262a, body: [76, 123] }],
  [/ANTEC A400/i, { fan: 120, glow: "ring", blade: 0x1d1f23, fins: ALUMINIUM, pipe: COPPER, pipes: 4, tips: true, roof: "grooves", outer: [155, 76, 125], seen: `${COOL}a400-rgb` }],
  [/ANTEC F400/i, { glow: "blades", fins: ALUMINIUM, pipe: COPPER, pipes: 4, roof: "trace", house: true, outer: [157, 90, 120], seen: `${COOL}f400-argb.php` }],
  [/ANTEC F600/i, { glow: "blades", pipes: 6, roof: "mirror", house: true, outer: [154, 95, 120], seen: `${COOL}f600-argb.php` }],
  [/ANTEC F620/i, { set: "twin", glow: null, blade: 0x1d1f23, pipes: 6, roof: "slash", house: true, outer: [157, 136, 120], seen: `${COOL}f620-digital-pro.php` }],
  [/FRIGUSAIR 400/i, { glow: "blades", pipes: 4, roof: "hive", outer: [158, 75, 125], seen: `${COOL}frigusair-400-argb` }],
  [/ANTEC.*\bT120$/i, { dome: true, glow: "blades", outer: [82, 130, 130], seen: `${COOL}t120` }],
  [/ARCTIC Freezer 36/i, { set: "pull", fins: 0x8d929a, pipe: COPPER, pipes: 4, roof: "plain", blade: 0x1a1b1e, outer: [159, 104, 126], seen: "https://www.arctic.de/en/Freezer-36/ACFRE00121A" }],
  [/V8 ACE/i, { ...V8, seen: `${CM}v8-ace-3dhp.html` }],
  [/HYPER 612 APEX(?! PRO)|MAP-T6PN-225PK/i, { ...APEX, face: 0x8f949b, seen: `${CM}hyper-612-apex.html` }],
  [/HYPER 612 APEX/i, { ...APEX, face: 0xb9bdc3 }],
  [/HYPER 622 HALO/i, { mark: true, set: "twin", glow: "blades", roof: "plain", pipes: 6, outer: [157, 137, 125], seen: `${CM}hyper-622-halo-black.html` }],
  [/HYPER 212 HALO/i, { glow: "blades", ...HYPER, roof: "plain", tips: false, outer: [154, 73, 124] }],
  [/HYPER 212 SPECTRUM/i, { ...HYPER, glow: "blades", fins: ALUMINIUM, pipe: ALUMINIUM, outer: [152, 73, 124], seen: `${CM}hyper-212-spectrum-v3.html` }],
  [/LIQUID FREEZER III/i, { head: ["round", 91, 68.5], art: "vrm", glow: null, blade: 0x1a1b1e, outer: [398, 120, 38] }],
  [/ANTEC SKELETON/i, { head: ["cube", 67.5, 66], art: "arc", glow: "blades", outer: [397, 120, 27], seen: `${COOL}skeleton360-argb.php` }],
  [/ANTEC LUNA/i, { head: ["round", 74.5, 60], art: "mirror", glow: "blades", outer: [397, 120, 27], seen: `${COOL}luna360-argb.php` }],
  [/ANTEC ULTRA ?360/i, { head: ["square", 73, 58], art: "text", rim: true, glow: "blades", outer: [397, 120, 27], seen: `${COOL}ultra360-argb.php` }],
  [/VORTEX VIEW/i, { head: ["panel", 70, 84, 126], art: "screen", glow: null, blade: 0x1d1f23, outer: [394, 120, 27], seen: `${COOL}vortex-view-360.php` }],
  [/OMNI MATRIX/i, { head: ["round", 69, 59], art: "full", glow: null, blade: 0x1d1f23, edge: "strip", outer: [395, 120, 27], seen: `${COOL}omni-matrix-360-argb.php` }],
  [/ANTEC SYMPHONY/i, { head: ["square", 67, 64], art: "stripes", glow: "blades", outer: [277, 120, 27], seen: `${COOL}symphony-240-argb` }],
  [/KRAKEN ELITE 360 RGB/i, { ...KRAKEN, glow: "blades", outer: [401, 120, 27], seen: "https://nzxt.com/products/kraken-360-elite-rgb-1" }],
  [/KRAKEN PLUS 360 RGB/i, { head: ["soft", 76, 60], art: "screen", glow: "blades", outer: [394, 120, 27], seen: "https://nzxt.com/products/kraken-plus-360-rgb" }],
  [/HYDROSHIFT II LCD-C.*360TL/i, { ...HYDRO, glow: null, blade: 0x1a1b1e, edge: "corner", seen: "https://lian-li.com/product/hydroshift-ii/" }],
  [/HYDROSHIFT II LCD.*360TL/i, { ...HYDRO, glow: null, blade: 0x1a1b1e, edge: "corner" }],
  [/HYDROSHIFT II LCD/i, { ...HYDRO, glow: "blades" }],
  [/HYDROSHIFT II OLED.*360TL/i, { edge: "corner", glow: null, blade: 0x1a1b1e }],
  [/GALAHAD II TRINITY PERF/i, { head: ["round", 72, 60], art: "text", inner: true, glow: null, blade: 0x1f2125 }],
  [/CORE LCD 6/i, { ...CORE, head: ["panel", 152, 84, 82], glow: "blades" }],
  [/CORE LCD 360 4/i, { ...CORE, head: ["panel", 90, 84, 90] }],
  [/CORE NEX DIGITAL/i, { head: ["hex", 76, 60], art: "digits", glow: "blades" }],
  [/\bATMOS\b/i, { head: ["hex", 78, 60], art: "rim", rim: true, glow: "blades" }],
  [/ELITE LIQUID/i, { head: ["soft", 72, 60], art: "ring", glow: "blades" }],
];
// Memory. Points are parts of the stick's length (from its left end, contacts down) and of its height (from the contacts).
//   plate   the outline of the side plate; over: plates on it, [colour, points]; colours are "light", "skin", "dark", "pale" or a number
//   crown   the outline of the light between the plates; words: [text, middle, height, size, length, "dark"]
//   outer   height, length and thickness
const KLEVV = "https://www.klevv.com/ken/products_details/memory/";
const PATRIOT = "https://www.patriotmemory.com/products/";
const bar = (from, to, low, high) => [[from, low], [to, low], [to, high], [from, high]];
const STICKS = [
  [/KLEVV.*CRAS V RGB/i, { plate: [[0.01, 0.1], [0.99, 0.1], [0.99, 0.96], [0.7, 0.96], [0.66, 0.9], [0.32, 0.9], [0.28, 0.96], [0.01, 0.96]], crown: bar(0.012, 0.988, 0.6, 1), over: [["skin", [[0.01, 0.66], [0.25, 0.66], [0.33, 0.83], [0.66, 0.83], [0.74, 0.66], [0.99, 0.66], [0.99, 0.95], [0.01, 0.95]]], ["light", [[0.33, 0.77], [0.66, 0.77], [0.68, 0.81], [0.31, 0.81]]]], words: [["CRAS V RGB", 0.5, 0.71, 4, 24], ["KLEVV", 0.12, 0.24, 6, 20]], outer: [44, 133.3, 8], seen: `${KLEVV}Klevv_CrasVRGB` }],
  [/KLEVV.*FIT V/i, { plate: [[0.03, 0.1], [0.97, 0.1], [0.97, 0.86], [1, 0.88], [1, 0.95], [0.93, 0.95], [0.92, 1], [0.8, 1], [0.78, 0.94], [0.74, 0.94], [0.72, 1], [0.28, 1], [0.26, 0.94], [0.21, 0.94], [0.19, 1], [0.07, 1], [0.06, 0.95], [0, 0.95], [0, 0.88], [0.03, 0.86]], over: [["skin", bar(0.05, 0.95, 0.2, 0.84)], ...[0.24, 0.32, 0.4].map((low) => ["dark", bar(0.06, 0.94, low, low + 0.03)])], words: [["KLEVV", 0.14, 0.66, 5.5, 17], ["FIT V", 0.88, 0.68, 3.6, 10]], outer: [33.21, 136.34, 6.2], seen: `${KLEVV}Klevv_FITV` }],
  [/KLEVV.*BOLT V/i, { plate: [[0.02, 0.1], [0.98, 0.1], [0.98, 0.88], [1, 0.9], [1, 0.96], [0.98, 1], [0.76, 1], [0.73, 0.97], [0.27, 0.97], [0.24, 1], [0.02, 1], [0, 0.96], [0, 0.9], [0.02, 0.88]], over: [["skin", bar(0.02, 0.98, 0.58, 0.96)], ["dark", [[0.21, 0.66], [0.27, 0.86], [0.73, 0.86], [0.79, 0.66], [0.78, 0.66], [0.725, 0.83], [0.275, 0.83], [0.22, 0.66]]]], words: [["BOLT V", 0.5, 0.72, 4, 14], ["KLEVV", 0.12, 0.3, 6, 20], ["DDR5", 0.93, 0.8, 3.4, 9]], outer: [34, 137.8, 8], seen: `${KLEVV}Klevv_BoltV` }],
  [/KLEVV.*URBAN\w* V RGB/i, { plate: [[0.03, 0.1], [0.97, 0.1], [0.97, 0.54], [1, 0.58], [1, 0.88], [0.975, 0.96], [0.025, 0.96], [0, 0.88], [0, 0.58], [0.03, 0.54]], crown: [[0.03, 0.7], [0.97, 0.7], [0.97, 1], [0.03, 1]], over: [...[0.16, 0.25, 0.34, 0.43, 0.51].map((low) => ["dark", bar(0.035, 0.965, low, low + 0.025)]), ["skin", [[0.33, 0.95], [0.38, 0.8], [0.62, 0.8], [0.67, 0.95]]]], words: [["URBANE V RGB", 0.5, 0.87, 4, 26], ["KLEVV", 0.12, 0.83, 5.5, 17]], outer: [42.5, 138.95, 8.2], seen: `${KLEVV}Klevv_UrbaneVRGB` }],
  [/VIPER VENOM/i, { body: 0x2a2b2e, plate: [[0.01, 0.1], [0.99, 0.1], [0.985, 0.6], [1, 0.66], [1, 0.82], [0.56, 0.84], [0.55, 0.96], [0.03, 0.96], [0, 0.86], [0, 0.6], [0.01, 0.55]], crown: bar(0.005, 0.995, 0.6, 1), over: [["pale", [[0.56, 0.86], [0.6, 0.86], [0.7, 0.62], [0.88, 0.62], [0.9, 0.8], [1, 0.8], [0.985, 0.18], [0.9, 0.18], [0.88, 0.14], [0.84, 0.14]]], ["light", [[0.3, 0.95], [0.35, 0.95], [0.38, 0.86], [0.33, 0.86]]], ["light", [[0.41, 0.95], [0.46, 0.95], [0.49, 0.86], [0.44, 0.86]]], ...[0.28, 0.35, 0.42].map((u) => ["dark", [[u, 0.74], [u + 0.03, 0.74], [u + 0.13, 0.38], [u + 0.1, 0.38]]])], words: [["VIPER", 0.84, 0.48, 7, 24, "red"]], seen: `${PATRIOT}viper-venom-ddr5-performance-ram` }],
  [/VIPER ELITE 5 RGB/i, { body: 0xe4e6ea, plate: [[0.01, 0.12], [0.96, 0.12], [0.99, 0.2], [0.99, 0.92], [0.5, 0.92], [0.44, 0.9], [0.02, 0.6], [0.01, 0.55]], crown: [[0.005, 0.5], [0.995, 0.8], [0.995, 1], [0.06, 1], [0.005, 0.9]], over: [["dark", [[0.02, 0.62], [0.02, 0.84], [0.4, 0.94], [0.5, 0.93], [0.28, 0.74]]], ["dark", bar(0.01, 0.97, 0.1, 0.15)]], words: [["VIPER", 0.17, 0.78, 6, 24]] }],
];
// Motherboards of ATX and Micro-ATX size, after the pictures of their lines. The places of slots and drives stay general,
// so none of them counts as checked.
//   line    which covers are drawn; skin: the colour of the covers; mark: the word on the rear cover; slashes: printed on the board
const BOARDS = [
  [/ROG (MAXIMUS|CROSSHAIR)/i, { line: "hero", mark: "ROG" }],
  [/ROG STRIX/i, { line: "strix", mark: "STRIX" }],
  [/\bTUF\b/i, { line: "tuf", mark: "TUF GAMING" }],
  [/ASUS PROART/i, { line: "proart", mark: "ProArt", skin: 0x26272b }],
  [/ASUS PRIME (A520|H[4-8]10|B\d+M-[KR]\b)/i, { line: "slim", mark: "PRIME", slashes: true }],
  [/ASUS PRIME/i, { line: "prime", mark: "ASUS", slashes: true }],
];
// Power supplies. Without a grille named here, the drawing has the usual rings.
//   outer   depth (away from the back wall), height, width, in mm
//   grille  slots, mesh, hex, squares, slats, cross, facets or rings; frame: a bright frame around it; badge: the plate in the middle, or "corner"
//   shelf   a low step behind the body that carries the sockets (the sockets look the same way as the fan)
//   band    the label on the side: [colour, colour of the letters, the large word, the small line], % stands for the wattage
const COOLERMASTER = "https://www.coolermaster.com/en-global/products/";
const ANTEC_PSU = "https://www.antec.com/product/power/";
const ATX140 = [140, 86, 150];
const ATX150 = [150, 86, 150];
const ATX160 = [160, 86, 150];
const SFX100 = [100, 63.5, 125];
const SUPERFLOWER = "https://www.super-flower.com.tw/products-detail/";
const SUPPLIES = [
  [/SUPER FLOWER.*LEADEX VIII PRO/i, { grille: "weave", band: [null, null, "LEADEX VIII", "SUPER FLOWER"], sockets: "end", outer: [125, 86, 150], seen: `${SUPERFLOWER}LVIII-P-PRO/` }],
  [/SUPER FLOWER.*LEADEX VII PRO/i, { grille: "weave", band: [null, null, "LEADEX VII", "SUPER FLOWER"], sockets: "end", outer: ATX150, seen: `${SUPERFLOWER}LVII-P-PRO/` }],
  [/SUPER FLOWER.*LEADEX (III|SE)\b/i, { grille: "weave", band: [null, null, "LEADEX", "SUPER FLOWER"], sockets: "end" }],
  [/SUPER FLOWER.*ZILLION DB/i, { grille: "slats", band: [0x0c0d0f, "#f2f3f5", "%W", "ZILLION"], outer: ATX140 }],
  [/SUPER FLOWER.*ZILLION SFX/i, { grille: "slats", band: [0x0c0d0f, "#f2a11c", "ZILLION", "SUPER FLOWER"], sockets: "end", outer: SFX100 }],
  [/ANTEC.*(NE(850|1000|1300)G ?M|NEO ?ECO? .*(850|1000|1300)G M).*ATX ?3\.1/i, { grille: "slots", badge: "ANTEC", band: [0xe0a81c, "#15171a", "NeoECO", "NE%G M"], sockets: "end", outer: ATX140, seen: `${ANTEC_PSU}ne1000g-m-atx3` }],
  [/ANTEC.*(NE(850|1000|1300)G ?M|NEO ?ECO? .*(850|1000|1300)G M).*ATX ?3/i, { grille: "slots", badge: "ANTEC", band: [0xe0a81c, "#15171a", "NeoECO", "NE%G M"], sockets: "end" }],
  [/ANTEC.*CSK ?-?(PRO )?(850|1000).*PRO|ANTEC.*CSK PRO/i, { grille: "slots", band: [0x101113, "#f2f3f5", "CSK Pro", "%W"], sockets: "half", outer: ATX140, seen: `${ANTEC_PSU}csk-pro-atx-3-1-1000` }],
  [/ANTEC.*CSK ?650W?\b(?! ?DC)/i, { grille: "rings", badge: "gold", band: [0xf0c000, "#15171a", "CSK", "%W"], sockets: "loose", outer: ATX140, seen: `${ANTEC_PSU}csk-650-bronze` }],
  [/ANTEC.*HCG.*PRO PLATINUM/i, { grille: "slots", badge: "ANTEC", band: [0x17191c, "#f2f3f5", "HCG PRO", "%"], sockets: "end", outer: ATX160, seen: `${ANTEC_PSU}hcg1000-pro-platinum-atx31` }],
  [/ANTEC.*(HCG(750|850)GOLD|HIGH CURRENT GAMER.*GOLD)/i, { grille: "hex", badge: "ANTEC", band: [0x26282c, "#e3b32c", "HCG", "%"], sockets: "end", outer: ATX140, seen: `${ANTEC_PSU}hcg-gold850` }],
  [/ANTEC.*SIGNATURE PLATINUM/i, { grille: "hex", frame: 0xb9bdc4, band: [0x1f2124, "#f2f3f5", "Signature", "PLATINUM"], sockets: "end", outer: [170, 86, 150], seen: `${ANTEC_PSU}signature-platinum-1300` }],
  [/LIAN LI.*EDGE PLATINUM V2/i, { grille: "facets", badge: "corner", shelf: [32, 20], outer: [182, 86, 150], seen: `${LIANLI}edge-platinum-v2/` }],
  [/LIAN LI.*EDGE.*PLATINUM/i, { grille: "mesh", badge: "corner", shelf: [32, 20], outer: [182, 86, 150], seen: `${LIANLI}edge/` }],
  [/LIAN LI.*EDGE/i, { grille: "mesh", badge: "corner", shelf: [32, 20], outer: [182, 86, 150] }],
  [/LIAN LI.*\bRS ?(HUB )?\d{4}/i, { grille: "squares", badge: "LIAN LI", band: [null, null, "RS%G", "Rotational Shift Power Supply"], sockets: "end", outer: ATX150, seen: `${LIANLI}rs/` }],
  [/LIAN LI.*\bSX ?\d+/i, { grille: "facets", badge: "corner", sockets: "end", outer: ATX140, seen: `${LIANLI}sx-platinum/` }],
  [/LIAN LI.*\bSP(850|1000)P?\b.*PLATINUM/i, { grille: "slats", badge: "corner", band: [null, null, "SP%P", "LIAN LI"], sockets: "end", outer: SFX100, seen: `${LIANLI}sp-platinum/` }],
  [/LIAN LI.*\bSP(750|850) V2/i, { grille: "slats", badge: "edge", band: [null, null, "SP%", "LIAN LI"], sockets: "end", outer: SFX100, seen: `${LIANLI}sp-v2/` }],
  [/LIAN LI.*\bRB\b/i, { grille: "cross", badge: "LIAN LI", band: [null, null, "RB0%B", "LIAN LI"], sockets: "loose", outer: ATX150, seen: `${LIANLI}rb-psu/` }],
  [/COOLER MASTER.*GX III/i, { grille: "hex", badge: "mark", band: [null, null, "GX III %W", ""], sockets: "end", outer: ATX160, seen: `${COOLERMASTER}gx-iii-gold-1250.html` }],
  [/COOLER MASTER.*ELITE.*(GOLD|PLATINUM)/i, { grille: "hex", band: [0x4a474b, "#f2f3f5", "ELITE %", ""], sockets: "end" }],
  [/COOLER MASTER.*V850 SFX GOLD/i, { grille: "rings", badge: "mark", band: [0x2a2d31, "#f2f3f5", "V850", ""], sockets: "end", outer: SFX100, seen: `${COOLERMASTER}v850-sfx-gold.html` }],
  [/ASUS ROG STRIX 1200W PLATINUM/i, { outer: ATX160 }],
  [/ASUS (TUF GAMING (550|650|750|850|1000|1200)W|AP-\d+G)/i, { outer: ATX150 }],
];
// Drives after the pictures of their makers. The label is a finish, so all drives of one size keep one body.
//   label   how the label is laid out: wd, arc (Seagate), data (Ultrastar), and for M.2: wedge, black, rays, samsung, lexar
//   tint    the colours of the label, name and sub the words on it; the capacity comes from the product
// A part number is listed with "seen" only when the maker's page names it next to the picture.
const WD = "https://www.westerndigital.com/products/internal-drives/";
const SANDISK = "https://www.sandisk.com/products/ssd/internal-ssd/";
const SEAGATE = "https://www.seagate.com/products/";
const SAMSUNG = "https://www.samsung.com/uk/memory-storage/nvme-ssd/";
const LEXAR = "https://americas.lexar.com/product/";
const DISK = [147, 101.6, 26.1];
const M2 = [80, 22, 2.3];
const line = (found, seen, url, outer, style) => [[seen, { ...style, outer, seen: url }], [found, style]];
const wd = (name, sub, ...tint) => ({ label: "wd", name, sub, tint });
const arc = (name, ...tint) => ({ label: "arc", name, tint });
const DRIVES = [
  [/PORTABLE|\bT7\b|CREATOR PRO|PROFESSIONAL GO|2230/i, {}],
  ...line(/PURPLE PRO|WD\d+PURP/i, /WD(102|122)PURP/i, `${WD}wd-purple-pro-sata-hdd`, DISK, wd("WD Purple Pro", "3.5\" Surveillance HDD", "#5b2a9d", "#3f1c78", "#4c2289")),
  ...line(/WD.*PURPLE|DIGITAL.*PURPLE/i, /WD(23|43|44|64|85)PURZ/i, `${WD}wd-purple-sata-hdd`, DISK, wd("WD Purple", "3.5\" Surveillance HDD", "#5b2a9d", "#3f1c78", "#4c2289")),
  ...line(/WD RED PRO|WD\d+FFBX/i, /WD(4006|8006)FFBX/i, `${WD}wd-red-pro-sata-hdd`, DISK, wd("WD Red Pro", "3.5\" NAS HDD", "#d3102c", "#8a0d20", "#b30e26")),
  ...line(/RED PLUS/i, /WD80EFPX/i, `${WD}wd-red-plus-sata-3-5-hdd`, DISK, wd("WD Red Plus", "3.5\" NAS HDD", "#d3102c", "#8a0d20", "#b30e26")),
  [/WD RED/i, wd("WD Red", "3.5\" NAS HDD", "#d3102c", "#8a0d20", "#b30e26")],
  ...line(/WD GOLD/i, /WD8005FRYZ/i, `${WD}wd-gold-sata-hdd`, DISK, wd("WD Gold", "Enterprise Class SATA HDD", "#b39a1c", "#84700f", "#a08813")),
  ...line(/WD GREEN SN3000/i, /WDS200T4G0E/i, `${SANDISK}wd-green-sn3000-nvme-ssd`, M2, { label: "wedge", name: "WD Green SN3000", sub: "NVMe SSD PCIe 4.0", tint: ["#3fb453", "#257a37"] }),
  [/WD BLUE SN5100/i, { label: "wedge", name: "WD Blue SN5100", sub: "NVMe SSD PCIe 4.0", tint: ["#1c66b4", "#143f78"] }],
  [/WD BLUE.*2\.5"/i, wd("WD Blue", "2.5\" PC HDD", "#1565b8", "#0e437f", "#1157a2")],
  ...line(/WD BLUE(?!.*(SN\d|SA\d|SSD))/i, /WD(20EZBX|40EZAX|40EZZX|60EZAX|80EAAZ)/i, `${WD}wd-blue-desktop-sata-hdd`, DISK, wd("WD Blue", "3.5\" PC HDD", "#1565b8", "#0e437f", "#1157a2")),
  [/HC550.*WUH721816ALE6L4/i, { label: "data", name: "DC HC550", outer: DISK, seen: `${WD}data-center-drives/ultrastar-dc-hc550-hdd` }],
  [/HC580.*WUH722424ALE604/i, { label: "data", name: "DC HC580", outer: DISK, seen: `${WD}data-center-drives/ultrastar-dc-hc580-hdd` }],
  ...["HC320", "HC695", "HC550", "HC580"].map((name) => [new RegExp(name, "i"), { label: "data", name: `DC ${name}` }]),
  [/WD.?BLACK SN850X(?!.*HEATSINK)/i, { label: "black", name: "SN850X", outer: M2, seen: `${SANDISK}wd-black-sn850x-nvme-ssd` }],
  ...line(/OPTIMUS 5100/i, /SDSP5\d+G?T?AN/i, `${SANDISK}sandisk-optimus-5100-internal-nvme-ssd`, M2, { label: "rays", name: "OPTIMUS", sub: "5100", tint: ["#35373d", "#101114"] }),
  [/OPTIMUS 5110/i, { label: "rays", name: "OPTIMUS", sub: "5110", tint: ["#35373d", "#101114"] }],
  [/OPTIMUS GX 7100(?!M)/i, { label: "rays", name: "OPTIMUS GX", sub: "7100", tint: ["#0c0c0e", "#e0202a"], outer: M2, seen: `${SANDISK}sandisk-optimus-gx-7100-internal-nvme-ssd` }],
  [/OPTIMUS GX PRO 8100/i, { label: "rays", name: "OPTIMUS GX PRO", sub: "8100", tint: ["#0c0c0e", "#5c5f66"], outer: M2, seen: `${SANDISK}sandisk-optimus-gx-pro-8100-internal-nvme-ssd` }],
  ...line(/SEAGATE.*(BARRACUDA|ST\d+DM\d)/i, /ST(4000DM004|8000DM004|16000DM001|20000DM001|24000DM001)/i, `${SEAGATE}hard-drives/barracuda-hard-drive/`, DISK, arc("BARRACUDA", "#6cc04a", "#6cc04a", "#6cc04a")),
  ...line(/SEAGATE.*(IRONWOLF|ST\d+(VN|NT)\d)/i, /ST4000VN006/i, `${SEAGATE}nas-drives/ironwolf-hard-drive/`, DISK, arc("IRONWOLF", "#6cc04a", "#da2030", "#da2030")),
  ...line(/SEAGATE.*(SKYHAWK|ST\d+V[XE]\d)/i, /ST(4000VX016|6000VX009|8000VX010)/i, `${SEAGATE}video-analytics/skyhawk-hard-drive/`, DISK, arc("SKYHAWK", "#6cb33f", "#0a9bd8", "#0a9bd8")),
  ...line(/SEAGATE.*(EXOS|ST\d+NM\d)/i, /EXOS M .*ST(28000NM003K|30000NM004K)/i, `${SEAGATE}enterprise-drives/exos/exos-m/`, DISK, arc("EXOS", "#08090a", "#6cc04a", "#ffffff")),
  [/SAMSUNG.*(HEATSINK|MZ-VAP\dT0CW|MZ-V9P\dT0CW)/i, {}],
  ...line(/SAMSUNG.*9100 PRO/i, /MZ-VAP[124]T0B/i, `${SAMSUNG}9100-pro-2tb-nvme-pcie-gen-5-mz-vap2t0bw/`, M2, { label: "samsung", name: "9100", sub: "PRO", tint: ["#e5342b", "#a9adb3"] }),
  ...line(/SAMSUNG.*990 PRO/i, /MZ-V9P[124]T0B/i, `${SAMSUNG}990-pro-2tb-nvme-pcie-gen-4-mz-v9p2t0bw/`, M2, { label: "samsung", name: "990 PRO", sub: "", tint: ["#e5342b", "#15161a"] }),
  ...line(/SAMSUNG.*990 EVO PLUS/i, /MZ-V9S[124]T0B/i, `${SAMSUNG}990-evo-plus-2tb-nvme-pcie-gen-4-mz-v9s2t0bw/`, M2, { label: "samsung", name: "990", sub: "EVO Plus", tint: ["#9fc4ee", "#8d9096"] }),
  ...line(/LEXAR.*(LNM|NM)-?790/i, /LNM-?790X00[12]T/i, `${LEXAR}lexar-nm790-m-2-2280-pcie-gen-4x4-nvme-ssd/`, M2, { label: "lexar", name: "NM790", sub: "M.2 2280 PCIe Gen4x4 NVMe SSD", tint: ["#8b8e92"] }),
  [/LEXAR.*NM620/i, { label: "lexar", name: "NM620", sub: "M.2 2280 PCIe Gen3x4 NVMe SSD", tint: ["#3b3d41"], outer: M2, seen: `${LEXAR}lexar-nm620-m-2-2280-nvme-ssd/` }],
];
const LISTS = { storage: DRIVES, psu: SUPPLIES, case: CASES, gpu: CARDS, cooler: COOLERS, memory: STICKS, motherboard: BOARDS };

export function detail(slot, part) {
  const name = `${part?.manufacturer ?? ""} ${part?.name ?? ""}`.replace(/^(\S+) \1 /i, "$1 ") + (slot === "storage" ? ` ${part?.mpn ?? ""}` : "");
  if (slot === "case" && /FRAME 4000D/i.test(name)) return {};
  return LISTS[slot]?.find(([line]) => line.test(name))?.[1] ?? {};
}
