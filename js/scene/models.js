// The model library: a detailed drawing of each kind of part, built from its measurements, its colour and the look of its
// product line (looks.js). These are EZPC's own illustrations. They are not the makers' models, and the page says so. An
// official model replaces one of them only through data/models-3d.json (see docs/ASSETS.md).
import * as T from "../vendor/three.js";
import { TONE, chamfered, rect, round, workshop } from "./kit.js";
import { detail } from "./details.js";
import { look } from "./looks.js";

export { GLOWS } from "./kit.js";

const PI = Math.PI;
const TURN = PI * 2;
const BLACK = 0x17191e;
const WHITE = TONE.white;
const stated = (part) => TONE[part?.specs?.color?.value] ?? null;
// The colour of a case: the stated one, or the only one that its name gives (WGNN is Cooler Master's code for white).
const finish = (part, none = BLACK) => { const named = new Set((part?.name ?? "").toLowerCase().replace(/-w(?=gnn\b)/, " white ").match(/\b(black|white|silver|gray|beige)\b/g)); return stated(part) ?? (named.size === 1 ? TONE[[...named][0]] : none); };
const pale = (color) => ((color >> 16) & 255) + ((color >> 8) & 255) + (color & 255) > 480;
const ink = (color) => (pale(color) ? "#2a2e36" : "#e4e7ec");
const WALNUT = 0x6b4f3c;
const range = (count) => Array.from({ length: count }, (_, index) => index);

export function library({ glow = 0x2f7bff } = {}) {
  const shop = workshop(glow);
  const { paint, plastic, gloss, metal, rubber, gold, copper, steel, clear, light, halo, mesh, wood, bench, fan, unlit } = shop;
  const nickel = metal(0xc9ced6, 0.2);
  const fin = metal(0xb4bac4, 0.38);
  const dark = plastic(0x15171b);
  // The lines and lettering of a graphics card's back plate, as on the maker's pictures: names as plain text, no logos.
  function backPlate(b, { back, maker }, { L, H, y, white }) {
    const line = white ? plastic(0x8b919b) : nickel;
    const thin = (x, z, w, d) => b.box(line, x, y, z, w, 0.5, d);
    const slope = (x, z, size, angle) => b.tilted(line, x, y + 0.25, z, 0.9, 0.5, size, "Y", angle);
    const color = white ? "#5b616b" : "#dfe3ea";
    if (back === "wave") {
      for (const index of range(12)) b.hose(dark, [[L * 0.05 + index * 1.6, y + 0.1, H * 0.5], [L * 0.16, y + 0.1, H * 0.16 + index * 1.7], [L * 0.34, y + 0.1, H * 0.44 + index * 1.5], [L * 0.52, y + 0.1, H * 0.72 - index * 1.5], [L * 0.67, y + 0.1, H * 0.2 + index * 0.8]], 0.4, { steps: 30, sides: 5 });
      b.sign("+y", L * 0.56, y + 0.6, H * 0.66, L * 0.16, 13, "PNY", { color });
    } else b.sign("+y", L * 0.07, y + 0.6, H * 0.52, H * 0.72, 12, maker === "RADEON" ? "RADEON RX" : "GEFORCE RTX", { color, turn: PI / 2 });
    // The brace behind the processor, with its opening.
    const [cx, cz] = [L * 0.4, H * 0.47];
    if (back !== "dual") {
      for (const way of [-1, 1]) b.tilted(dark, cx, y + 0.7, cz, 7, 1.6, 66, "Y", way * 0.62);
      b.block(dark, cx - 16, y, cz - 19, 32, 2, 38, { axis: "y", r: 4, soft: 0.4 });
      b.block(rubber, cx - 10, y + 1.7, cz - 13, 20, 0.5, 26, { axis: "y", r: 2, soft: 0.1 });
      for (const x of [-6, 0, 6]) for (const z of [-8, 0, 8]) b.box(gold, cx + x - 1.6, y + 2.1, cz + z - 2, 3.2, 0.5, 4);
      for (const x of [-1, 1]) for (const z of [-1, 1]) b.screw("y", cx + x * 19, y + 1.5, cz + z * 26.5, 2.6);
    }
    if (back === "prime") { thin(L * 0.15, H * 0.1, L * 0.55, 0.9); thin(L * 0.15, 3, 0.9, H * 0.1 - 3); thin(4, H * 0.92, L * 0.66, 0.9); thin(L * 0.7, 4, 0.9, H - 8); }
    if (back === "tuf") for (const index of range(7)) for (const [from, to] of [[0.14, 0.29], [0.51, 0.69]]) b.box(dark, L * from, y, H * (0.12 + index * 0.125), L * (to - from), 0.45, 1.6);
    if (back === "dual") {
      b.block(line, cx - 13, y, cz - 13, 26, 0.5, 26, { axis: "y", r: 5, soft: 0.1 });
      b.block(dark, cx - 12, y + 0.1, cz - 12, 24, 0.7, 24, { axis: "y", r: 4, soft: 0.1 });
      for (const [x, z] of [[-24, 24], [22, 24], [22, -24]]) { b.ring(line, "y", cx + x, y + 0.4, cz + z, 5, 0.5, { sides: 6, steps: 24 }); b.screw("y", cx + x, y + 0.3, cz + z, 2.6); }
      slope(cx + 36, cz + 4, 66, 0.9); slope(cx - 30, cz - 4, 40, 0.9); thin(L * 0.62, H * 0.12, L * 0.2, 0.9);
    }
  }

  // A board with its copper tracks and printed marks, drawn once for each colour and size.
  const tracks = (key, color, width, height, seed) => {
    const art = shop.picture(`tracks${key}`, 1024, Math.round((1024 * height) / width), (pen, w, h) => {
      let state = seed;
      const next = () => { state = (state * 16807) % 2147483647; return state / 2147483647; };
      pen.fillStyle = `#${color.toString(16).padStart(6, "0")}`; pen.fillRect(0, 0, w, h);
      const line = pale(color) ? "rgba(90,98,112,.22)" : "rgba(150,165,190,.13)";
      pen.strokeStyle = line; pen.lineWidth = 1.6;
      for (let bundle = 0; bundle < 46; bundle += 1) {
        let x = next() * w; let y = next() * h; const lanes = 3 + Math.floor(next() * 7); const a = 60 + next() * 210; const b = 30 + next() * 120; const way = next() > 0.5 ? 1 : -1; const side = next() > 0.5;
        for (let lane = 0; lane < lanes; lane += 1) { const o = lane * 5; pen.beginPath(); if (side) { pen.moveTo(x, y + o); pen.lineTo(x + a, y + o); pen.lineTo(x + a + b, y + o + b * way); pen.lineTo(x + a * 2, y + o + b * way); } else { pen.moveTo(x + o, y); pen.lineTo(x + o, y + a); pen.lineTo(x + o + b * way, y + a + b); pen.lineTo(x + o + b * way, y + a * 2); } pen.stroke(); }
      }
      pen.fillStyle = pale(color) ? "rgba(120,126,138,.5)" : "rgba(190,200,215,.3)";
      for (let index = 0; index < 420; index += 1) { pen.beginPath(); pen.arc(next() * w, next() * h, 1.6, 0, 7); pen.fill(); }
      pen.strokeStyle = pale(color) ? "rgba(40,44,52,.45)" : "rgba(225,230,238,.34)"; pen.lineWidth = 1.2;
      for (let index = 0; index < 120; index += 1) pen.strokeRect(next() * w, next() * h, 7 + next() * 12, 6 + next() * 7);
    });
    return shop.keep(`trackm${key}`, () => new T.MeshStandardMaterial({ color: art ? 0xffffff : color, map: art, roughness: 0.55, metalness: 0.1 }));
  };

  // Plugs: a block with its two rows of contacts.
  const socket = (b, x, y, z, wide, tall, deep, columns, rows, color = 0x1b1d22) => {
    b.box(plastic(color), x, y, z, wide, tall, deep);
    for (let i = 0; i < columns; i += 1) for (let j = 0; j < rows; j += 1) b.box(rubber, x + (wide / columns) * (i + 0.18), y + (tall / rows) * (j + 0.18), z + deep - 0.3, (wide / columns) * 0.64, (tall / rows) * 0.64, 0.5);
  };

  // Coolers drawn after the maker's pictures (details.js). The air runs along x, the board lies below z = 0.
  const seg = (b, material, [x1, y1], [x2, y2], z, width, high = 0.9) => b.tilted(material, (x1 + x2) / 2, (y1 + y2) / 2, z, Math.hypot(x2 - x1, y2 - y1) + width * 0.6, width, high, "Z", Math.atan2(y2 - y1, x2 - x1));
  // The opening over the fan of a power supply, after the maker's pictures. The fan looks up.
  function grille(b, { grille: kind, badge, frame }, body, white, length, height, depth) {
    const [cx, cz] = [length / 2, depth / 2];
    const r = Math.min(length, depth) / 2 - 7;
    const shade = white ? 0xdfe2e7 : 0x2b2e34;
    const edge = kind === "slats" ? 9 : 6;
    const [w, d] = [length - edge * 2, depth - edge * 2];
    const y = height - 1;
    b.plate(frame ? metal(frame, 0.35) : body, "y", rect(0.4, 0.4, length - 0.8, depth - 0.8, 3), y, 2, { holes: [rect(edge, edge, w, d, 5)], soft: 0.3 });
    b.rod(rubber, "y", cx, y + 0.1, cz, r, 0.2, { sides: 48 });
    for (const index of range(9)) b.tilted(white ? plastic(0xaeb3bc) : plastic(0x24262b), cx + Math.cos((index / 9) * PI * 2) * r * 0.58, y + 0.35, cz + Math.sin((index / 9) * PI * 2) * r * 0.58, r * 0.72, 0.3, r * 0.2, "Y", -(index / 9) * PI * 2 - 0.5);
    b.rod(white ? plastic(0xaeb3bc) : plastic(0x24262b), "y", cx, y + 0.5, cz, r * 0.28, 0.4, { sides: 32 });
    const cell = { slots: ["dash", 13], hex: ["hex", 11], mesh: ["fine", 22], facets: ["fine", 22] }[kind];
    if (cell) b.sheet(mesh(shade, cell[0]), "+y", cx, y + 1.5, cz, w, d, cell[1]);
    // Folded triangles behind the fine mesh, as flat lines that catch the light.
    if (kind === "facets") for (const [x1, z1, x2, z2] of [[0, 0.3, 0.42, 0.46], [0.42, 0.46, 0.3, 0], [0.42, 0.46, 1, 0.2], [0.42, 0.46, 0.56, 0.72], [0.56, 0.72, 1, 0.55], [0.56, 0.72, 0.2, 1], [0.56, 0.72, 0.85, 1], [0, 0.75, 0.56, 0.72]]) {
      const [dx, dz] = [(x2 - x1) * w, (z2 - z1) * d];
      b.tilted(metal(white ? 0xf0f2f5 : 0x474b53, 0.35), edge + ((x1 + x2) / 2) * w, y + 1.7, edge + ((z1 + z2) / 2) * d, Math.hypot(dx, dz), 0.3, 1, "Y", -Math.atan2(dz, dx));
    }
    if (kind === "slats") for (const index of range(11)) b.box(body, edge, y, edge + ((index + 0.5) * d) / 11 - 2.4, w, 2.4, 4.8);
    if (kind === "squares") for (const index of range(10)) {
      b.box(body, edge + ((index + 1) * w) / 11 - 1.1, y, edge, 2.2, 2, d);
      b.box(body, edge, y, edge + ((index + 1) * d) / 11 - 1.1, w, 2, 2.2);
    }
    // Links of three short bars that turn into each other, with a gap where two links meet.
    if (kind === "weave") for (const row of range(Math.ceil(d / 17))) for (const index of range(Math.ceil(w / 19.6))) {
      const [x, z] = [edge + (index + (row % 2 ? 0.95 : 0.45)) * 19.6, edge + (row + 0.5) * (d / Math.ceil(d / 17))];
      for (const turn of range(3)) {
        const way = (turn * PI * 2) / 3 + 0.25;
        const [px, pz] = [x + Math.cos(way) * 4.6, z + Math.sin(way) * 4.6];
        if (px > edge + 4 && px < length - edge - 4 && pz > edge + 4 && pz < depth - edge - 4) b.tilted(body, px, y + 1, pz, 11, 2, 3.4, "Y", -way);
      }
    }
    if (kind === "cross") for (const index of range(8)) for (const side of range(2)) {
      // Four fields of bars, each turned a quarter against its neighbours.
      const step = (index + 0.5) / 8;
      b.box(body, edge + (side * w) / 2, y, edge + (side * d) / 2 + (step * d) / 2 - 2.2, w / 2, 2, 4.4);
      b.box(body, edge + (side * w) / 2 + (step * w) / 2 - 2.2, y, edge + ((1 - side) * d) / 2, 4.4, 2, d / 2);
    }
    for (const x of [edge + 3, length - edge - 3]) for (const z of [edge + 3, depth - edge - 3]) b.screw("y", x, y + 1.8, z, 2.6);
    const color = white ? "#2a2e36" : "#e4e7ec";
    if (badge === "corner") { b.block(metal(white ? 0xc6cbd3 : 0x33363d, 0.3), length - edge - 50, y + 1.8, depth - edge - 17, 46, 1, 13, { axis: "y", r: 2, soft: 0.2 }); b.sign("+y", length - edge - 27, y + 2.95, depth - edge - 10.5, 40, 8, "LIAN LI", { color }); }
    else if (badge === "edge") { b.block(metal(white ? 0xc6cbd3 : 0x33363d, 0.3), cx - 30, y + 1.8, 2.5, 60, 1.1, 11, { axis: "y", r: 2, soft: 0.2 }); b.sign("+y", cx, y + 3.05, 8, 44, 7, "LIAN LI", { color }); }
    else if (badge === "mark") b.rod(metal(0xb9bec7, 0.3), "y", cx, y + 1.8, cz, r * 0.26, 1, { sides: 6 });
    else if (badge) { b.block(white ? body : paint(0x1a1c20), cx - 19, y + 1.8, cz - (badge === "LIAN LI" ? 7 : 15), 38, 1.2, badge === "LIAN LI" ? 14 : 30, { axis: "y", r: 4, soft: 0.3 }); b.sign("+y", cx, y + 3.15, cz, 31, 9, badge, { color }); }
  }
  const run = (b, material, points, z, width, high) => { for (let index = 1; index < points.length; index += 1) seg(b, material, points[index - 1], points[index], z, width, high); };
  function tower(b, group, place, part, d, { body, fanLook, text }) {
    const light3 = pale(body);
    const [height, deep, wide] = [place.height, ...(part.outer ? part.outer.slice(1) : d.body ?? place.size)];
    const size = d.fan ?? 120;
    const thin = d.thick ?? 25;
    const [set, w, front, back] = [d.set ?? "single", wide / 2, deep / 2, -deep / 2];
    const fins = light3 ? paint(0xe6e8ec) : d.fins ? metal(d.fins, 0.36) : paint(0x24262b);
    const pipe = light3 ? paint(0xe2e5e9) : d.pipe === 0xb9714a ? copper : metal(d.pipe ?? 0x24262a, 0.3);
    const skin = light3 ? plastic(body) : paint(body === BLACK ? 0x26282d : body);
    const shade = light3 ? plastic(0xd4d7dc) : plastic(0x191b1f);
    const tip = d.tips ? 8 : 0;
    const cap = d.roof === "bare" ? 1.4 : 8;
    const top = height - tip;
    const from = top - cap - Math.max(size - 14, 80) > 34 ? top - cap - (size - 8) : 34;
    const rear = set === "pull" ? 26 : 0;
    const block = set === "twin" ? (deep - thin - 27) / 2 : deep - thin - 1 - rear;
    const blocks = set === "twin" ? [back, back + block + 26] : [back + rear];
    b.block(nickel, -21, -21, 7.9, 42, 42, 12, { r: 3 });
    b.block(shade, -26, -34, 15, 52, 68, 4, { r: 3 });
    for (const y of [-1, 1]) { b.rod(steel, "z", 0, y * 30, 21, 3.4, 9, { sides: 14 }); b.rod(nickel, "z", 0, y * 30, 27, 2.2, 4, { sides: 8 }); }
    for (const x0 of blocks) {
      const x1 = x0 + block;
      const notch = Math.min(4, block * 0.12);
      const shape = [[x0, -w + 7], [x0 + 5, -w], [x1 - 5, -w], [x1, -w + 7], [x1, -w * 0.5], [x1 - notch, -w * 0.34], [x1 - notch, w * 0.34], [x1, w * 0.5], [x1, w - 7], [x1 - 5, w], [x0 + 5, w], [x0, w - 7], [x0, w * 0.5], [x0 + notch, w * 0.34], [x0 + notch, -w * 0.34], [x0, -w * 0.5]];
      for (let z = from; z < top - cap; z += 2.35) b.plate(fins, "z", shape, z, 0.55, { soft: 0 });
      // Each pipe runs under the processor plate and comes up at both ends of the block.
      const mid = (x0 + x1) / 2;
      const count = d.pipes ?? 4;
      for (const index of range(count)) for (const side of [-1, 1]) {
        const base = (index - (count - 1) / 2) * 6.3;
        const x = mid + (index % 2 ? 1 : -1) * Math.min(8, block * 0.22);
        const y = side * w * (0.42 + 0.4 * (count > 1 ? index / (count - 1) : 0.5));
        b.hose(pipe, [[base, side * 8, 12.5], [base, side * 22, 13], [(base + x) / 2, side * 22 + (y - side * 22) * 0.6, 19], [x, y, from - 3], [x, y, from + 6]], 3, { steps: 20, sides: 10 });
        const end = tip ? top : top - cap; b.rod(pipe, "z", x, y, (from + end) / 2, 3, end - from, { sides: 10 });
        if (tip) { b.rod(pipe, "z", x, y, top + 2, 3, 4, { sides: 12 }); b.rod(pipe, "z", x, y, top + 6, 3, 4, { end: 1.1, sides: 12 }); }
      }
      if (d.roof === "bare") b.plate(d.cap ? metal(d.cap, 0.4) : fins, "z", shape, top - cap, cap, { soft: 0.3 });
      else if (d.roof !== "ribs" && !(d.roof === "plain" && d.house)) b.block(skin, x0 - 0.5, -w, top - cap, block + 1, wide, cap, { r: 3, soft: 1 });
    }
    const wheel = (x, z, edge = size, depth = thin) => {
      const turned = fan(edge, depth, { ...fanLook, ...(d.round ? { frame: null, ring: true } : d.smoke ? { frame: 0x24272d } : {}) });
      turned.rotation.y = PI / 2; turned.position.set(x, 0, z); group.add(turned);
    };
    const level = Math.max(size / 2 + 20, top - size / 2 - (d.house || set !== "single" || d.roof === "bare" ? 1 : 4));
    const frontLevel = set === "twin" || deep > 100 ? Math.min(height - size / 2, Math.max(level, (place.clear ?? 0) + size / 2 + 1)) : level;
    wheel(front - thin / 2, frontLevel);
    if (set === "pull") wheel(back + 12.5, level, size, 25);
    if (set === "twin") wheel(back + block + 13, level, size, 25);
    if (d.round) { const grip = bench(); for (const y of [-1, 1]) for (const z of [-1, 1]) grip.tilted(shade, front - 20, y * size * 0.36, level + z * size * 0.36, 20, 5, 5, "X", 0.785); grip.done(group); }
    // The housing round the front fan, as high as the block.
    if (d.house) {
      const low = frontLevel - size / 2;
      for (const y of [-1, 1]) { b.box(shade, front - thin - 11, y > 0 ? w - 1.2 : -w, low, thin + 10, 1.2, height - low - 1); b.tilted(skin, front - thin - 3, y * (w + 0.2), (low + height) / 2, 1.4, 1, size * 0.55, "Y", 0.28); }
      if (d.roof !== "plain") b.block(skin, front - thin + 1, -w, height - 4, thin - 1, wide, 4, { r: 2, soft: 0.8 });
      if (d.face) { b.plate(light3 ? plastic(0xdfe2e6) : metal(d.face, 0.4), "x", rect(-w, low, wide, height - low - 0.5, 5), front - 1.5, 2.4, { holes: [round(0, frontLevel, size / 2 - 3, 48)], soft: 0.5 }); }
    }
    const [x0] = blocks.slice(-1);
    const z = top + 0.35;
    const word = (x, y, long, tall, words = text) => b.sign("+z", x, y, top + 0.15, long, tall, words, { color: ink(body), turn: PI / 2 });
    if (d.roof === "plain") {
      if (d.house) b.block(skin, back, -w, top - 7.5, deep - (d.face ? 1 : 0), wide, 7.5, { r: 6, soft: 1.2 });
      if (d.house) { b.box(shade, back + 27, -w + 2, top - 0.1, 0.8, wide - 4, 0.3); if (d.mark) b.ring(steel, "z", back + 14, w - 20, top, 6.5, 0.5, { sides: 6, steps: 6 }); } else if (d.mark) for (const x of blocks) b.ring(nickel, "z", x + block / 2, 0, top, 8, 0.6, { sides: 6, steps: 6 }); else word(x0 + block / 2, 0, 40, 9);
    }
    if (d.roof === "grooves") { for (const side of [-1, 1]) for (const index of range(5)) b.box(rubber, x0 + 4, side * (w * 0.4 + index * 8) - 0.7, top - 0.2, block - 8, 1.4, 0.4); word(x0 + block / 2, 0, 34, 8); }
    if (d.roof === "trace" || d.roof === "mirror") {
      const [a, c, v] = [x0 + 2.5, x0 + block - 2.5, w - 3];
      b.block(gloss(light3 ? 0xd9dce1 : 0x07080a), x0 + 1, -w + 1.5, top - 0.3, block - 2, wide - 3, 0.5, { r: 2, soft: 0.1 });
      const at = (u, s) => [a + (c - a) * u, v - 2 * v * s];
      run(b, light, [at(0, 0), at(1, 0), at(1, 1), at(0, 1), at(0, 0)], z, 1.1);
      if (d.roof === "trace") {
        for (const line of [[[0.25, 0], [0.25, 0.14], [0.5, 0.24], [0.5, 0.36]], [[0.8, 0.1], [0.8, 0.3], [0.62, 0.4], [0.62, 0.55], [0.85, 0.66], [0.85, 0.9]], [[0, 0.5], [0.3, 0.6], [0.3, 0.72], [0.55, 0.82]]]) run(b, light, line.map(([u, s]) => at(u, s)), z, 1.3);
      } else { run(b, light, [[0, 0.1], [0.62, 0.17], [0.62, 0.26], [1, 0.3]].map(([u, s]) => at(u, s)), z, 1.6); b.block(skin, a, -v, top - 0.2, (c - a) * 0.6, v * 0.38, 1.6, { r: 2, soft: 0.4 }); }
      word(x0 + block * 0.5, -w * (d.roof === "trace" ? 0.84 : 0.42), 24, 7);
    }
    if (d.roof === "slash") for (const [index, x] of blocks.entries()) {
      for (const [from, to, line, yellow] of [[0.08, 0.3, 0], [0.34, 0.6, 0, true], [0.08, 0.42, 1, true], [0.5, 0.8, 1], [0.08, 0.34, 2], [0.42, 0.95, 2, true], [0.3, 0.6, 3]]) { const at = (u) => [x + block * u, w - 5 - line * 6 - u * block * 0.9]; seg(b, yellow ? plastic(0xe0b92c) : plastic(light3 ? 0xa9aeb6 : 0x565a61), at(from), at(to), z - 0.2, 2.2, 0.5); }
      word(x + block / 2, -w + 14, 22, 6);
      if (index) b.sign("+z", x + block / 2, 2, top + 0.2, 20, 12, "--°", { color: light3 ? "#2a2e36" : "#f3f6fb", lit: !light3, turn: PI / 2 });
    }
    if (d.roof === "hive") {
      for (const side of [-1, 1]) {
        for (const index of range(5)) b.box(light, x0 + 7 + index * ((block - 16) / 4), side > 0 ? w - 32 : -w + 6, top - 0.1, 2, 26, 0.8);
        run(b, light, [[x0 + 3, side * (w - 26)], [x0 + block * 0.3, side * (w - 40)], [x0 + block * 0.7, side * (w - 40)], [x0 + block - 3, side * (w - 26)]], z, 1.6);
      }
      word(x0 + block / 2, 0, 30, 9);
    }
    if (d.roof === "ribs") {
      const plate = light3 ? plastic(body) : plastic(0x202226);
      for (const [x, words] of [[back, "V8 ACE"], [front - 46, "V8 3DHP"]]) {
        b.block(plate, x, -w, top - 9, 46, wide, 9, { r: 7, soft: 1.5 });
        for (const side of [-1, 1]) for (const index of range(4)) b.box(nickel, x + 12 + index * 6.5, side > 0 ? w - 36 : -w + 10, top - 0.2, 1.4, 26, 0.5);
        word(x + 23, 0, 54, 10, words);
      }
      b.box(shade, back + 44, -w + 4, top - 16, deep - 90, wide - 8, 8);
      for (const index of range(5)) b.hose(light3 ? pipe : plastic(0x1c1e21), [[back + 40, (index - 2) * 21, top - 13], [back + 50, (index - 2) * 21, top - 4.5], [front - 50, (index - 2) * 21, top - 4.5], [front - 40, (index - 2) * 21, top - 13]], 6, { steps: 14, sides: 12 });
      for (const side of [-1, 1]) b.block(nickel, -13, side > 0 ? w - 1 : -w - 0.4, top - 11, 26, 1.4, 9, { axis: "y", r: 2, soft: 0.2 });
    }
    return b.done(group);
  }
  function dome(b, group, place, part, { body, fanLook }) {
    const height = place.height;
    const r = (part.outer?.[1] ?? 120) / 2;
    const skin = paint(pale(body) ? 0xd8dbe0 : 0x3c3e43);
    b.rod(nickel, "z", 0, 0, 12, 19, 8, { sides: 32 });
    for (const [inner, low, high] of [[r * 0.62, 10, height * 0.34], [r * 0.82, height * 0.3, height * 0.62]]) for (const index of range(72)) { const turn = (index * PI) / 36; b.tilted(metal(0x202226, 0.4), Math.cos(turn) * inner * 0.72, Math.sin(turn) * inner * 0.72, (low + high) / 2, inner * 0.56, 0.9, high - low, "Z", turn); }
    b.plate(skin, "z", round(0, 0, r - 3, 64), height * 0.56, height * 0.18, { holes: [round(0, 0, r - 9, 64)], soft: 2 });
    b.plate(skin, "z", round(0, 0, r, 64), height * 0.72, height * 0.25, { holes: [round(0, 0, r - 10, 64)], soft: 3 });
    for (const index of range(6)) for (const k of range(5)) { const turn = (index * PI) / 3 + k * 0.12; b.tilted(light, Math.cos(turn) * (r - 5), Math.sin(turn) * (r - 5), height - 2, 2.2, 6.6, 1.4, "Z", turn); }
    for (const x of [-1, 1]) b.block(steel, x * 38 - 6, -5, 9, 12, 10, 14, { r: 2 });
    const wheel = fan(r * 2 - 20, 22, { ...fanLook, frame: null });
    wheel.position.set(0, 0, height - 13); group.add(wheel);
    return b.done(group);
  }
  // The pump of a liquid cooler: its outline, and what its face shows.
  function pumpHead(b, d, { body, skin, text }) {
    const [form, width, high, tall = width] = d.head;
    const r = width / 2;
    const black = gloss(0x07080a);
    const color = "#dfe3ea";
    const low = 15;
    if (form === "panel") { // A flat screen on an arm over the pump.
      const thick = 9;
      b.rod(skin, "z", 0, 0, 34, 33, 40, { end: 31, sides: 48 });
      b.ring(light, "z", 0, 0, 52, 30, 1.4, { steps: 48 });
      b.rod(plastic(0x15171b), "z", 0, 0, (54 + high - thick) / 2, 12, high - thick - 54, { sides: 24 });
      b.plate(skin, "z", rect(-r, -tall / 2, width, tall, 5), high - thick, thick - 0.6, { soft: 1.2 });
      b.plate(black, "z", rect(-r + 2, -tall / 2 + 2, width - 4, tall - 4, 3), high - 0.8, 0.8, { soft: 0.2 });
      b.sign("+z", 0, 0, high + 0.15, width - 8, tall - 8, dial(`panel${Math.round((100 * width) / tall)}`), { lit: true });
      return;
    }
    const outline = { round: () => round(0, 0, r, 64), square: () => rect(-r, -r, width, width, 10), soft: () => rect(-r, -r, width, width, r * 0.62), cube: () => chamfered(-r, -r, width, width, 9), hex: () => round(0, 0, r, 6) }[form]();
    b.plate(skin, "z", form === "round" ? round(0, 0, r * 0.93, 64) : outline, low, high - low - (form === "round" ? 16 : form === "cube" ? 9 : 2), { soft: 2 });
    if (form === "round") b.plate(skin, "z", outline, high - 20, 18.6, { soft: 1.2 });
    if (form === "cube") b.rod(skin, "z", 0, 0, high - 5.5, r - 0.5, 8, { sides: 64 });
    const disc = form === "square" || form === "hex" ? null : form === "soft" ? r * 0.76 : r - 3;
    if (d.art === "vrm") { // A small fan under the cover blows over the board through slots.
      b.ring(skin, "z", 0, 0, high - 1.4, r - 3, 2.4, { sides: 10, steps: 64 });
      b.rod(rubber, "z", 0, 0, high - 1.6, r - 5, 0.8, { sides: 48 });
      for (const index of range(28)) b.tilted(skin, Math.cos(index * 0.2244) * r * 0.68, Math.sin(index * 0.2244) * r * 0.68, high - 1, r * 0.42, 3, 1.6, "Z", index * 0.2244 + 0.16);
      b.rod(skin, "z", 0, 0, high - 1.2, r * 0.47, 2.8, { sides: 48 });
      b.sign("+z", 0, 0, high + 0.35, r * 0.66, 7, text, { color: pale(body) ? "#3a3e46" : "#9ba1ab" });
      return;
    }
    if (disc) { b.rod(black, "z", 0, 0, high - 1, disc, 1.8, { sides: 64 }); b.ring(metal(pale(body) ? 0xd5d8dd : 0x7d838c, 0.25), "z", 0, 0, high - 0.6, disc + 0.8, 1.3, { steps: 64 }); } else b.plate(black, "z", form === "hex" ? round(0, 0, r - 4, 6) : rect(-r + 3, -r + 3, width - 6, width - 6, 8), high - 2, 1.9, { soft: 0.5 });
    if (d.rim) { if (form === "round") b.ring(light, "z", 0, 0, high - 2.6, r - 0.6, 1.9, { steps: 64 }); else b.plate(light, "z", form === "hex" ? round(0, 0, r - 1.4, 6) : rect(-r + 0.6, -r + 0.6, width - 1.2, width - 1.2, 10), high - 2.4, 1.6, { holes: [form === "hex" ? round(0, 0, r - 5, 6) : rect(-r + 2.6, -r + 2.6, width - 5.2, width - 5.2, 8)], soft: 0.3 }); }
    const z = high + 0.3;
    if (d.art === "screen") { const wide = (disc ?? r) * 1.9; b.sign("+z", 0, 0, high + 0.1, wide, wide, dial("round"), { lit: true }); }
    if (d.art === "mirror") { for (const index of range(5)) b.ring(light, "z", 0, 0, high - 0.1, disc - 2 - index * 2.6, 0.55 - index * 0.07, { sides: 6, steps: 64 }); b.sign("+z", 0, 0, z, r * 1.05, 9, text, { color, lit: true }); }
    if (d.art === "ring") b.ring(light, "z", 0, 0, high, disc * 0.62, 2, { steps: 56 });
    if (d.art === "full") { b.rod(halo, "z", 0, 0, high - 0.4, disc - 1, 1.6, { sides: 64 }); b.sign("+z", 0, 0, high + 0.6, r * 1.1, 9, text, { color: "#15171b" }); }
    if (d.art === "arc") { // A ring that is open on one side, where a bar carries the name.
      for (const index of range(40)) { const turn = 0.42 + (index * (TURN - 0.84)) / 39; b.tilted(light, Math.cos(turn) * (disc - 5), Math.sin(turn) * (disc - 5), high, 2.4, (disc - 5) * 0.145, 1, "Z", turn); }
      b.block(skin, r * 0.12, -6, high - 0.4, r * 0.86, 12, 2, { r: 3, soft: 0.5 }); b.sign("+z", r * 0.55, 0, high + 1.75, r * 0.72, 7, text, { color: pale(body) ? "#2a2e36" : color });
    }
    if (d.art === "stripes") { for (const index of range(9)) { const y = r - 9 - index * ((width - 18) / 8); const from = r * 0.05 + index * r * 0.045; b.box(light, from, y - 1.5, high - 0.2, r - 5 - from, 3, 0.8); } b.sign("+z", -r * 0.45, -2, z, r * 0.8, 8, text, { color, lit: true }); }
    if (d.art === "digits") b.sign("+z", 0, 0, z, r, 17, "--°", { color: "#f3f6fb", lit: true });
    if (d.art === "text") { b.sign("+z", 0, 0, z, r * 1.1, 10, text, { color, lit: true }); if (d.inner) for (const index of range(3)) b.ring(light, "z", 0, 0, high - 0.1, disc - 2.5 - index * 2, 0.7, { sides: 6, steps: 64 }); }
  }

  // A stick of memory drawn after the maker's picture: its side plate, what lies on it and the light between the plates.
  function stick({ thick, length, slot, wide, height, sticks }, part, d) {
    const color = stated(part) ?? d.body ?? BLACK;
    const white = pale(color);
    const skin = white ? paint(color) : color === BLACK ? paint(0x25272b) : metal(color, 0.45);
    const tone = { light, skin: white ? paint(color - 0x0c0c0c) : color === BLACK ? paint(0x363a41) : skin, dark: white ? metal(0xa3a9b3, 0.4) : plastic(0x101114), pale: metal(0xc9cdd4, 0.35) };
    const start = (slot - length) / 2;
    const at = (points) => points.map(([u, v]) => [start + u * length, v * height]);
    const b = bench();
    const s = bench();
    for (const x0 of sticks) {
      const mid = x0 + wide / 2;
      const x = mid - thick / 2;
      b.box(plastic(0x121418), mid - 0.6, 0, 0.2, 1.2, slot, height * 0.72);
      for (const side of [-1, 1]) b.box(gold, mid + side * 0.65 - 0.1, 5, 0, 0.2, slot - 10, 3.4);
      if (d.crown) b.plate(light, "x", at(d.crown), mid - thick * 0.34, thick * 0.68, { soft: 0.4 });
      for (const side of [-1, 1]) {
        b.plate(skin, "x", at(d.plate), side < 0 ? x + 0.5 : mid + 0.7, thick / 2 - 1.2, { soft: 0.3 });
        for (const [name, points] of d.over ?? []) b.plate(tone[name] ?? plastic(name), "x", at(points), side < 0 ? x + 0.1 : x + thick - 0.6, 0.5, { soft: 0.12 });
      }
      for (const [words, u, v, size, long, shade] of d.words ?? []) s.sign("+x", x + thick + 0.05, start + u * length, v * height, size, long, vertical(words, shade === "red" ? "#c8323a" : ink(color)));
    }
    const group = b.done();
    s.done(group);
    return group;
  }

  // The covers of a motherboard after the pictures of its line (details.js): over the rear sockets, the drives and the chipset.
  function covers(b, d, { width, height, top, cy, slotY, skin, white, lit }) {
    const light3 = pale(skin);
    const dark = light3 ? metal(skin, 0.4) : paint(skin);
    const edge = light3 ? metal(0x9aa1ac, 0.4) : paint(0x3c3f46);
    const white3 = plastic(0xe4e7ec);
    const color = light3 ? "#2a2e36" : "#eef0f4";
    const foot = height - 158;
    const atx = height > 290;
    const m2 = Math.min(cy - 96, slotY + 18);
    const rib = (x, y, w, h, z, along = "y", step = 4) => { for (let at = 1; at < (along === "y" ? w : h) - 1.5; at += step) along === "y" ? b.box(edge, x + at, y + 2, z, 1.3, h - 4, 1.2) : b.box(edge, x + 2, y + at, z, w - 4, 1.3, 1.2); };
    if (d.slashes) for (const [x, y, long] of [[16, 40, 26], [30, 70, 18], [70, 30, 34], [96, 58, 22], [150, 96, 30], [118, 22, 18], [186, 124, 26], [224, 40, 20], [150, 150, 16], [60, 96, 20], ...(atx ? [[90, 96, 26], [204, 130, 20]] : [])]) b.tilted(white3, x, y, top + 0.2, long, 2.4, 0.3, "Z", 0.785);
    if (d.line === "slim") {
      b.plate(dark, "z", [[27, cy - 44], [38, cy - 40], [42, cy - 36], [42, cy + 42], [30, cy + 42], [27, cy + 38]], top, 22, { soft: 1 });
      for (const index of range(3)) b.tilted(edge, 34.5, cy + 22 - index * 8, top + 22, 17, 2, 0.6, "Z", 0.785);
      b.block(dark, width - 72, 42, top, 36, 36, 9, { r: 2 }); rib(width - 72, 42, 36, 36, top + 9);
      b.sign("+z", 104, cy - 46, top + 0.4, 46, 6, d.mark, { color: "#e4e7ec", slant: true });
      return;
    }
    // Over the rear sockets, with the ribs of the cooler beside it.
    const shroud = { tuf: [[0, foot], [40, foot], [40, height - 24], [44, height - 14], [44, height - 3], [0, height - 3]], prime: [[0, foot + 4], [41, foot + 4], [41, height - 3], [0, height - 3]], proart: [[0, foot], [27, foot], [27, height - 3], [0, height - 3]], strix: [[0, foot + 2], [34, foot + 2], [58, foot + 34], [58, height - 30], [46, height - 3], [0, height - 3]], hero: [[0, foot + 2], [32, foot + 2], [56, foot + 28], [56, height - 44], [40, height - 3], [0, height - 3]] }[d.line];
    b.plate(dark, "z", shroud, top, 33, { soft: 1.6 });
    if (["tuf", "prime", "proart"].includes(d.line)) { const from = d.line === "proart" ? 28 : 42; b.block(dark, from, cy - 52, top, 58 - from, 104, 27, { r: 2 }); if (d.line !== "proart") rib(from, cy - 52, 58 - from, 104, top + 27); }
    b.block(dark, 66, height - 24, top, 104, 20, 26, { r: 2.5 });
    if (d.line !== "proart") rib(66, height - 24, 104, 20, top + 26, "x", 5);
    const gold3 = metal(0xb08d57, 0.35);
    if (d.line === "tuf") { b.sign("+z", 20, height - 92, top + 33.2, 96, 14, d.mark, { color, turn: PI / 2 }); rib(30, foot + 2, 10, 150, top + 32.6); }
    if (d.line === "prime") { b.sign("+z", 20, height - 30, top + 33.2, 30, 11, d.mark, { color, slant: true }); for (const x of [14, 26]) b.box(edge, x, foot + 16, top + 32.8, 1, 74, 0.6); b.block(rubber, 30, foot + 20, top + 32.7, 4, 34, 0.6, { r: 1.9, soft: 0.1 }); }
    if (d.line === "proart") { b.sign("+z", 13, height - 62, top + 33.2, 52, 12, d.mark, { color: "#c9a26a", turn: PI / 2 }); for (const index of range(3)) b.hose(gold3, [[30, cy - 44 + index * 9, top + 27], [44 - index * 3, cy - 20, top + 27], [50 - index * 4, cy + 48, top + 27]], 0.4, { steps: 20, sides: 6 }); }
    if (d.line === "strix") {
      b.plate(edge, "z", [[6, height - 62], [30, height - 38], [30, height - 12], [6, height - 12]], top + 32.8, 0.8, { soft: 0.2 });
      if (lit) for (const index of range(3)) b.tilted(light, 15 + index * 4, height - 32 - index * 5, top + 34, 20 - index * 4, 2.6, 0.8, "Z", 0.785);
      for (const index of range(3)) b.tilted(edge, 42, foot + 60 - index * 9, top + 33, 30, 1.6, 0.8, "Z", 0.785);
    }
    if (d.line === "hero") { b.plate(gloss(0x08090b), "z", [[6, foot + 30], [34, foot + 30], [44, foot + 42], [44, height - 50], [34, height - 20], [6, height - 20]], top + 32.8, 0.8, { soft: 0.2 }); b.sign("+z", 24, height - 74, top + 33.8, 84, 26, d.mark, { color: "#f0f2f6", turn: PI / 2, lit: true }); }
    // The first drive, under the processor.
    b.block(dark, 50, m2, top, 98, 21, 7, { r: 2.5 }); b.screw("z", 143, m2 + 10.5, top + 7); b.sign("+z", 72, m2 + 10.5, top + 7.1, 16, 5, "M.2", { color });
    const chip = atx ? 60 : 44;
    const chipX = width - chip - 12;
    const chipY = atx ? slotY - 78 : 26;
    if (d.line === "tuf") {
      if (atx) {
        b.block(dark, chipX, chipY + 4, top, chip, chip - 8, 10, { r: 3 });
        for (const [x, y, w, h] of [[3, 7, chip - 6, 1], [3, chip - 8, chip - 6, 1], [3, 7, 1, chip - 14], [chip - 4, 7, 1, chip - 14]]) b.box(white3, chipX + x, chipY + y, top + 9.9, w, h, 0.3);
        b.sign("+z", chipX + chip / 2, chipY + chip / 2, top + 10.1, chip - 14, 9, d.mark, { color });
      }
      const [x, y, w] = atx ? [20, slotY - 118, 204] : [66, 16, 166];
      b.block(dark, x, y, top, w, 21, 8, { r: 2.5 }); b.box(edge, x + 4, y + 3, top + 7.9, w - 50, 1, 0.3);
      for (const index of range(7)) b.tilted(white3, x + w - 42 + index * 5.4, y + 10.5, top + 8, 11, 2, 0.4, "Z", 1.05);
    }
    if (d.line === "prime") {
      b.block(dark, chipX, chipY + 4, top, chip, chip, 9, { r: 1.5 });
      for (const index of range(3)) b.tilted(edge, chipX + chip * (0.35 + index * 0.14), chipY + 4 + chip * (0.62 - index * 0.1), top + 9, chip * 0.6, 0.9, 0.4, "Z", 0.785);
      b.sign("+z", chipX + chip * 0.7, chipY + chip * 0.26, top + 9.2, chip * 0.4, 6, d.mark, { color, slant: true });
      if (atx) { b.block(dark, 48, slotY - 48, top, 104, 21, 7, { r: 2.5 }); b.screw("z", 147, slotY - 37, top + 7); }
      b.sign("+z", 148, cy - 6, top + 0.5, 60, 6, "PRIME", { color: white ? "#2a2e36" : "#e4e7ec", turn: PI / 2, slant: true });
    }
    if (["proart", "strix", "hero"].includes(d.line)) { // One cover over the lower half; the slots stand in it.
      const [left, low, high] = [d.line === "hero" ? 22 : 34, 15, slotY - 12];
      const outline = d.line === "strix" ? [[left, low + 18], [left + 16, low + 6], [width - 14, low + 6], [width - 14, high - 2], [width - 70, high + 12], [width - 96, high], [left, high]] : [[left, low], [width - 12, low], [width - 12, high + 14], [width - 82, high + 14], [width - 90, high], [left, high]];
      b.plate(dark, "z", outline, top, 8, { soft: 1 });
      const middle = (low + high) / 2 + (atx ? 12 : 4);
      if (d.line === "proart") { for (const y of [low + 24, middle + 16]) b.box(gold3, left + 4, y, top + 7.9, width - left - 22, 1, 0.3); const x = width - 78; for (const [dx, dy, w, h] of [[0, 0, 62, 1], [0, 46, 62, 1], [0, 0, 1, 47], [61, 0, 1, 47], [0, 23, 62, 0.6], [31, 0, 0.6, 47]]) b.box(gold3, x + dx, high - 36 + dy, top + 7.9, w, h, 0.3); } else {
        b.sign("+z", left + 66, middle, top + 8.2, d.line === "hero" ? 84 : 78, 17, d.line === "hero" ? "ROG" : "STRIX", { color: light3 ? "#3a3f48" : "#dfe3ea", slant: true });
        for (const [index, tone] of [0x35c6c9, 0xd0407f].entries()) b.tilted(d.line === "strix" ? plastic(tone) : edge, width - 62 + index * 7, middle + 4, top + 8.1, 52, 1.2, 0.4, "Z", d.line === "strix" ? -0.7 : 0.7);
        b.tilted(edge, width - 40, middle - 6, top + 8.1, 46, 2, 0.4, "Z", d.line === "strix" ? -0.7 : 0.7);
      }
    }
  }

  const parts = {
    motherboard({ size: [width, height, thick] }, part, { slots = 4, slotY }) {
      const style = look("motherboard", part);
      const own = stated(part);
      const white = own === WHITE || own === TONE.silver ? pale(style.heat) : false;
      const pcb = style.pcb ?? (own === WHITE ? 0xd3d6dc : 0x15171c);
      const heat = own === WHITE && !white ? 0xdfe2e7 : style.heat;
      const b = bench();
      const sink = metal(heat, 0.42);
      const trim = metal(style.accent, 0.35);
      const small = width === 170;
      const d = small || width < 240 ? {} : detail("motherboard", part);
      const cx = small ? 78 : 104;
      const cy = height - (small ? 68 : 84);
      const top = thick;
      b.box(paint(pcb), 0, 0, 0, width, height, thick - 0.1);
      b.sheet(tracks(`${pcb}${width}x${height}`, pcb, width, height, 77), "+z", width / 2, height / 2, top, width, height);
      // Processor socket, with its frame and lever.
      const intel = /LGA/i.test(part?.specs?.socket?.value ?? "");
      b.plate(metal(0xaab1bb, 0.35), "z", rect(cx - 29, cy - (intel ? 36 : 31), 58, intel ? 72 : 62, 4), top, 3, { holes: [rect(cx - 20, cy - (intel ? 23 : 20), 40, intel ? 46 : 40, 2)] });
      b.box(plastic(0x0e0f12), cx - 21, cy - (intel ? 24 : 21), top, 42, intel ? 48 : 42, 2);
      b.rod(steel, "y", cx + 31, cy, top + 2.5, 1.1, 60, { sides: 8 });
      for (const [x, y] of [[-38, -45], [38, -45], [-38, 45], [38, 45]]) b.rod(metal(0x8b919b), "z", cx + x, cy + y, top + 1.5, 3.4, 3, { sides: 12 });
      // Coils and capacitors of the power stages.
      for (const index of range(small ? 6 : 9)) b.block(plastic(0x2f3238), small ? 30 : d.line && !["slim"].includes(d.line) ? 60 : 42, cy - 50 + index * (small ? 15 : 11.6), top, small ? 7 : 9, 8.6, 6.5, { r: 1 });
      for (const index of range(small ? 5 : 6)) b.block(plastic(0x2f3238), cx - 38 + index * 12.4, cy + (small ? 41 : 47), top, 9, 7, 6.5, { r: 1 });
      const can = (x, y, r = 3.1, tall = 8) => { b.rod(metal(0x2a2c31, 0.5), "z", x, y, top + tall / 2, r, tall, { sides: 14 }); b.rod(metal(0xb9bec7, 0.3), "z", x, y, top + tall + 0.1, r * 0.86, 0.4, { sides: 14 }); };
      for (const index of range(6)) { can((small ? 41 : d.line && d.line !== "slim" ? 71.5 : 56), cy - 40 + index * 15); if (!small) can(cx - 34 + index * 13, cy + 40.5); }
      // The cover over the rear sockets and the coolers of the power stages.
      const ioY = height - 158;
      const fins = (x, y, w, h, deep, along) => { b.block(sink, x, y, top, w, h, deep - 8, { r: 3 }); for (let at = 2; at < (along === "y" ? h : w) - 3; at += 5.2) (along === "y" ? b.block(sink, x + 1, y + at, top + deep - 9, w - 2, 2.9, 9, { r: 0.8 }) : b.block(sink, x + at, y + 1, top + deep - 9, 2.9, h - 2, 9, { r: 0.8 })); };
      if (d.line) covers(b, d, { width, height, top, cy, slotY, skin: d.skin ?? heat, white: pale(pcb), lit: style.lit, text: style.text });
      else if (style.lean) {
        fins(small ? 20 : 26, cy - 46, 14, 84, 20, "y");
      } else {
        const shroud = [[0, ioY + 8], [small ? 17 : 24, ioY + 8], [small ? 20 : 31, ioY + 24], [small ? 20 : 31, height - 34], [small ? 26 : 42, height - 18], [small ? 26 : 42, height - 3], [0, height - 3]];
        b.plate(sink, "z", shroud, top, 33, { soft: 1.6 });
        b.plate(trim, "z", [[4, ioY + 30], [7, ioY + 27], [7, height - 30], [4, height - 33]], top + 33, 0.8, { soft: 0.2 });
        fins(small ? 21 : 32, cy - 44, small ? 9 : 12, 82, 27, "y");
        fins(cx - 44, height - (small ? 20 : 27), small ? 84 : 98, small ? 15 : 21, 26, "x");
        b.hose(nickel, [[small ? 24 : 37, cy + 30, top + 12], [small ? 24 : 37, height - 20, top + 12], [cx - 20, height - 15, top + 12]], 2.6, { steps: 16, sides: 8 });
        b.sign("+z", small ? 12 : 19, height - 78, top + 33.2, 62, small ? 9 : 12, style.text, { color: ink(heat), turn: PI / 2, slant: /ROG|AORUS/.test(style.text) });
        if (style.lit) b.plate(light, "z", [[small ? 14 : 24, ioY + 32], [small ? 16 : 26.5, ioY + 35], [small ? 16 : 26.5, ioY + 76], [small ? 14 : 24, ioY + 73]], top + 32.6, 0.8, { soft: 0.2 });
      }
      // Rear sockets, seen from behind.
      const rear = (y, tall, deep, color, hole = 0x0b0c0e, from = 2) => { b.box(metal(color, 0.3), -3, y, top + from, 16, tall, deep); b.box(plastic(hole), -3.3, y + 1.4, top + from + 1.2, 1, tall - 2.8, deep - 2.4); };
      for (const [y, tall, deep, color, hole] of [[height - 22, 13, 15, 0xb8bdc6], [height - 38, 13, 6, 0xb8bdc6, 0x25438f], [height - 54, 13, 15, 0xb8bdc6, 0x25438f], [height - 70, 13, 15, 0xb8bdc6, 0xa3262c], [height - 89, 16, 27, 0xb8bdc6], [height - 104, 9, 12, 0xb8bdc6, 0xa3262c]]) rear(y, tall, deep, color, hole);
      if (part?.specs?.wifi?.value !== false) for (const z of [7, 20]) b.rod(gold, "x", -4, height - 116, top + z, 3.2, 8, { sides: 12 });
      for (const [index, color] of [0x6fb35c, 0x3f6fc4, 0xd988a8].entries()) { b.rod(plastic(0x17191e), "x", 3, height - 131, top + 7 + index * 11, 5, 12, { sides: 16 }); b.rod(plastic(color), "x", -3, height - 131, top + 7 + index * 11, 3.6, 0.8, { sides: 16 }); }
      // Memory slots with their clips.
      for (const index of range(slots)) {
        const x = cx + 62 + index * 9.4;
        const tint = index % 2 === (slots === 4 ? 1 : 0) ? 0x2a2d33 : 0x1a1c20;
        b.box(plastic(pale(pcb) ? 0xb9bec7 : tint), x, cy - 71, top, 7, 142, 5.4);
        b.box(rubber, x + 2.6, cy - 66, top + 5, 1.8, 132, 0.6);
        for (const y of [cy - 76, cy + 68]) b.block(plastic(pale(pcb) ? 0xe6e8ec : 0x3a3e46), x + 0.4, y, top, 6.2, 8, 11, { r: 1.4 });
      }
      // Expansion slots. The first is clad in steel.
      const lanes = small ? [slotY] : [slotY, slotY - 61, slotY - 102].filter((y) => y > 14);
      for (const [index, y] of lanes.entries()) {
        b.block(index ? plastic(pale(pcb) ? 0xa4aab4 : 0x1c1e23) : metal(0xa9afb9, 0.32), 46, y - 4.4, top, 89, 8.4, 11, { r: 1 });
        b.box(rubber, 48, y - 1.1, top + 10.8, 85, 1.8, 0.5);
        b.block(plastic(0x34383f), 136, y - 5, top, 9, 9, 9, { r: 1.5 });
      }
      // Covers of the drives and the chipset.
      if (d.line) { /* drawn with the rear cover */ } else if (!small) {
        const coverY = Math.min(cy - 74 - 22, slotY + 18);
        if (!style.lean) {
          b.block(sink, 48, coverY, top, 96, 23, 7, { r: 2.5 }); b.screw("z", 139, coverY + 11.5, top + 7);
          for (const index of range(7)) b.box(rubber, 58 + index * 5, coverY + 3, top + 6.9, 1, 17, 0.3);
          if (height > 290) { b.block(sink, 48, slotY - 48, top, 104, 34, 7, { r: 2.5 }); b.block(trim, 52, slotY - 44, top + 7, 30, 26, 0.6, { r: 1.5, soft: 0.2 }); b.sign("+z", 118, slotY - 31, top + 7.1, 52, 9, style.text, { color: ink(heat) }); b.screw("z", 147, slotY - 31, top + 7); }
        }
        const chipY = height > 290 ? 44 : 30;
        b.plate(sink, "z", chamfered(width - 76, chipY, 62, 68, 9), top, 11, { soft: 1.4 });
        b.plate(trim, "z", [[width - 70, chipY + 8], [width - 60, chipY + 8], [width - 26, chipY + 60], [width - 36, chipY + 60]], top + 11, 0.7, { soft: 0.2 });
        b.sign("+z", width - 38, chipY + 20, top + 11.9, 40, 9, style.chipset || style.text, { color: ink(heat) });
        if (style.lit) b.plate(light, "z", [[width - 74, chipY + 16], [width - 72, chipY + 14], [width - 72, chipY + 56], [width - 74, chipY + 54]], top + 10.8, 0.8, { soft: 0.2 });
      } else b.block(sink, 20, slotY + 12, top, 92, 30, 13, { r: 3 });
      // Sockets on the edges, the battery and small parts.
      socket(b, width - 11, cy - 66, top, 10, 52, 12, 2, 12, pale(pcb) ? 0xdfe2e7 : 0x1b1d22);
      socket(b, small ? 30 : 46, height - 11.5, top, 19, 10, 12, 4, 2, pale(pcb) ? 0xdfe2e7 : 0x1b1d22);
      if (!small) socket(b, 67, height - 11.5, top, 19, 10, 12, 4, 2, pale(pcb) ? 0xdfe2e7 : 0x1b1d22);
      if (!small) for (const index of range(2)) { b.block(plastic(0x202329), width - 13, 62 + index * 18, top, 12, 15, 9, { r: 1 }); b.box(rubber, width - 1.2, 64 + index * 18, top + 2, 0.6, 11, 5); }
      for (const index of range(small ? 4 : 9)) { const x = (small ? 44 : 30) + index * (small ? 24 : 19); b.box(plastic(0x1b1d22), x, 3, top, 13, 5.4, 3); for (const pin of range(4)) b.box(gold, x + 1.6 + pin * 3, 5.2, top + 3, 0.7, 0.7, 5); }
      for (const index of range(5)) can(12 + (index % 2) * 8, 20 + index * 9, 2.8, 7);
      b.rod(steel, "z", small ? 128 : 160, small ? 30 : 30, top + 2, 10, 3.4, { sides: 30 });
      for (const [x, y] of [[8, 8], [width - 8, 8], [8, height - 8], [width - 8, height - 8], ...(small ? [] : [[width - 90, 9], [132, height - 9]])]) b.rod(metal(0x9aa1ac), "z", x, y, top + 0.9, 3.6, 1.8, { sides: 14 });
      if (style.lit) b.box(light, width - 1.6, 20, 0.2, 1.4, 96, 1.2);
      return b.done();
    },

    cpu(place, part) {
      const style = look("cpu", part);
      const b = bench();
      const wide = /AM5|AM4/.test(style.socket) ? 40 : 37.5;
      const tall = /AM5|AM4/.test(style.socket) ? 40 : 45;
      b.plate(plastic(0x1c5a46), "z", rect(-wide / 2, -tall / 2, wide, tall, 1), 2.4, 1.4, { soft: 0.1 });
      for (const index of range(9)) for (const side of [-1, 1]) b.box(gold, -wide / 2 + 2 + index * 4, side * (tall / 2 - 1.1) - 0.5, 3.8, 1.6, 1, 0.2);
      const lid = metal(0xc6cbd3, 0.3);
      if (style.socket === "AM5") { // Eight feet with gaps between them.
        const k = [[-17, -17], [-8, -17], [-8, -12.5], [-3, -12.5], [-3, -17], [3, -17], [3, -12.5], [8, -12.5], [8, -17], [17, -17]];
        const outline = range(4).flatMap((turn) => k.slice(0, -1).map(([x, y]) => range(turn).reduce(([a, c]) => [-c, a], [x, y])));
        b.plate(lid, "z", outline, 3.8, 3.2, { soft: 0.5 });
      } else b.plate(lid, "z", style.amd ? rect(-18, -18, 36, 36, 3) : [[-15, -19], [15, -19], [15, -15], [16.5, -15], [16.5, 15], [15, 15], [15, 19], [-15, 19], [-15, 15], [-16.5, 15], [-16.5, -15], [-15, -15]], 3.8, 3.2, { soft: 0.6 });
      b.sign("+z", 0, 0.5, 7.15, 23, 17, style.lines.filter(Boolean), { color: "#4b515b", weight: 600 });
      return b.done();
    },

    memory({ size: [thick, length, height], sticks }, part) {
      const style = look("memory", part);
      const d = detail("memory", part);
      if (d.plate) return stick({ thick: part.outer?.[2] ?? thick, length: part.outer?.[1] ?? length, slot: length, wide: thick, height, sticks }, part, d);
      const color = stated(part) ?? style.tone ?? BLACK;
      const b = bench();
      for (const x of sticks) {
        const mid = x + thick / 2;
        const green = plastic(style.bare ? 0x143a2a : 0x121418);
        b.box(green, mid - 0.6, 0, 0.2, 1.2, length, style.bare ? height - 0.2 : Math.min(30, height - 3));
        for (const side of [-1, 1]) b.box(gold, mid + side * 0.65 - 0.1, 5, 0, 0.2, length - 10, 3.4);
        if (style.bare) {
          for (const index of range(8)) b.block(plastic(0x1a1b1f), mid - 2, 8 + index * 15.2, 9, 4, 10.4, 13, { axis: "x", r: 0.6, soft: 0.2 });
          continue;
        }
        const skin = style.side === "mirror" ? metal(color, 0.08) : pale(color) ? paint(color) : metal(color === BLACK ? 0x24262b : color, 0.42);
        const crown = style.top === "glow" || style.top === "crystal" ? 9 : style.top === "strip" ? 3 : 0;
        const body = height - crown;
        // Each side plate is cut to the outline of its line.
        const edge = { notched: [[0, body - 5], [14, body - 5], [18, body], [length - 18, body], [length - 14, body - 5], [length, body - 5]], plain: [[0, body - 2.5], [3, body], [length - 3, body], [length, body - 2.5]], dots: [[0, body - 9], [6, body - 3], [length - 6, body - 3], [length, body - 9]], bars: [[0, body - 12], [4, body - 8], [length - 4, body - 8], [length, body - 12]] }[style.top] ?? [[0, body], [length, body]];
        const outline = [[length, 5], [length - 4, 3.6], [4, 3.6], [0, 5], ...edge];
        for (const side of [-1, 1]) {
          const from = side < 0 ? x + 0.6 : mid + 0.7;
          b.plate(skin, "x", outline, from, thick / 2 - 1.3, { soft: 0.4 });
          const face = side < 0 ? x + 0.1 : x + thick - 0.6;
          if (style.side === "fins") for (const index of range(10)) b.box(skin, face, 8 + index * 12.4, 7, 0.5, 5.6, body - 15);
          if (style.side === "groove") for (const index of range(3)) b.box(metal(0x8c929c, 0.3), face, 6, 12 + index * 10, 0.5, length - 12, 1.2);
          if (style.side === "facets") for (const index of range(6)) b.plate(skin, "x", [[6 + index * 21, 8], [22 + index * 21, 8], [14 + index * 21, body - 9]], face, 0.5, { soft: 0.15 });
          if (style.side === "sweep" || style.side === "mirror") { b.plate(metal(0xaeb4be, 0.25), "x", [[4, body - 9], [length * 0.62, body - 9], [length * 0.72, body - 4], [4, body - 4]], face, 0.5, { soft: 0.15 }); b.plate(rubber, "x", [[length * 0.66, 8], [length - 6, 8], [length - 6, body - 12], [length * 0.78, body - 12]], face, 0.4, { soft: 0.1 }); }
        }
        if (style.top === "glow") b.block(light, x + 0.5, 1, body - 1.5, thick - 1, length - 2, crown + 1.5, { axis: "y", r: 2, soft: 0.5 });
        if (style.top === "crystal") for (const index of range(18)) b.plate(unlit ? clear(0xe8ecf4, 0.7) : index % 2 ? light : halo, "x", [[2 + index * 7.2, body - 1], [8.8 + index * 7.2, body - 1], [8.8 + index * 7.2, body + 5], [5.4 + index * 7.2, height], [2 + index * 7.2, body + 5]], x + 0.5, thick - 1, { soft: 0.6 });
        if (style.top === "strip") b.box(metal(0xd3d7de, 0.2), x + 0.6, 6, body - 0.5, thick - 1.2, length - 12, crown + 0.5);
        if (style.top === "dots") { b.box(skin, x + 1, 4, body - 4, thick - 2, length - 8, 4); for (const index of range(12)) b.box(light, x + 1.6, 9 + index * 9.8, height - 1, thick - 3.2, 6, 1); }
        if (style.top === "bars") { for (const index of range(17)) b.box(skin, x + 0.8, 5 + index * 7.3, body - 9, thick - 1.6, 5, 7); b.box(light, x + 2, 5, height - 3.6, thick - 4, length - 10, 3.6); }
      }
      const group = b.done();
      // Lettering along the stick, readable from the front of the case.
      if (!style.bare) { const s = bench(); for (const x of sticks) s.sign("+x", x + thick + 0.06, length / 2, height * 0.46, Math.min(11, height * 0.26), 62, vertical(style.text, ink(color))); s.done(group); }
      return group;
    },

    gpu({ size: [length, thick, height], fans, connectors }, part) {
      const style = { ...look("gpu", part), ...detail("gpu", part) };
      const own = finish(part, null);
      const shell = own !== null && pale(own) !== pale(style.shell) ? (pale(own) ? 0xe2e5ea : 0x202227) : style.shell;
      const white = pale(shell);
      const tinted = own !== null && ![TONE.black, TONE.white, TONE.gray, TONE.silver].includes(own);
      const accent = tinted ? own : white && !pale(style.accent) ? 0xb4bac4 : style.accent;
      const cover = white ? plastic(shell) : paint(shell);
      const trim = style.trim === "wood" ? wood(0x8a5d3b) : metal(accent, 0.36);
      const b = bench();
      const L = length;
      const H = height;
      const low = style.form === "small" || style.form === "pro";
      const end = L - 1;
      // The bracket at the back of the case, with its sockets.
      b.plate(steel, "x", rect(0.6, -8, thick - 1.2, H + 4, 1), 0, 1.2, { soft: 0.2 });
      for (const index of range(low ? 3 : 4)) { const z = 6 + index * Math.min(23, (H - 16) / 4); b.box(steel, -0.2, thick - 15.5, z, 9, 6.6, 17); b.box(rubber, -0.4, thick - 14.6, z + 1, 1, 4.8, 15); }
      for (const index of range(Math.max(0, Math.floor((thick - 22) / 5)))) b.box(rubber, -0.1, 3 + index * 5, 8, 0.4, 2.6, H - 26);
      // Circuit board and its contacts.
      const board = style.flow ? L * 0.66 : L - 8;
      b.box(plastic(white ? 0xcfd3d9 : 0x101215), 3, thick - 6.4, 2, board, 1.6, H - 8);
      b.box(plastic(0x101215), 42, thick - 6.4, -7.5, 92, 1.6, 10);
      for (const index of range(40)) if (index !== 6) b.box(gold, 45 + index * 2.15, thick - 6.6, -7, 1.3, 2, 6);
      // Fins, and the pipes that run through them.
      const step = L > 300 ? 2.9 : 2.5;
      const finTop = thick - 8;
      const finsFrom = 10;
      if (style.form !== "block") {
        for (let x = finsFrom; x < end - 6; x += step) b.box(fin, x, 7, 6, 0.55, finTop - 7, H - 12);
        for (const index of range(low ? 1 : 4)) { const z = H * 0.2 + index * H * 0.18; b.rod(nickel, "x", L * 0.52, finTop - 5, z, 3, L * 0.86, { sides: 12 }); }
        if (!low) for (const x of [L * 0.24, L * 0.78]) b.hose(metal(0x8d939c, 0.35), [[x - 12, finTop - 9, H - 16], [x - 6, finTop - 9, H - 8], [x + 6, finTop - 9, H - 8], [x + 12, finTop - 9, H - 16]], 2.9, { steps: 14, sides: 10 });
      }
      // The face with the fans.
      const outlines = { plain: rect(2, 1, L - 3, H - 1, 6), round: rect(2, 1, L - 3, H - 1, 26), armour: chamfered(2, 1, L - 3, H - 1, 9), sharp: [[2, 8], [12, 1], [L * 0.34, 1], [L * 0.37, 5], [L * 0.63, 5], [L * 0.66, 1], [L - 14, 1], [L - 1, 14], [L - 1, H - 22], [L - 18, H], [L * 0.7, H], [L * 0.67, H - 4], [L * 0.3, H - 4], [L * 0.27, H], [8, H], [2, H - 7]], small: rect(2, 1, L - 3, H - 1, 4), pro: rect(2, 1, L - 3, H - 1, 3), blower: rect(2, 1, L - 3, H - 1, 3), block: rect(2, 1, L - 3, H - 1, 5) };
      const outline = outlines[style.form] ?? outlines.plain;
      const count = style.form === "block" ? 0 : style.form === "blower" || style.form === "pro" ? 1 : fans;
      const span = (L - 14) / Math.max(1, count);
      const wheel = Math.min(span - 7, H - 9, 116); // Closer than this, the rounded edges of two holes meet and the cover closes over the fans.
      const wheels = range(count).map((index) => [style.form === "blower" ? L - wheel / 2 - 12 : 8 + span * (index + 0.5), H / 2 + 0.5]);
      const wall = Math.max(10, thick * (style.form === "armour" ? 0.62 : 0.54));
      if (style.form !== "small") {
        b.plate(cover, "y", outline, 1.6, 5, { holes: wheels.map(([x, z]) => round(x, z, wheel / 2 + 1.2, 44)), soft: 1 });
        for (const [x, z] of wheels) b.ring(style.ring ? trim : cover, "y", x, 2.4, z, wheel / 2 + 1, 1.3, { sides: 6, steps: 44 });
      }
      // The long sides. Their lower edge follows the cover, and the fins stay visible above it.
      const skirt = { plain: [[2, 3], [L - 1, 3], [L - 1, wall], [2, wall]], round: [[2, 3], [L - 14, 3], [L - 3, wall * 0.5], [L - 10, wall], [2, wall]], armour: [[2, 3], [L - 1, 3], [L - 1, wall + 6], [L * 0.78, wall + 6], [L * 0.74, wall], [L * 0.3, wall], [L * 0.26, wall + 6], [2, wall + 6]], sharp: [[2, 3], [L - 6, 3], [L - 1, 10], [L - 12, wall + 9], [L * 0.72, wall + 9], [L * 0.66, wall - 2], [L * 0.34, wall - 2], [L * 0.28, wall + 9], [2, wall + 9]], blower: [[2, 3], [L - 1, 3], [L - 1, thick - 7], [2, thick - 7]], pro: [[2, 3], [L - 1, 3], [L - 1, thick - 8], [2, thick - 8]], block: [[2, 3], [L - 1, 3], [L - 1, thick - 7], [2, thick - 7]] }[style.form];
      if (skirt) { b.plate(cover, "z", skirt, H - 3.2, 2.8, { soft: 0.8 }); b.plate(cover, "z", skirt, 1.4, 2.6, { soft: 0.8 }); }
      // A frame up to the back plate, with openings through which the fins and the board are seen.
      if (style.windows) b.plate(cover, "z", rect(2, wall - 1, L - 4, thick - wall - 2, 3), H - 3.2, 2.6, { holes: style.windows.map(([from, to]) => rect(L * from, wall + 3, L * (to - from), thick - wall - 10, 3)), soft: 0.5 });
      if (style.corners) for (const [x, way] of [[3, 1], [L - 2, -1]]) for (const [z, up] of [[2, 1], [H - 1, -1]]) { b.plate(metal(0xbfc4cc, 0.34), "y", [[x, z], [x + 30 * way, z], [x + 20 * way, z + 7 * up], [x + 8 * way, z + 20 * up], [x, z + 26 * up]], 0.9, 1, { soft: 0.3 }); b.screw("y", x + 7 * way, 0.8, z + 7 * up, 1.9); }
      if (style.face === "panels" || style.face === "slash") { // Bright plates between and beside the fans.
        const tone = white ? plastic(0xc9cdd3) : metal(0xd3d7dd, 0.3);
        const lay = (points) => b.plate(tone, "y", points, 0.9, 1, { soft: 0.3 });
        const mid = 8 + span;
        if (style.face === "panels") {
          lay([[mid - 15, H * 0.24], [mid + 15, H * 0.24], [mid + 5, H * 0.5], [mid + 15, H * 0.76], [mid - 15, H * 0.76], [mid - 5, H * 0.5]]);
          lay([[3, H * 0.3], [16, H * 0.3], [9, H * 0.5], [24, H * 0.9], [14, H * 0.9], [3, H * 0.74]]);
          lay([[L - 3, H * 0.7], [L - 16, H * 0.7], [L - 9, H * 0.5], [L - 24, H * 0.1], [L - 14, H * 0.1], [L - 3, H * 0.26]]);
        } else for (const points of [[[mid - 30, 4], [mid - 16, 4], [mid + 10, H * 0.24], [mid - 2, H * 0.24]], [[mid - 10, H * 0.76], [mid + 2, H * 0.76], [mid + 28, H - 4], [mid + 14, H - 4]], [[10, 4], [24, 4], [14, H * 0.14], [4, H * 0.14]], [[4, H * 0.84], [12, H * 0.84], [26, H - 4], [14, H - 4]], [[L - 16, H * 0.38], [L - 3, H * 0.41], [L - 3, H * 0.44], [L - 16, H * 0.41]], [[L - 16, H * 0.57], [L - 3, H * 0.54], [L - 3, H * 0.57], [L - 16, H * 0.6]]]) lay(points);
      }
      if (style.face === "lines") for (const index of range(count - 1)) b.box(nickel, 8 + span * (index + 1) - 0.5, 1.1, 2, 1, 0.7, H - 4);
      if (style.form === "sharp") {
        for (const [x, w, way] of [[L * 0.06, 34, 1], [L * 0.77, 34, -1]]) b.plate(trim, "z", [[x, 8], [x + w, 8], [x + w + 9 * way, wall + 4], [x + 9 * way, wall + 4]], H - 0.6, 0.9, { soft: 0.25 });
        for (const index of range(count - 1)) { const x = 8 + span * (index + 1); for (const z of [6, H - 18]) b.plate(trim, "y", [[x - 12, z], [x + 12, z], [x, z + (z < 10 ? 12 : -2)], ...(z < 10 ? [] : [[x - 12, z + 11]])].slice(0, 4), 1, 1, { soft: 0.25 }); }
      }
      if (style.form === "armour") { for (const x of [L * 0.03, L * 0.8]) b.block(trim, x, 7, H - 0.8, L * 0.16, wall - 5, 1, { r: 2, soft: 0.3 }); for (const index of range(5)) b.box(rubber, L * 0.82 + index * 7, 10, H + 0.1, 2.4, wall - 11, 0.3); }
      if (style.form === "plain" && !low) b.block(trim, 6, 4.5, H - 0.7, L - 12, 1.8, 0.9, { r: 0.6, soft: 0.2 });
      if (style.form === "round") b.block(trim, L * 0.08, wall - 4, H - 0.7, L * 0.78, 2.4, 0.9, { r: 1, soft: 0.2 });
      // The far end.
      if (style.form === "blower" || style.form === "pro") b.plate(cover, "x", rect(2, 2, thick - 9, H - 3, 3), L - 2.4, 2.2, { soft: 0.6 });
      else if (style.form !== "small" && style.form !== "block") { b.plate(cover, "x", [[2, 2], [wall, 2], [wall, H - 1], [2, H - 1]], L - 3.4, 2.4, { soft: 0.7 }); b.plate(cover, "x", rect(wall - 1, 2, thick - wall - 5, 12, 2), L - 3.4, 2.4, { soft: 0.6 }); b.plate(cover, "x", rect(wall - 1, H - 14, thick - wall - 5, 12, 2), L - 3.4, 2.4, { soft: 0.6 }); }
      if (style.form === "block") { b.block(metal(0xb9bec7, 0.2), 8, 6, 5, L - 18, thick - 15, H - 10, { axis: "y", r: 4 }); b.block(clear(0xbcd0ee, 0.28), 8, 2, 5, L - 18, 5, H - 10, { axis: "y", r: 4 }); for (const x of [L * 0.62, L * 0.7]) b.rod(nickel, "z", x, thick / 2, H + 3, 8, 12, { sides: 6 }); }
      // The plate on the back: the side that is seen from above.
      const back = style.form === "sharp" ? [[3, 3], [L - 16, 3], [L - 2, 16], [L - 2, H - 20], [L - 16, H - 1], [3, H - 1]] : style.form === "round" ? rect(3, 3, L - 5, H - 4, 20) : style.form === "armour" ? chamfered(3, 3, L - 5, H - 4, 8) : rect(3, 3, L - 5, H - 4, 4);
      const through = !low && count === 3 ? rect(L * 0.72, H * 0.14, L * 0.22, H * 0.7, style.form === "round" ? 16 : 4) : style.flow ? rect(L * 0.68, H * 0.12, L * 0.26, H * 0.74, 20) : null;
      const plateSkin = white ? paint(0xdfe2e7) : metal(style.form === "plain" ? 0x2b2d32 : 0x26282d, 0.44);
      if (!low) {
        b.plate(plateSkin, "y", back, thick - 3, 2.4, { holes: through ? [through] : [], soft: 0.7 });
        if (through && !style.vent) { const [x0, z0] = [L * 0.72, H * 0.14]; for (const index of range(7)) b.tilted(plateSkin, x0 + L * 0.016 + index * L * 0.0315, thick - 2, z0 + H * 0.35, 2.2, 2, H * 0.72, "Y", style.form === "sharp" ? 0.16 : 0); }
        if (through && style.vent === "truss") { const [x0, wide, z0, deep] = [L * 0.72, L * 0.22, H * 0.14, H * 0.7]; const tilt = Math.atan2(wide, deep); for (const way of [-1, 1]) b.tilted(plateSkin, x0 + wide / 2, thick - 1.9, z0 + deep / 2, 7, 2, Math.hypot(wide, deep), "Y", tilt * way); }
        if (through && style.vent === "arrow") for (const x of [L * 0.745, L * 0.825]) for (const way of [-1, 1]) b.tilted(light, x + L * 0.035, thick - 1.4, H * 0.49 + way * H * 0.16, 2.2, 1.2, Math.hypot(H * 0.32, L * 0.07), "Y", -way * Math.atan2(L * 0.07, H * 0.32));
        if (style.back) backPlate(b, style, { L, H, y: thick - 0.55, white, maker: style.maker });
        else for (const index of range(style.form === "sharp" ? 5 : 3)) b.plate(trim, "y", style.form === "sharp" ? [[24 + index * 9, H * 0.2], [27 + index * 9, H * 0.2], [41 + index * 9, H * 0.72], [38 + index * 9, H * 0.72]] : [[18, H * 0.22 + index * 6], [L * 0.28, H * 0.22 + index * 6], [L * 0.28, H * 0.22 + index * 6 + 1.6], [18, H * 0.22 + index * 6 + 1.6]], thick - 0.7, 0.5, { soft: 0.1 });
        for (const [x, z] of [[9, 10], [9, H - 9], [L * 0.38, 9], [L * 0.62, 9], [L * 0.38, H - 9], [L * 0.62, H - 9]]) b.screw("y", x, thick - 0.2, z, 2.2);
        for (const [x, z] of [[L * 0.42, H * 0.34], [L * 0.58, H * 0.34], [L * 0.42, H * 0.66], [L * 0.58, H * 0.66]]) b.screw("y", x, thick - 0.2, z, 2.6);
        if (!style.back) b.sign("+y", L * 0.5, thick - 0.45, H * 0.5, L * 0.3, 15, style.text || "GRAPHICS", { color: white ? "#6b7280" : "#aab1bc", slant: style.form === "sharp" });
      }
      // The name on the edge, its light and the power socket.
      const label = style.maker ? `${style.maker} ${style.chip}` : style.text;
      const edgeY = style.form === "sharp" ? (wall - 2) / 2 + 1.5 : wall / 2 + 1.5;
      const tall = Math.min(13, wall - 9);
      if (!low || style.form === "pro") {
        if (style.lit === "bar") b.block(light, L * 0.05, wall - 3, H - 0.6, L * 0.9, 2.4, 1, { r: 1, soft: 0.2 });
        if (style.edge) for (const [text, middle, wide, tone] of style.edge) b.sign("+z", L * middle, edgeY, H - 0.1, L * wide, tone ? wall - 7 : tall, text === "chip" ? label : text, { color: tone ? (white ? "#b9bec6" : "#0b0c0e") : ink(shell), weight: 700 });
        else b.sign("+z", L * 0.5, edgeY + (low ? 4 : 0), H - 0.3 + 0.1, L * 0.3, tall, label, { color: ink(shell), weight: 600 });
        if (style.text && !low && !style.edge) b.sign("+z", L * 0.13, (style.form === "sharp" || style.form === "armour" ? wall / 2 + 5 : edgeY), H + 0.5, L * 0.15, tall * 0.8, style.text, { color: style.lit ? "#ffffff" : style.form === "plain" || style.form === "round" ? ink(shell) : ink(accent), lit: Boolean(style.lit), slant: style.form === "sharp" });
        if (style.lit === true) b.block(light, L * 0.68, edgeY - 1.2, H - 0.6, L * 0.07, 2.4, 1, { r: 1, soft: 0.2 });
      }
      if (!low && style.plug !== "hidden") {
        const pins = connectors?.["8-pin"] ?? 0;
        if (pins) for (const index of range(Math.min(3, pins))) socket(b, L * 0.6 + index * 21, thick - 17.5, H - 14, 19, 10, 13.5, 4, 2);
        else socket(b, L * 0.58, thick - 15, H - 14, 20, 8, 13.5, 6, 2, 0x22252b);
      }
      const group = b.done();
      for (const [index, [x, z]] of wheels.entries()) {
        const lit = style.lit === "fans" ? "blades" : null;
        const turning = fan(wheel, 11, { frame: null, blades: style.blades, color: white ? 0xd5d9df : 0x24272c, ring: Boolean(style.ring), lit, hub: accent });
        turning.rotation.x = PI / 2;
        if (index % 2) turning.scale.x = -1;
        turning.position.set(x, 7.6, z);
        group.add(turning);
        if (style.lit === "rings") { const s = bench(); s.ring(light, "y", x, 2.2, z, wheel / 2 - 0.6, 0.9, { sides: 6, steps: 48 }); s.done(group); }
      }
      if (style.extraFan) { const extra = fan(Math.min(88, H * 0.62), 7, { frame: null, blades: 9, color: 0x24272c, hub: accent, ring: true }); extra.rotation.x = -PI / 2; extra.position.set(L * 0.83, thick - 4.6, H * 0.49); group.add(extra); }
      return group;
    },

    cooler(place, part, { inside, compact, short }) {
      const style = look("cooler", part);
      const own = stated(part);
      const noctua = style.fan !== null;
      const own3d = detail("cooler", part);
      const body = own !== null && own !== TONE.brown && own !== TONE.beige ? own : style.tone ?? BLACK;
      const fanLook = { frame: noctua ? style.fan : body, blades: 9, color: noctua ? style.blade : pale(body) ? 0xe9ebef : 0x23262b, pads: style.pads, lit: style.lit ? "ring" : null, hub: noctua ? style.blade : null };
      if (own3d.glow !== undefined) fanLook.lit = own3d.glow;
      if (own3d.blade !== undefined && !pale(body)) fanLook.color = own3d.blade;
      const group = new T.Group();
      const b = bench();
      if (place.kind === "air" && own3d.roof) return tower(b, group, place, part, own3d, { body, fanLook, text: style.text });
      if (place.kind === "air" && own3d.dome) return dome(b, group, place, part, { body, fanLook });
      if (place.kind === "air") {
        const [deep, wide, height] = place.size;
        const heat = style.fins !== null ? metal(style.fins, 0.36) : own !== null && own !== TONE.silver && !noctua ? (pale(body) ? paint(0xe3e6eb) : metal(0x2a2c31, 0.42)) : metal(0xbfc5ce, 0.34);
        const pipe = pale(body) && own !== null && !noctua ? paint(0xdfe2e7) : style.fins !== null || own === null || own === TONE.silver ? nickel : metal(0x33363c, 0.35);
        b.block(copper, -20, -20, 7.9, 40, 40, 3, { r: 2 });
        b.block(nickel, -21, -21, 10.5, 42, 42, 10, { r: 3 });
        if (style.shape === "stock" || (height <= 100 && style.shape !== "low")) { // A round block of fins under its fan.
          const r = Math.min(45, wide / 2);
          b.rod(copper, "z", 0, 0, 12, 15, 8, { sides: 32 });
          for (const index of range(44)) b.tilted(fin, Math.cos(index * 0.1428) * r * 0.6, Math.sin(index * 0.1428) * r * 0.6, 8 + (height - 32) / 2 + 2, r * 0.72, 1, height - 36, "Z", index * 0.1428 + 0.32);
          const wheel = fan(Math.min(92, wide), 20, { ...fanLook, blades: 7 });
          wheel.position.set(0, 0, height - 10.3);
          for (const x of [-1, 1]) b.block(dark, x * 38 - 8, -47, 12, 16, 94, 6, { r: 3 });
          group.add(wheel);
          return b.done(group);
        }
        if (style.shape === "low") { // Blows down onto the board.
          const thin = height < 50 ? 14 : 25;
          const size = Math.min(wide, height > 100 ? 140 : height > 68 ? 120 : 92);
          const from = height < 50 ? 18 : Math.max(22, height - thin - 34);
          for (let x = -size / 2 + 1; x < size / 2; x += 2.3) b.box(heat, x, -size / 2 + 2, from, 0.5, size - 4, height - thin - from - 0.5);
          for (const y of [-24, -8, 8, 24]) b.hose(pipe, [[-size * 0.42, y, from + 7], [-18, y, 16], [18, y, 16], ...(from > 24 ? [[size * 0.45, y, 22], [size * 0.47, y, from + 7], [size * 0.2, y, from + 8]] : [[size * 0.42, y, from + 7]])], 3, { steps: 24, sides: 10 });
          const wheel = fan(size, thin, fanLook);
          wheel.position.set(0, 0, height - thin / 2 - 0.4);
          group.add(wheel);
          return b.done(group);
        }
        const twin = style.towers === 2;
        const from = 36;
        const finTop = height - (style.top === "cover" ? 7 : 4);
        const towers = twin ? [[-70, 48], [8, 48]] : [[-deep / 2, 50]];
        const pipes = twin ? 6 : 4;
        const w = wide / 2;
        for (const [x0, d] of towers) {
          const shape = [[x0, -w + 8], [x0 + 5, -w], [x0 + d - 5, -w], [x0 + d, -w + 8], [x0 + d, -w * 0.45], [x0 + d - 4, -w * 0.3], [x0 + d - 4, w * 0.3], [x0 + d, w * 0.45], [x0 + d, w - 8], [x0 + d - 5, w], [x0 + 5, w], [x0, w - 8], [x0, w * 0.45], [x0 + 4, w * 0.3], [x0 + 4, -w * 0.3], [x0, -w * 0.45]];
          for (let z = from; z < finTop - 1; z += 2.35) b.plate(heat, "z", shape, z, 0.55, { soft: 0 });
          const mid = x0 + d / 2;
          for (const index of range(pipes)) { const y = (index - (pipes - 1) / 2) * (w * 1.5 / pipes); const reach = (index - (pipes - 1) / 2) * 6.4; const shift = index % 2 ? 8 : -8; b.hose(pipe, [[0, reach, 15], [(mid + shift) * 0.55, reach + (y - reach) * 0.3, 17], [mid + shift, y, from - 6], [mid + shift, y, from + 14], [mid + shift, y, finTop]], 3, { steps: 22, sides: 10 }); b.rod(pipe, "z", mid + shift, y, (from + finTop) / 2 + 5, 3, finTop - from - 10, { sides: 12 }); b.rod(pipe, "z", mid + shift, y, finTop + (style.top === "cover" ? 0 : 1.4), 3, 3, { end: 1.6, sides: 12 }); }
          if (style.top === "cover") { b.block(pale(body) ? plastic(body) : metal(body === BLACK ? 0x1f2126 : body, 0.4), x0 - 1, -w, height - 7, d + 2, wide, 6.9, { r: 5, soft: 1.2 }); if (!twin) b.sign("+z", mid, 0, height + 0.02, 74, 11, style.text, { color: ink(body), turn: PI / 2 }); }
        }
        if (twin && style.top === "cover") { b.block(pale(body) ? plastic(body) : metal(body === BLACK ? 0x1f2126 : body, 0.4), -22, -w + 4, height - 7.4, 31, wide - 8, 6, { r: 3 }); b.sign("+z", -7, 0, height - 1.3, 84, 13, style.text, { color: ink(body), turn: PI / 2 }); if (style.lit) b.box(light, 6, -w + 8, height - 1.6, 1.6, wide - 16, 1); }
        b.done(group);
        const size = wide >= 139 ? 140 : 120;
        const middle = Math.min(height - size / 2 - 1, Math.max(size / 2 + 24, from + (finTop - from) / 2));
        const spots = twin ? [-7, 69].slice(0, style.fans) : style.fans ? [-deep / 2 + 63] : [];
        for (const [index, x] of spots.entries()) {
          const across = twin && index ? 120 : size;
          const wheel = fan(across, 25, fanLook);
          wheel.rotation.y = PI / 2;
          wheel.position.set(x, 0, twin && index ? Math.max(Math.min(height - 61, Math.max(middle, 50 + 61)), (place.clear ?? 0) + 61) : middle);
          group.add(wheel);
          const clip = bench();
          for (const y of [-1, 1]) clip.hose(steel, [[x + 12, y * (across / 2 - 8), wheel.position.z + across * 0.3], [x - 14, y * (w + 1), wheel.position.z + across * 0.26], [x - 14, y * (w + 1), wheel.position.z - across * 0.26], [x + 12, y * (across / 2 - 8), wheel.position.z - across * 0.3]], 0.8, { steps: 12, sides: 6 });
          clip.done(group);
        }
        return group;
      }
      // The block stands on the processor, the radiator at the top of the case or at its front.
      const shellSkin = pale(body) ? plastic(body) : paint(body === BLACK ? 0x1b1d21 : body);
      b.block(copper, -26, -26, 7.9, 52, 52, 3, { r: 6 });
      b.plate(steel, "z", [[-46, -46], [-38, -48], [-20, -32], [20, -32], [38, -48], [46, -46], [32, -20], [32, 20], [46, 46], [38, 48], [20, 32], [-20, 32], [-38, 48], [-46, 46], [-32, 20], [-32, -20]], 10.5, 2, { soft: 0.3 });
      for (const [x, y] of [[-40, -44], [40, -44], [-40, 44], [40, 44]]) { b.rod(steel, "z", x, y, 15, 4, 10, { sides: 14 }); b.rod(nickel, "z", x, y, 21, 2.2, 4, { sides: 8 }); }
      const capTop = 62;
      if (own3d.head) pumpHead(b, own3d, { body, skin: shellSkin, text: style.text });
      else if (style.pump === "square") {
        b.plate(shellSkin, "z", rect(-34, -34, 68, 68, 9), 12, capTop - 14, { soft: 2 });
        b.plate(gloss(0x08090b), "z", rect(-31, -31, 62, 62, 7), capTop - 2.4, 1.6, { soft: 0.5 });
        if (style.lit) b.plate(light, "z", rect(-34.4, -34.4, 68.8, 68.8, 9), capTop - 8, 2.4, { holes: [rect(-33, -33, 66, 66, 8)], soft: 0.3 });
      } else {
        b.rod(shellSkin, "z", 0, 0, 30, 37, 36, { end: 35.5, sides: 56 });
        b.rod(shellSkin, "z", 0, 0, 52, 36, 16, { sides: 56 });
        b.ring(metal(0x8f959f, 0.25), "z", 0, 0, capTop - 2, 34.6, 1.6, { steps: 64 });
        b.rod(gloss(0x08090b), "z", 0, 0, capTop - 1.4, 33.6, 2, { sides: 56 });
        if (style.lit) b.ring(light, "z", 0, 0, 46, 36.2, 1.1, { steps: 64 });
      }
      const face = style.screen && !own3d.head ? dial(style.pump) : null;
      if (own3d.head) { /* drawn above */ } else if (face) b.sign("+z", 0, 0, capTop - 0.2, style.pump === "square" ? 56 : 62, style.pump === "square" ? 56 : 62, face, { lit: true });
      else { b.sign("+z", 0, 0, capTop - 0.2, 42, 10, style.text, { color: "#dfe3ea", lit: style.lit }); if (style.lit && style.pump !== "square") b.ring(light, "z", 0, 0, capTop - 0.6, 27, 0.9, { steps: 56 }); }
      b.block(shellSkin, 26, -17, 40, 14, 34, 15, { r: 3 });
      const { long, unit, count } = place;
      const radiator = new T.Group();
      const r = bench();
      const rad = pale(body) ? paint(0xe3e6ea) : paint(0x1a1c20);
      const core = part?.outer?.[2] ?? 27; // A thicker radiator hangs lower; its top stays under the roof.
      const sink = core - 27;
      r.block(rad, 0, 0, -sink, 15, unit, core, { r: 3, soft: 1.2 });
      r.block(rad, long - 20, 0, -sink, 20, unit, core, { r: 3, soft: 1.2 });
      for (const y of [0, unit - 3]) r.box(rad, 10, y, -sink, long - 24, 3, core);
      const channels = Math.round((unit - 8) / 10);
      for (const index of range(channels)) { const y = 5 + index * ((unit - 10) / channels); r.box(rad, 14, y, 3 - sink, long - 32, 1.9, core - 6); }
      r.sheet(shop.mesh(pale(body) ? 0xd3d6dc : 0x2b2e34, "fine"), "+z", long / 2 - 3, unit / 2, 22.5, long - 34, unit - 8, 12);
      r.sheet(shop.mesh(pale(body) ? 0xd3d6dc : 0x2b2e34, "fine"), "-z", long / 2 - 3, unit / 2, 4.5 - sink, long - 34, unit - 8, 12);
      for (const index of range(count)) for (const [dx, dy] of [[7.5, 7.5], [unit - 7.5, 7.5], [7.5, unit - 7.5], [unit - 7.5, unit - 7.5]]) r.screw("z", 16 + unit * index + dx, dy, 27.4, 2.8);
      if (own3d.edge === "strip") for (const y of [-0.6, unit - 0.6]) r.box(light, 17, y, -sink - 15, unit * count - 2, 1.2, 5);
      if (own3d.edge === "corner") for (const index of range(count)) for (const x of [-1, 1]) for (const y of [-1, 1]) r.tilted(light, 16 + unit * (index + 0.5) + x * (unit / 2 - 11), unit / 2 + y * (unit / 2 - 11), -sink - 25.9, 27, 1.8, 1, "Z", -x * y * 0.785);
      r.done(radiator);
      for (const index of range(count)) { const wheel = fan(unit, 25, fanLook); wheel.position.set(16 + unit * (index + 0.5), unit / 2, -12.8 - sink); radiator.add(wheel); }
      const bx = place.block;
      radiator.rotation.x = -PI / 2;
      radiator.position.set(place.x - bx.x, place.y - bx.y, place.z + unit - bx.z);
      group.add(radiator);
      // The two hoses, in their woven sleeves, from the block to the tank of the radiator.
      const sleeve = pale(body) ? woven(0xd9dce1) : woven(0x1c1e22);
      const midZ = place.z + unit / 2 - bx.z;
      for (const way of [-1, 1]) {
        const y = way * 9;
        const far = [place.x + long - 9 - bx.x, place.y - 3 - bx.y, midZ + way * 15];
        const out = (compact || short ? inside.width - 26 - bx.z : Math.min(92, inside.width - 52 - bx.z)) + way * 3;
        const over = Math.max(56, (place.clear ?? 0) + 9); // Above the memory, not through it.
        const points = [[40, y, 48], [50, y, 49], [64, y + 2, over], [86, y + 10, Math.max(out - 14, over)], [(84 + far[0]) / 2 + 12, y + 20 + (far[1] - 40) * 0.25, out - 4], ...(compact || short ? [[far[0] - 30, far[1] - (short ? 24 : 44), out], [far[0], far[1] - (short ? 12 : 20), (out + far[2]) / 2]] : [[far[0] - 4, far[1] - 62, (out + far[2]) / 2], [far[0], far[1] - 24, far[2]]]), far];
        b.hose(sleeve, points, 6, { steps: 72, sides: 14 });
        b.rod(nickel, "x", 42, y, 48, 7.4, 7, { sides: 18 });
        b.rod(metal(0x2a2c31, 0.4), "y", far[0], far[1], far[2], 7.6, 12, { sides: 18 });
      }
      return b.done(group);
    },

    storage(place, part) {
      const { size: [width, height, depth], kind } = place;
      if (kind !== "M.2" && height > depth) { // Standing on its side, with the label to the front.
        const flat = parts.storage({ ...place, size: [width, depth, height] }, part);
        flat.rotation.x = PI / 2;
        flat.position.y = height;
        return new T.Group().add(flat);
      }
      const own = detail("storage", part);
      const style = look("storage", part);
      const b = bench();
      const size = style.size ? (style.size >= 1000 ? `${Number((style.size / 1000).toFixed(1))}TB` : `${style.size}GB`) : "";
      if (kind === "M.2") {
        b.box(plastic(0x12151a), 0, 0, 0, width, height, 0.9);
        b.box(gold, width - 4.5, 1.5, 0.05, 4.5, height - 3, 0.95);
        b.box(rubber, width - 4.6, 5.4, -0.05, 4.8, 1.3, 1.2);
        if (style.sink) { b.block(metal(style.tone, 0.4), 3, 0.2, 0.9, width - 12, height - 0.4, 1, { r: 1, soft: 0.2 }); for (const index of range(7)) b.box(metal(style.tone, 0.4), 4, 1 + index * 3, 1.6, width - 14, 1.5, depth - 0.8); } else {
          for (const [x, w] of [[6, 15], [24, 15], [44, 11], [58, 11]]) b.block(plastic(0x1b1c20), x, 3, 0.9, w, height - 6, 1.2, { r: 0.5, soft: 0.15 });
          if (own.label) b.sign("+z", width * 0.475, height / 2, 2.4, width * 0.89, height - 1.6, sticker(own, size));
          else b.sign("+z", width * 0.44, height / 2, 2.25, width * 0.76, height - 3.5, tag(style, size, "NVMe SSD"));
        }
        return b.done();
      }
      if (kind === '3.5"') {
        b.block(metal(0x9ba1ab, 0.45), 0, 0, 0, width, height - 1.4, depth, { axis: "y", r: 3 });
        b.block(metal(0xc2c7cf, 0.3), 1.5, height - 2, 1.5, width - 3, 1.8, depth - 3, { axis: "y", r: 4 });
        b.rod(metal(0xaeb4bd, 0.35), "y", width * 0.6, height + 0.1, depth / 2, 42, 0.6, { sides: 48 });
        for (const [x, z] of [[6, 6], [width - 6, 6], [6, depth - 6], [width - 6, depth - 6], [width / 2, 5], [width / 2, depth - 5]]) b.screw("y", x, height, z, 2.4);
        if (own.label) b.sign("+y", width / 2, height + 1, depth / 2, width * (own.label === "arc" ? 0.95 : own.label === "data" ? 0.64 : 0.77), depth * (own.label === "arc" ? 0.94 : 0.99), sticker(own, size));
        else b.sign("+y", width * 0.44, height + 0.5, depth / 2, width * 0.66, depth * 0.72, tag(style, size, "3.5\" HDD"));
        b.sign("+z", width / 2, height / 2, depth + 0.1, 66, 11, `${style.text} ${size}`, { color: "#30353d" });
        return b.done();
      }
      b.block(metal(0x2a2d33, 0.42), 0, 0, 0, width, height, depth, { axis: "y", r: 3 });
      if (own.label) b.sign("+y", width / 2, height + 0.06, depth / 2, width * 0.84, depth * 0.96, sticker(own, size));
      else b.sign("+y", width / 2, height + 0.06, depth / 2, width * 0.84, depth * 0.78, tag(style, size, "2.5\" SSD"));
      b.sign("+z", width / 2, height / 2, depth + 0.1, 60, 5, `${style.text} ${size}`);
      return b.done();
    },

    psu(place, part, plan) {
      const [long, tall, wide] = place.size;
      if (tall > wide) {
        // On its side: the fan looks out of the side panel, away from the board in a case with two chambers.
        const made = this.psu({ ...place, size: [long, wide, tall] }, part, plan);
        const turned = new T.Group();
        made.rotation.x = plan?.dual ? -PI / 2 : PI / 2;
        made.position.set(0, plan?.dual ? 0 : tall, plan?.dual ? wide : 0);
        turned.add(made);
        return turned;
      }
      let length = long;
      const [height, depth] = [tall, wide];
      const own = detail("psu", part);
      const style = { ...look("psu", part), ...own };
      const color = stated(part) ?? (/-WH\b|\bWHITE\b/i.test(part?.name ?? "") ? WHITE : BLACK);
      const b = bench();
      const body = paint(pale(color) ? color : 0x1d1f23);
      if (own.shelf) {
        // The sockets stand on a low step behind the body.
        const [out, low] = own.shelf;
        b.block(body, length - out - 2, 0, 0, out + 2, low, depth, { axis: "y", r: 2 });
        for (const row of range(2)) for (const index of range(row ? 5 : 7)) {
          const [z, wide] = row ? [9 + index * 27, 23] : [8 + index * 19.5, 16];
          b.box(dark, length - out + 5 + row * 13, low - 0.3, z, 9, 1.6, wide);
          for (const pin of range(row ? 5 : 4)) for (const side of range(2)) b.box(rubber, length - out + 6 + row * 13 + side * 3.9, low + 1, z + 1.2 + (pin * (wide - 2)) / (row ? 5 : 4), 2.9, 0.5, 2.9);
        }
        length -= out;
      }
      b.block(body, 0, 0, 0, length, height - 1, depth, { axis: "y", r: 3 });
      if (own.grille && own.grille !== "rings") grille(b, own, body, pale(color), length, height, depth);
      else {
      // The fan looks up, through a grille of rings.
      const r = Math.min(depth, length) / 2 - 7;
      b.plate(body, "y", rect(0.4, 0.4, length - 0.8, depth - 0.8, 3), height - 1.4, 1.4, { holes: [round(length / 2, depth / 2, r, 48)], soft: 0.3 });
      b.rod(rubber, "y", length / 2, height - 0.95, depth / 2, r, 0.2, { sides: 48 });
      for (const index of range(7)) b.ring(metal(0x3a3d44, 0.4), "y", length / 2, height - 0.2, depth / 2, (r * (index + 1)) / 7 - 1, 0.7, { sides: 5, steps: 44 });
      for (const index of range(4)) b.tilted(metal(0x3a3d44, 0.4), length / 2, height - 0.3, depth / 2, r * 2, 1, 1.6, "Y", (index * PI) / 4);
      b.rod(own.badge === "gold" ? paint(0xe3b32c) : pale(color) ? paint(0xdfe2e7) : paint(0x24272c), "y", length / 2, height + 0.1, depth / 2, r * 0.3, 1.4, { sides: 32 });
      }
      // The label on the side that faces the window.
      const watt = style.watt ? String(style.watt) : "";
      const word = (text) => text.replace("%", watt);
      if (own.band) {
        const [ground, ink, large, small] = own.band;
        const letters = ink ?? (pale(color) ? "#22262d" : "#f0f2f5");
        if (ground) b.block(paint(ground), 0.6, height * 0.16, depth - 0.3, length - 1.2, height * 0.6, 0.7, { r: 1, soft: 0.2 });
        b.sign("+z", length / 2, height * 0.46, depth + 0.5, length * 0.8, height * 0.5, [word(large), word(small)].filter(Boolean), { color: letters });
      } else if (!own.shelf && !own.grille) {
      const label = [style.text, [style.series, style.watt && !style.series.includes(String(style.watt)) ? `${style.watt}W` : ""].filter(Boolean).join("  ")].filter(Boolean);
      b.block(metal(pale(color) ? 0xc6cbd3 : 0x2c2f35, 0.4), length * 0.06, height * 0.14, depth - 0.3, length * 0.88, height * 0.7, 0.8, { r: 3, soft: 0.2 });
      b.sign("+z", length / 2, height * 0.5, depth + 0.56, length * 0.74, height * 0.46, label, { color: pale(color) ? "#22262d" : "#f0f2f5" });
      b.block(style.lit ? light : metal(0x8f959f, 0.3), length * 0.13, height * 0.2, depth + 0.3, length * 0.74, 1.6, 0.5, { r: 0.6, soft: 0.1 });
      } else b.sign("+z", length / 2, height * 0.5, depth + 0.1, length * 0.7, height * 0.4, [style.text, watt ? `${watt}W` : ""].filter(Boolean), { color: pale(color) ? "#22262d" : "#c9ced6" });
      // The back: honeycomb, switch and mains socket.
      b.sheet(shop.mesh(pale(color) ? 0xdfe2e7 : 0x2b2e34, "hex"), "-x", -0.5, height / 2, depth * 0.4, depth * 0.7, height - 12, 9);
      b.box(rubber, -0.2, 6, depth * 0.06, 0.3, height - 12, depth * 0.68);
      b.block(dark, -1, height * 0.22, depth - 34, 2, 24, 29, { axis: "x", r: 3 }); b.block(rubber, -1.3, height * 0.22 + 4, depth - 30, 1, 16, 21, { axis: "x", r: 2 });
      b.block(dark, -1, height * 0.64, depth - 30, 2, 14, 21, { axis: "x", r: 1.5 }); b.block(plastic(0x33363d), -2.4, height * 0.64 + 2, depth - 28, 2, 10, 17, { axis: "x", r: 1 });
      // Sockets for the cables, or a bundle that comes out of the box.
      if (own.shelf) return b.done();
      if (style.sockets === "half") { b.rod(rubber, "x", length, height * 0.5, depth * 0.84, 8, 4, { sides: 20 }); b.hose(rubber, [[length, height * 0.5, depth * 0.84], [length + 16, height * 0.45, depth * 0.84], [length + 20, 8, depth * 0.8]], 6, { steps: 12, sides: 9 }); for (const index of range(5)) { b.block(dark, length - 0.4, height * 0.36, depth * 0.07 + index * depth * 0.14, 1.6, height * 0.24, depth * 0.115, { axis: "x", r: 1 }); } }
      if (style.sockets === "end") for (const row of range(2)) for (const index of range(6)) { const z = depth * 0.07 + index * depth * 0.147; b.block(dark, length - 0.4, height * 0.16 + row * height * 0.34, z, 1.6, height * 0.24, depth * 0.125, { axis: "x", r: 1 }); for (const i of range(4)) for (const j of range(2)) b.box(rubber, length + 1.1, height * 0.18 + row * height * 0.34 + j * height * 0.1, z + 1.4 + i * depth * 0.028, 0.3, height * 0.07, depth * 0.02); }
      if (style.sockets === "side") for (const index of range(6)) socket(b, length * 0.1 + index * length * 0.135, height * 0.06, depth - 0.2, length * 0.11, 6, 1.2, 4, 1);
      if (style.sockets === "loose") { b.rod(rubber, "x", length, height * 0.45, depth * 0.3, 15, 3, { sides: 24 }); for (const index of range(6)) b.hose(rubber, [[length, height * 0.45 + Math.sin(index) * 8, depth * 0.3 + Math.cos(index) * 8], [length + 14, height * 0.42 + Math.sin(index) * 8, depth * 0.3 + Math.cos(index) * 9], [length + 22, height * 0.3, depth * 0.24 + Math.cos(index) * 8], [length + 23, 8, 2]], 3, { steps: 12, sides: 7 }); }
      return b.done();
    },

    case(place, part, { inside: { depth: D, height: H, width: W }, floor, compact, short = false, slotY, top = H - 66, behind, dual, color: chosen, glass = true }) {
      const style = { ...look("case", part), ...detail("case", part) };
      const color = TONE[chosen] ?? finish(part);
      const white = pale(color);
      const shell = white ? plastic(color) : paint(color === BLACK ? 0x1c1e23 : color);
      const inner = white ? plastic(0xd9dce1) : paint(0x202227);
      const shade = white ? 0xdfe2e7 : color === BLACK ? 0x33363d : color;
      const wall = 1.6;
      const corner = style.dual && !compact; // Glass from the front to the side, with or without a second chamber.
      const base = style.base && !compact && !short ? Math.max(40, floor - 2) : 0; // A closed panel under the side window.
      const cut = corner && style.cut ? Math.min(behind, 100) : 0; // The far front corner is cut off at an angle.
      const b = bench();
      const back = -behind;
      const whole = W + behind;
      // The wall that carries the board, with its cable openings.
      const openings = compact ? [rect(190, top - 64, 16, 70, 7)] : [rect(262, top - 124, 20, 78, 9), rect(262, top - 234, 20, 78, 9), rect(40, H - 24, 44, 15, 7), rect(150, H - 24, 44, 15, 7), ...(short ? [] : [rect(60, floor + 6, 44, 13, 6), rect(160, floor + 6, 44, 13, 6)])];
      b.plate(inner, "z", rect(0, 0, D, H), 0, wall, { holes: openings, soft: 0 });
      for (const hole of openings) { const xs = hole.map(([x]) => x); const ys = hole.map(([, y]) => y); b.box(rubber, Math.min(...xs) - 1.5, Math.min(...ys) - 1.5, -1.4, Math.max(...xs) - Math.min(...xs) + 3, Math.max(...ys) - Math.min(...ys) + 3, 1.2); }
      for (const [x, y] of [[14, top - 8], [140, top - 9], [242, top - 8], [14, top - 164], [140, top - 164], [242, top - 164]]) if (x < D - 20 && y > floor) b.rod(gold, "z", x, y, 5, 3, 7, { sides: 6 });
      // Outer walls.
      b.block(shell, -wall, -wall, back - wall, D + wall * 2 - cut, H + wall * 2, wall, { r: 3, soft: 0.5 });
      if (cut) b.plate(shell, "y", [[-wall, back], [D + wall - cut, back], [D + wall, 0], [D + wall, W], [-wall, W]], -wall, wall, { soft: 0 });
      else b.box(shell, -wall, -wall, back, D + wall * 2, wall, whole);
      for (const [x, y] of [[-3, H * 0.9], [-3, H * 0.1]]) b.rod(steel, "x", x, y, back + 8, 4.5, 5, { sides: 16 });
      // The top: a frame around a fine filter.
      if (style.bare) b.plate(shell, "y", rect(-wall, back - wall, D + wall * 2, behind + wall, 3), H, 2.4, { soft: 0.6 });
      else if (cut) b.plate(shell, "y", [[-wall, back - wall], [D + wall + 4 - cut, back - wall], [D + wall + 4, 2], [D + wall + 4, W + wall], [-wall, W + wall]], H, 2.4, { holes: [rect(24, back + 16, D - 84 - cut, whole - 34, 6)], soft: 0.6 });
      else if (style.top === "solid") b.plate(shell, "y", rect(-wall, back - wall, D + wall * 2, whole + wall, 3), H, 2.4, { soft: 0.6 });
      else b.plate(shell, "y", rect(-wall, back - wall, D + wall * 2, whole + wall, 3), H, 2.4, { holes: [rect(24, back + 16, D - 74, whole - 34, 6)], soft: 0.6 });
      if (cut) b.sheet(mesh(shade, "fine"), "+y", 24 + (D - 84 - cut) / 2, H + 1.2, back + 16 + (whole - 34) / 2, D - 84 - cut, whole - 34, 30);
      else if (!style.roof && style.top !== "solid") b.sheet(mesh(shade, "fine"), "+y", D / 2 - 13, H + 1.2, back + 16 + (whole - 34) / 2, D - 74, whole - 34, 30);
      // Sockets and the power button, on the top at the front.
      const portX = D - 26;
      if (style.ports === "side") { /* On the side panel, which is taken off here. */ } else if (style.ports === "front") {
        const face = D + wall + (corner ? (base ? 2 : 4) : 22);
        // Low in the middle, in the closed panel under the window, or high up in a closed panel at the top.
        const from = corner && !base && !cut ? back + Math.max(9, (behind - 92) / 2) : cut ? W * 0.28 : back + whole * 0.28;
        const high = style.brow > 20 ? H - style.brow / 2 : base ? base * 0.5 : style.chin > 20 ? style.chin * 0.5 : cut ? 6 : 14;
        b.rod(metal(0x9ba1ab, 0.3), "x", face, high, from, cut ? 3 : 4.5, 1.6, { sides: 24 });
        for (const [index, wide] of [9, 14, 14].entries()) b.block(rubber, face - 0.3, high - 3, from + 14 + index * 21, 0.8, cut ? 4 : 6, wide, { axis: "x", r: 1.5, soft: 0.1 });
      } else if (style.ports === "post") {
        // Upright along the closed part of the front, next to the glass.
        const face = D + wall + 4;
        b.block(metal(0x9ba1ab, 0.3), face - 0.4, H - 46, -14, 1.4, 11, 8, { axis: "x", r: 2, soft: 0.3 });
        for (const [index, tall] of [9, 14, 14].entries()) b.block(rubber, face - 0.3, H - 68 - index * 20, -13, 0.8, tall, 6, { axis: "x", r: 1.5, soft: 0.1 });
      } else {
      b.rod(metal(0x9ba1ab, 0.3), "y", portX, H + 2.8, W - 20, 6, 1.6, { sides: 24 });
      if (style.lit) b.ring(light, "y", portX, H + 3.5, W - 20, 5, 0.5, { sides: 5, steps: 24 });
      for (const [index, tall] of [14, 14, 9].entries()) b.block(rubber, portX - 3, H + 2, W - 50 - index * 20, 6, 0.8, tall, { axis: "y", r: 1.5, soft: 0.1 });
      b.rod(rubber, "y", portX, H + 2.5, W - 106, 2.6, 0.6, { sides: 14 });
      }
      // The back wall: fan, sockets of the board, slot covers, power supply.
      const fanZ = Math.min(W - 62, 108);
      const fanY = top - 80;
      const io = [top - 158, 8, 156, 42];
      const supply = compact || short ? null : dual ? rect(20, back + 6, 150, Math.min(86, behind - 10)) : rect(8, 16, 82, 136, 4);
      const slotRows = range(compact ? 2 : 7).map((index) => slotY - 12 - index * 20.32).filter((y) => y > Math.max(4, floor - 4));
      const slots = slotRows.map((y) => rect(y, 12, 16, Math.min(104, W - 26), 1.5));
      b.plate(shell, "x", [[-wall, back - wall], [H + wall, back - wall], [H + wall, W], [-wall, W]], -wall, wall, { holes: [round(fanY, fanZ, 57, 40), rect(...io, 2), ...slots, ...(supply ? [supply] : [])], soft: 0 });
      b.sheet(mesh(shade, "hex"), "-x", -wall - 0.2, fanY, fanZ, 114, 114, 15);
      b.plate(metal(0x6f7580, 0.4), "x", rect(io[0], io[1], io[2], io[3], 2), -wall - 0.4, 0.8, { holes: [rect(io[0] + 4, io[1] + 3, io[2] - 8, io[3] - 8)], soft: 0 });
      for (const y of slotRows) { b.plate(shell, "x", rect(y - 0.5, 13, 16, Math.min(102, W - 28), 1.5), -wall - 0.3, 1.2, { holes: range(4).map((index) => rect(y + 2, 20 + index * 22, 11, 14, 3)), soft: 0 }); b.rod(steel, "y", 3, y + 8, Math.min(118, W - 12), 3.4, 2, { sides: 14 }); }
      // The cover over the power supply, open where the supply shows.
      if (!compact && !short && !dual) {
        const long = corner ? (style.sides === 3 ? D - 140 : D - 6) : D - 52; // A full row of fans at the side leaves no room for the cover.
        b.plate(inner, "y", rect(0, wall, long, W - 4, 2), floor - 4, 2, { holes: range(2).map((index) => rect(long - 92 - index * 100, 22, 80, W - 52, 5)), soft: 0.4 });
        for (const index of range(2)) b.sheet(mesh(shade, "slot"), "+y", long - 52 - index * 100, floor - 3, 22 + (W - 52) / 2, 80, W - 52, 20);
        b.plate(inner, "z", [[0, 0], [long, 0], [long, floor - 2], [0, floor - 2]], W - 4, 2, { holes: [chamfered(8, 10, 144, floor - 22, 8)], soft: 0.5 });
        b.sign("+z", Math.min(long - 70, 236), floor * 0.5, W - 1.9, 104, 15, style.text, { color: white ? "#8b919b" : "#7b828d" });
      }
      if (dual) b.plate(inner, "y", rect(0, wall, D - 10, W - 4, 2), 5, 2, { soft: 0.4 });
      // Frame on the open side and at the front.
      b.box(shell, -wall, -wall, W - 6, 11, H + wall * 2, 6);
      if (!style.bare) b.box(shell, -wall, H - 7, W - 6, D + wall, 7 + wall, 6);
      if (style.solid) b.box(shell, D - style.solid, 7, W - 2, style.solid, H - 12, 5.4);
      b.box(shell, -wall, -wall, W - 6, D + wall, 9, 6);
      if (!corner) b.box(shell, D - 9, -wall, W - 6, 9 + wall, H + wall * 2, 6);
      if (base) {
        const long = D + (corner ? wall + 2 : 0);
        if (style.base === "mesh") { b.plate(shell, "z", rect(0, 0, long, base), W, 3.2, { holes: [rect(12, 8, long - 24, base - 16, 2)], soft: 0.4 }); b.sheet(mesh(shade, "fine"), "+z", long / 2, base / 2, W + 1.6, long - 24, base - 16, 30); }
        else b.plate(shell, "z", rect(0, 0, long, base), W, 3.2, { soft: 0.4 });
        if (style.base === "ribs") for (let y = 9; y < base - 5; y += 6) b.box(shell, 1, y, W + 3, long - 2, 2.6, 1.2);
        if (style.base === "fins") for (let x = long * 0.3; x < long - 4; x += 7) b.box(shell, x, 6, W + 3, 3.4, base - 16, 1.6);
        if (style.sill) b.box(wood(style.sill), 2, 0, W + 2.9, long - 6, 5, 1.2);
      }
      // The front.
      const thick = corner ? 4 : 22;
      const fx = D + wall;
      const faceW = whole + wall;
      const midZ = back + faceW / 2 - wall / 2;
      const size = style.fans?.[0] ?? (style.big && W >= 150 ? 180 : W >= 145 ? 140 : 120);
      const count = short && !style.fans ? 0 : style.fans ? Math.min(style.fans[1], Math.floor((H - 2 - Math.max(6, (style.brow ?? 0) - 6)) / size)) : style.big && size === 180 ? Math.min(2, Math.floor(H / 190)) : Math.min(3, Math.floor((H - 8) / size));
      if (corner) {
        // Glass from the front to the side. The post behind it is where the chambers meet.
        if (cut) {
          // A mesh panel from the glass back to the far side.
          const long = Math.hypot(cut, behind);
          const turn = Math.atan2(cut, behind);
          const [mx, mz] = [fx + 2 - cut / 2, back / 2];
          for (const y of [4, H - 6]) b.tilted(shell, mx, y, mz, 4, 14, long + 2, "Y", turn);
          for (const way of [-1, 1]) b.tilted(shell, mx + (way * Math.sin(turn) * (long - 9)) / 2, H / 2, mz + (way * Math.cos(turn) * (long - 9)) / 2, 4, H + wall * 2, 9, "Y", turn);
          const sheet = new T.PlaneGeometry(long - 16, H - 20).toNonIndexed();
          const uv = sheet.attributes.uv;
          for (let index = 0; index < uv.count; index += 1) uv.setXY(index, (uv.getX(index) * (long - 16)) / 30, (uv.getY(index) * (H - 20)) / 30);
          b.add(mesh(shade, "fine"), sheet, new T.Matrix4().makeRotationY(PI / 2 + turn).setPosition(mx + 1, H / 2, mz));
        } else b.block(shell, fx - 4, -wall, back - wall, thick + 4, H + wall * 2, behind + 6, { axis: "x", r: 3 });
        if (base) { b.block(shell, fx - 2, 0, back - wall, thick, base, faceW + 2, { axis: "x", r: 2 }); if (style.base === "ribs") for (let y = 9; y < base - 5; y += 6) b.box(shell, fx + thick - 2.4, y, back, 1.2, 2.6, faceW - 2); }
        if (style.raised) { const art = { color: white ? "#a4a9b2" : "#4a4e56", turn: PI / 2, weight: 800 }; b.sign("+x", fx + thick + 0.3, H * 0.66, back * 0.45, H * 0.42, behind * 0.42, style.raised, art); }
        if (style.wood) for (const index of range(Math.floor((behind - 6) / 11))) b.block(wood(style.trim), fx + thick - 1, 8, back + 4 + index * 11, 5, H - 14, 7, { axis: "y", r: 1.5, soft: 0.5 });
        if (style.plank) b.block(wood(style.plank), fx + thick - 0.6, 1, back + 2, 3, H - 3, behind - 4, { axis: "x", r: 1.5, soft: 0.5 });
        if (style.strip) b.box(shell, fx - 3, base, 0, 3, H - base, style.strip);
        b.block(shell, fx - 4, -wall, 0, thick + 2, 10, W, { axis: "x", r: 2 });
        if (!style.bare) b.block(shell, fx - 4, H - 8, 0, thick + 2, 8 + wall, W, { axis: "x", r: 2 });
      } else {
        const open = ["mesh", "glass", "wood"].includes(style.form);
        const z0 = back - wall;
        const rim = style.rim ?? (style.form === "glass" ? 5 : 9);
        // The open part of the front: from "chin" to "brow", between the strip at the window and the one at the far side.
        const [chin, brow, near, far] = [style.chin ?? rim, style.brow ?? rim, style.near ?? rim, style.far ?? rim];
        const hole = { y: chin, h: H - chin - brow, z: z0 + far, w: faceW - far - near + 1 };
        const [cy, cz] = [hole.y + hole.h / 2, hole.z + hole.w / 2];
        const front = fx + thick;
        const hollows = range(style.portholes ?? 0).map((index) => [hole.y + hole.h * (0.26 + index * 0.48), Math.min(hole.w * 0.44, hole.h * 0.225)]);
        for (const [y, r] of hollows) b.ring(metal(0x3a3d44, 0.3), "x", front, y, cz, r, 2, { steps: 64 });
        if (style.portholes) for (const [y, z, tall, wide] of [[hole.y, hole.z, 2, hole.w], [hole.y + hole.h - 2, hole.z, 2, hole.w], [hole.y, hole.z, hole.h, 2], [hole.y, hole.z + hole.w - 2, hole.h, 2]]) b.box(style.lit ? light : metal(0x6f7580, 0.3), front, y, z, 0.8, tall, wide);
        if (style.screen) { b.block(gloss(0x08090b), front - 0.5, chin * 0.16, z0 + 10, 2, chin * 0.7, faceW - 20, { axis: "x", r: 4, soft: 0.3 }); b.sign("+x", front + 1.7, chin * 0.51, midZ, faceW - 28, chin * 0.58, dial("panel"), { lit: true }); }
        b.plate(shell, "x", rect(-wall, z0, H + wall * 2, faceW + 1, 5), fx, thick, { holes: style.portholes ? hollows.map(([y, r]) => round(y, cz, r, 64)) : open && style.relief !== "gem" ? [rect(hole.y, hole.z, hole.h, hole.w, 4)] : [], soft: 1.4 });
        if (style.form === "mesh" && style.pattern === "slats") for (let y = 18; y < H - 12; y += 17) b.tilted(shell, front - 7, y, midZ, 4, 11, faceW - 18, "Z", 0.35);
        else if (style.pattern === "bars") {
          const [pitch, width] = style.bars ?? [13, 7];
          b.sheet(mesh(shade, "fine"), "+x", fx + 6, cy, cz, hole.w, hole.h, 30);
          for (let z = hole.z + (style.bars ? pitch - width : 6); z < hole.z + hole.w - width + 1; z += pitch) b.block(style.bars && style.wood ? wood(style.trim) : shell, front - 13, hole.y, z, style.bars ? 15 : 13, hole.h, width, { axis: "y", r: 1.4, soft: 0.5 });
          if (style.edge) { const strip = wood(style.trim); for (const z of [z0 + 0.6, W - 6]) b.block(strip, front - 2, 2, z, 3.4, H - 4, 6, { axis: "y", r: 1.5, soft: 0.5 }); b.block(strip, front - 2, H - 6, z0 + 1, 3.4, 7, faceW - 2, { axis: "x", r: 2 }); }
        } else if (style.relief) b.add(style.relief === "gem" ? shell : mesh(shade, "fine"), relief(style.relief, hole.w, hole.h), new T.Matrix4().makeRotationY(PI / 2).setPosition(front - 3, cy, cz));
        else if (style.form === "mesh") {
          b.sheet(mesh(shade, style.pattern === "facets" ? "fine" : style.pattern), "+x", front - 3, cy, cz, hole.w, hole.h, { round: 12, fine: 30, facets: 30, triangle: 20, hex: 14, dash: 22, open: 72 }[style.pattern] ?? 10);
          if (style.pattern === "facets") for (const index of range(5)) b.tilted(shell, front - 2.5, 30 + index * ((H - 60) / 4), midZ, 1.6, 2, faceW * 1.02, "X", index % 2 ? 0.36 : -0.36);
        }
        // Lines over the mesh or the closed front, from edge to edge: [z, y] as parts of the open part, from the window side.
        const at = ([u, v]) => [hole.z + hole.w * (1 - u), hole.y + hole.h * v];
        for (const [from, to, kind = "ridge", thickness = 3] of style.lines ?? []) {
          const [[za, ya], [zb, yb]] = [at(from), at(to)];
          b.tilted(kind === "light" ? light : kind === "wood" ? wood(WALNUT) : kind === "gold" ? gold : kind === "dark" ? rubber : shell, front - (kind === "ridge" ? 1.6 : -0.3), (ya + yb) / 2, (za + zb) / 2, kind === "ridge" ? 5 : 1.4, thickness, Math.hypot(za - zb, ya - yb) + (kind === "ridge" ? 0 : 1), "X", -Math.atan2(yb - ya, zb - za));
        }
        // Upright ribs over the closed strip at the far side.
        if (style.ribs) for (let z = z0 + 5; z < z0 + far - 5; z += 7.5) b.block(shell, front - 2, 3, z, 4, H - 6, 4, { axis: "y", r: 1.2, soft: 0.4 });
        // A wooden frame around the mesh.
        if (style.frame) { const strip = wood(style.frame); const wide = 11; for (const z of [z0 + 1, W - wide]) b.block(strip, front - 3, 1, z, 5, H - 2, wide, { axis: "x", r: 1.5, soft: 0.5 }); for (const y of [1, H - wide - 1]) b.block(strip, front - 3, y, z0 + wide, 5, wide, faceW - wide * 2, { axis: "x", r: 1, soft: 0.5 }); }
        if (style.form === "wood") b.sheet(mesh(shade, "fine"), "+x", fx + 4, cy, cz, hole.w, hole.h, 30);
        if (style.form === "solid" && !style.lines) { b.box(rubber, fx + 3, 6, W - 0.4, thick - 8, H - 12, 1.2); b.box(rubber, front - 0.5, 20, z0 + 8, 0.7, 1.2, faceW - 16); }
        const closed = style.chin > 20 || style.form === "solid";
        if (style.text) b.sign("+x", front + 0.1, style.chin > 20 ? chin * (style.ports === "front" ? 0.2 : 0.5) : closed ? 30 : 4.2, midZ, closed ? 54 : 46, closed ? 10 : 6, style.text, { color: white ? "#555b66" : "#aeb5c0" });
      }
      // Feet.
      if (style.feet === "legs") { b.block(shell, -wall, -24, back - wall, 22, 24, whole + wall * 2, { axis: "x", r: 2 }); b.block(shell, D - 4, -24, back - wall, 9 + thick, 24, whole + wall * 2, { axis: "x", r: 2 }); b.box(inner, 20, -14, back + 20, D - 24, 13, whole - 50); }
      else if (style.feet === "blocks") for (const x of [4, D - 32]) for (const z of [back + 2, W - 34]) b.block(shell, x - (cut && z < 0 && x > 99 ? cut : 0), -15, z, 36, 14, 32, { axis: "y", r: 3 });
      else if (style.feet === "peg") for (const x of [34, D - 20]) for (const z of [back + 24, W - 22]) { b.rod(shell, "y", x, -6, z, 11, 10, { sides: 28 }); b.rod(steel, "y", x, -12, z, 11.4, 3, { sides: 28 }); b.rod(rubber, "y", x, -14.2, z, 10, 1.6, { sides: 28 }); }
      else if (style.feet === "wedge") for (const [x, way] of [[6, 1], [D + 12, -1]]) for (const z of [back + 2, W - 44]) b.plate(shell, "z", [[x, -wall], [x + 74 * way, -wall], [x + 52 * way, -15], [x + 10 * way, -15]], z, 40, { soft: 0.6 });
      else for (const x of [16, D - 62]) { b.block(shell, x, -13, back + 4, 46, 12, whole - 8, { axis: "y", r: 6 }); b.block(rubber, x + 3, -15, back + 8, 40, 2, whole - 16, { axis: "y", r: 5 }); }
      const plank = style.form === "wood" && white ? 0x8d755a : style.trim; // The light version of a wooden front is oak, the dark one walnut.
      if (style.form === "wood") {
        const [pitch, width] = style.slats ?? [11.5, 7.2];
        const count2 = Math.floor((faceW - 26) / pitch) + 1;
        const start = midZ - ((count2 - 1) * pitch + width) / 2;
        for (const index of range(count2)) b.block(wood(plank), fx + thick - 14, style.chin ?? 9, start + index * pitch, style.slats ? 11 : 14, H - 9 - (style.chin ?? 9), width, { axis: "y", r: 1.6, soft: 0.5 });
      }
      const group = b.done();
      // Panes that belong to the case itself.
      const low = base ? base + 2 : 0;
      const pane = (geometry, x, y, z) => { const made = new T.Mesh(geometry, shop.glass("front", [0.93, 0.945, 0.95])); made.position.set(x, y, z); made.name = "pane"; made.raycast = () => {}; group.add(made); };
      if (glass && (corner || style.form === "glass" || style.portholes)) pane(shop.keep(`frontpane${H}|${low}|${corner ? W : faceW}`, () => new T.BoxGeometry(3, H - 4 - low, corner ? W : faceW - 8)), fx + thick - 1, (H + low) / 2, corner ? W / 2 : midZ);
      if (glass && style.roof) pane(...(style.bare ? [shop.keep(`roofpane${D}|${W}|bare`, () => new T.BoxGeometry(D + 8, 3, W)), D / 2 + 2, H + 1, W / 2] : [shop.keep(`roofpane${D}|${whole}`, () => new T.BoxGeometry(D - 74, 2, whole - 34)), D / 2 - 13, H + 1, back + 16 + (whole - 34) / 2]));
      // Fans. Those with lights carry them only when the product has them.
      const spin = { frame: color === BLACK ? 0x17191d : color, color: white ? 0xe4e7ec : 0x24272c, lit: style.lit ? "ring" : null, blades: 9 };
      const place3 = (fanSize, x, y, z, axis, name) => { const wheel = fan(fanSize, 25, spin); if (axis === "x") wheel.rotation.y = PI / 2; if (axis === "y") wheel.rotation.x = -PI / 2; wheel.position.set(x, y, z); wheel.name = name; group.add(wheel); };
      if (corner) {
        const row = Math.min(3, Math.floor((D - 20) / 122));
        if (dual) for (const index of range(style.below ?? row)) place3(120, D - 74 - index * 122, 20, Math.max(62, W / 2), "y", "floor-fan");
        const gap = D - 290;
        if (gap > 100 && !compact) for (const index of range(style.sides ?? Math.min(3, Math.floor((H - (dual ? 50 : floor + 20)) / 122)))) place3(120, D - 72, H - (style.sides === 3 ? 66 : 74) - index * 122, 15, "z", "side-fan");
        for (const index of range(style.deck ?? 0)) place3(120, D - 74 - index * 122, floor + 13, W / 2, "y", "deck-fan");
      } else if (style.portholes) for (const index of range(style.portholes)) place3(160, D - 14, (style.chin ?? 9) + (H - (style.chin ?? 9) - (style.brow ?? 9)) * (0.26 + index * 0.48), W / 2 - (behind - 24) / 2 - 11, "x", "front-fan");
      else if (style.form !== "solid") for (const index of range(count)) place3(size, D - 14, H - 6 - Math.max(0, (style.brow ?? 0) - 12) - size * (index + 0.5), style.far > 40 ? W - (style.near ?? 9) - size / 2 - 4 : Math.max(size / 2 + 2, W / 2), "x", "front-fan");
      else for (const index of range(Math.min(2, count))) place3(size, D - 14, H - 6 - Math.max(0, (style.brow ?? 0) - 12) - size * (index + 0.5), style.far > 40 ? W - (style.near ?? 9) - size / 2 - 4 : Math.max(size / 2 + 2, W / 2), "x", "front-fan");
      place3(120, 14, fanY, fanZ, "x", "back-fan");
      return group;
    },

    // What closes the open side: a pane, or the mesh of cases that have no window. It can be taken off to see the parts.
    glass({ inside: { depth, height, width }, floor = 0, compact, short }, part) {
      const style = detail("case", part);
      const low = style.base && !compact && !short ? Math.max(40, floor - 2) + 2 : 0;
      const group = new T.Group();
      const b = bench();
      if (style.side === "mesh") {
        const color = finish(part);
        const skin = pale(color) ? plastic(color) : paint(0x1c1e23);
        b.plate(skin, "z", rect(2, 0, depth - 2, height, 2), width, 3, { holes: [rect(12, 10, depth - 22, height - 20, 2)], soft: 0.5 });
        b.sheet(shop.mesh(pale(color) ? 0xdfe2e7 : 0x33363d, "open"), "+z", depth / 2 + 1, height / 2, width + 1.6, depth - 22, height - 20, 24);
        return b.done(group);
      }
      const pane = new T.Mesh(new T.BoxGeometry(depth - 2, height + 1 - low, 3), shop.glass("side", [0.9, 0.915, 0.925]));
      pane.geometry.userData.own = true;
      shop.keep(pane.geometry, () => pane.geometry);
      pane.position.set(depth / 2 + 1, (height + low) / 2, width + 1.6);
      group.add(pane);
      for (const [x, y] of [[8, low + 10], [8, height - 10], [depth - 8, low + 10], [depth - 8, height - 10]]) b.rod(metal(0x2a2c31, 0.35), "z", x, y, width + 4, 5, 3, { sides: 20 });
      return b.done(group);
    },

    // The cables that can be seen: to the board, to the processor and to the graphics card.
    cables({ at, inside, compact: small, short }, { motherboard, gpu, psu }, white = false) {
      const compact = small || short;
      const b = bench();
      const sleeve = plastic(white ? 0xd5d8dd : 0x1a1c20);
      const bundle = (count, wide, axis, points, radius = 1.9) => { for (const index of range(count)) { const o = (index - (count - 1) / 2) * wide; b.hose(sleeve, points.map(([x, y, z]) => (axis === "x" ? [x + o, y, z] : axis === "y" ? [x, y + o, z] : [x, y, z + o])), radius, { steps: 20, sides: 7 }); } };
      if (!psu) return b.done();
      const board = at.motherboard;
      if (board && motherboard && !compact) {
        const [w, h] = board.size;
        const y = board.y + (w === 170 ? h - 108 : h - 124);
        const x = board.x + w - 6;
        const exit = Math.max(x + 22, 272);
        bundle(12, 4.2, "y", [[x, y, board.z + 12], [x, y, board.z + 26], [x + (exit - x) * 0.55, y, board.z + 28], [exit, y, board.z + 12], [exit + 1, y, -4]]);
        b.block(plastic(white ? 0xe3e6ea : 0x15171b), x - 5, y - 27, board.z + 12, 10, 54, 11, { r: 1 });
        bundle(w === 170 ? 4 : 8, 4.6, "x", [[board.x + (w === 170 ? 39 : 66), board.y + h - 7, board.z + 12], [board.x + (w === 170 ? 39 : 66), board.y + h - 6, board.z + 24], [board.x + (w === 170 ? 39 : 66), board.y + h + 8, board.z + 20], [board.x + (w === 170 ? 39 : 66), board.y + h + 14, -3]]);
      }
      const card = at.gpu;
      if (card && gpu && !["small", "pro"].includes(look("gpu", gpu).form) && look("gpu", gpu).plug !== "hidden") {
        const [length, thick, height] = card.size;
        const pins = card.connectors?.["8-pin"] ?? 0;
        const x = card.x + length * (pins ? 0.6 : 0.58) + 10 + (pins > 1 ? (pins - 1) * 10.5 : 0);
        const y = card.y + thick - 11;
        const z = card.z + height;
        const reach = Math.min(z + 22, inside.width - 4);
        const exit = Math.max(x + 40, compact ? x + 40 : 274);
        bundle(pins ? pins * 4 : 6, pins ? 4.8 : 3.2, "x", [[x, y, z - 1], [x, y + 1, reach - 4], [x + 6, y + 18, reach - 8], [x + 14, y + 30, z - 30], [exit > x + 90 ? x + 60 : x + 20, y + 26, 46], [exit > x + 90 ? exit : x + 24, y + 20, -4]], 1.8);
        b.block(plastic(0x15171b), x - (pins ? pins * 10.5 : 10), y - 5, z - 1, pins ? pins * 21 : 20, 10, 9, { r: 1 });
      }
      return b.done();
    },
  };

  // A front that is not flat. "star": small pyramids pressed into the mesh. "wave": folds that run down it. "gem": large cut faces.
  function relief(kind, width, height) {
    return shop.keep(`relief${kind}|${width}|${height}`, () => {
      const [across, up] = kind === "wave" ? [36, 24] : kind === "gem" ? [2, 4] : [4, Math.max(4, Math.round((height / width) * 4))];
      const deep = (i, j) => (kind === "wave" ? 5 * Math.sin((i / across) * 12 + Math.sin((j / up) * 3.1) * 2.2) : i === 0 || j === 0 || i === across || j === up ? 0 : kind === "gem" ? (j % 2 ? 26 : 8) : (i + j) % 2 ? 9 : 0);
      const points = [];
      const uv = [];
      const put = (i, j, z = deep(i, j)) => { points.push((i / across - 0.5) * width, (j / up - 0.5) * height, z); uv.push((i / across) * (width / 30), (j / up) * (height / 30)); };
      for (let i = 0; i < across; i += 1) for (let j = 0; j < up; j += 1) {
        if (kind === "wave") { put(i, j); put(i + 1, j); put(i + 1, j + 1); put(i, j); put(i + 1, j + 1); put(i, j + 1); } else if ((i + j) % 2) { put(i, j); put(i + 1, j); put(i, j + 1); put(i + 1, j); put(i + 1, j + 1); put(i, j + 1); } else { put(i, j); put(i + 1, j); put(i + 1, j + 1); put(i, j); put(i + 1, j + 1); put(i, j + 1); }
      }
      const geometry = new T.BufferGeometry();
      geometry.setAttribute("position", new T.Float32BufferAttribute(points, 3));
      geometry.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
      geometry.computeVertexNormals();
      return geometry;
    });
  }
  // A pattern of crossed threads for the sleeves of the hoses.
  function woven(color) {
    const art = shop.picture("woven", 64, 64, (pen) => { pen.fillStyle = "#9a9a9a"; pen.fillRect(0, 0, 64, 64); pen.lineWidth = 9; for (const [style, way] of [["#fff", 1], ["#4a4a4a", -1]]) { pen.strokeStyle = style; for (let x = -64; x < 128; x += 32) { pen.beginPath(); pen.moveTo(x, way > 0 ? 0 : 64); pen.lineTo(x + 64, way > 0 ? 64 : 0); pen.stroke(); } } }, { color: false, repeat: true });
    return shop.keep(`woven${color}`, () => { if (art) art.repeat.set(34, 4); return new T.MeshStandardMaterial({ color, roughness: 0.75, metalness: 0.05, bumpMap: art, bumpScale: 1.4 }); });
  }
  // What the round or square screen on a pump shows: a plain dial with no reading, because nothing is measured here.
  function dial(shape) {
    const tint = unlit ? "#aeb6c4" : glow === "rainbow" ? "#8fd0ff" : `#${glow.toString(16).padStart(6, "0")}`;
    return Object.assign((pen, w, h) => {
      const side = Math.min(w, h); const [x, y] = [w / 2, h / 2];
      pen.fillStyle = "#05070b";
      if (shape === "round") { pen.beginPath(); pen.arc(x, y, w / 2, 0, 7); pen.fill(); } else pen.fillRect(0, 0, w, h);
      if (shape.startsWith("panel")) { const wash = pen.createLinearGradient(0, 0, w, h); wash.addColorStop(0, tint); wash.addColorStop(0.55, "#101827"); wash.addColorStop(1, tint); pen.globalAlpha = 0.45; pen.fillStyle = wash; pen.fillRect(0, 0, w, h); pen.globalAlpha = 1; }
      pen.lineCap = "round"; pen.lineWidth = side * 0.045;
      pen.strokeStyle = "#1d2531"; pen.beginPath(); pen.arc(x, y, side * 0.37, PI * 0.75, PI * 2.25); pen.stroke();
      pen.strokeStyle = tint; pen.beginPath(); pen.arc(x, y, side * 0.37, PI * 0.75, PI * 1.6); pen.stroke();
      pen.fillStyle = "#f3f6fb"; pen.textAlign = "center"; pen.textBaseline = "middle"; pen.font = `700 ${side * 0.2}px 'IBM Plex Sans Hebrew', Arial, sans-serif`; pen.fillText("CPU", x, y);
      pen.fillStyle = tint; for (let index = 0; index < 5; index += 1) { const tall = side * (0.03 + 0.02 * ((index * 2) % 5)); pen.fillRect(x + side * (index * 0.06 - 0.13), y + side * 0.22 - tall, side * 0.035, tall); }
    }, { key: `dial${shape}${tint}` });
  }
  // A label of a drive: a coloured band, the name and the capacity.
  const tag = (style, size, kind) => Object.assign((pen, w, h) => {
    pen.fillStyle = style.label; pen.fillRect(0, 0, w, h);
    pen.fillStyle = style.bar; pen.fillRect(0, 0, w * 0.05, h);
    const light = style.label.startsWith("#f");
    pen.fillStyle = style.ink ?? (light ? "#1d2127" : "#f2f4f7"); pen.textBaseline = "middle"; pen.textAlign = "left";
    const write = (words, x, y, high, limit, weight = 700) => { let px = high; pen.font = `${weight} ${px}px 'IBM Plex Sans Hebrew', Arial, sans-serif`; const wide = pen.measureText(words).width; if (wide > limit) pen.font = `${weight} ${(px *= limit / wide)}px 'IBM Plex Sans Hebrew', Arial, sans-serif`; pen.fillText(words, x, y); };
    write(style.text, w * 0.1, h * 0.36, h * 0.34, w * 0.56); write(kind, w * 0.1, h * 0.72, h * 0.2, w * 0.5, 400);
    pen.textAlign = "right"; write(size, w * 0.95, h * 0.5, h * 0.36, w * 0.28);
  }, { key: `tag${style.text}${size}${kind}${style.label}` });
  // The labels of drives after the pictures of their makers (details.js). Words only, no emblems.
  const sticker = (own, size) => Object.assign((pen, w, h) => {
    const font = "'IBM Plex Sans Hebrew', Arial, sans-serif";
    const words = (text, x, y, px, color, { align = "left", weight = 700, limit = 0.9 * W } = {}) => {
      pen.font = `${weight} ${px}px ${font}`; pen.fillStyle = color; pen.textAlign = align; pen.textBaseline = "middle";
      const wide = pen.measureText(text).width; if (wide > limit) pen.font = `${weight} ${(px * limit) / wide}px ${font}`;
      pen.fillText(text, x, y);
    };
    const fill = (color, x, y, a, b) => { pen.fillStyle = color; pen.fillRect(x, y, a, b); };
    const area = (color, points) => { pen.fillStyle = color; pen.beginPath(); points.forEach(([x, y], index) => pen[index ? "lineTo" : "moveTo"](x * W, y * H)); pen.fill(); };
    const disk = ["wd", "arc", "data"].includes(own.label);
    // The label of a 3.5 inch drive stands upright on the short side.
    if (disk) { pen.translate(w, 0); pen.rotate(PI / 2); }
    const [W, H] = disk ? [h, w] : [w, h];
    const [main, second, third] = own.tint ?? [];
        pen.save();
    if (own.label === "wd") {
      pen.beginPath(); pen.roundRect(0, 0, W, H, [0, W * 0.2, 0, 0]); pen.clip(); fill(main, 0, 0, W, H);
      pen.fillStyle = third; pen.beginPath(); pen.arc(W * 0.82, H * 0.62, W * 0.38, 0, 7); pen.fill();
      area(second, [[0, 0.52], [0.52, 1], [0, 1]]);
      words(own.name, W * 0.07, H * 0.2, H * 0.1, "#fff", { limit: W * 0.8 }); words(own.sub, W * 0.07, H * 0.31, H * 0.05, "#fff", { weight: 400 });
      words(size, W * 0.07, H * 0.9, H * 0.1, "#fff", { limit: W * 0.36 }); words("Western Digital", W * 0.94, H * 0.92, H * 0.04, "#fff", { align: "right" });
    } else if (own.label === "arc") {
      pen.beginPath(); pen.roundRect(0, 0, W, H, W * 0.05); pen.clip(); fill(main, 0, 0, W, H * 0.5); fill(second, 0, H * 0.5, W, H * 0.5);
      pen.fillStyle = "#08090a"; pen.beginPath(); pen.ellipse(W / 2, H * 0.49, W * 0.72, H * 0.36, -0.06, 0, 7); pen.fill();
      words("SEAGATE", W / 2, H * 0.085, H * 0.05, "#fff", { align: "center", weight: 400 });
      words(own.name, W / 2, H * 0.53, H * 0.085, third, { align: "center", limit: W * 0.72 });
      words(size, W * 0.94, H * 0.92, H * 0.1, "#08090a", { align: "right", limit: W * 0.4 });
    } else if (own.label === "data") {
      fill("#08090b", 0, 0, W, H); words("Western Digital", W * 0.08, H * 0.12, H * 0.055, "#fff");
      words("Ultrastar", W * 0.08, H * 0.31, H * 0.13, "#fff", { weight: 400 }); words(own.name, W * 0.08, H * 0.46, H * 0.1, "#fff"); words("DATA CENTER DRIVE", W * 0.08, H * 0.55, H * 0.04, "#fff");
      const ray = pen.createLinearGradient(0, 0, W, 0); ray.addColorStop(0, "#e0355f"); ray.addColorStop(0.5, "#7b4fd0"); ray.addColorStop(1, "#2f7fe0");
      fill(ray, 0, H * 0.73, W, H * 0.02); words(size, W / 2, H * 0.875, H * 0.17, "#fff", { align: "center" });
    } else if (own.label === "wedge") {
      fill(main, 0, 0, W, H); area(second, [[0, 0], [0.13, 0], [0.42, 1], [0, 1]]); area("#e8402c", [[0.36, 0.82], [1, 0.82], [1, 1], [0.415, 1]]); fill("#e8402c", 0, 0, W * 0.012, H);
      words(own.name, W * 0.95, H * 0.37, H * 0.2, "#fff", { align: "right" }); words(own.sub, W * 0.95, H * 0.58, H * 0.11, "#fff", { align: "right", weight: 400 });
      words(size, W * 0.17, H * 0.72, H * 0.2, "#fff", { limit: W * 0.14 }); words("SANDISK", W * 0.95, H * 0.915, H * 0.1, "#fff", { align: "right" });
    } else if (own.label === "black") {
      fill("#08080a", 0, 0, W, H); fill("#d8402f", 0, 0, W * 0.012, H); words("WD_BLACK SN850X NVMe SSD", W * 0.06, H * 0.16, H * 0.11, "#d9dbe0", { weight: 400 });
      words("WD_BLACK", W * 0.95, H * 0.15, H * 0.14, "#fff", { align: "right" }); words(own.name, W * 0.95, H * 0.33, H * 0.15, "#f08a24", { align: "right" });
      fill("#e2202b", W * 0.59, H * 0.78, W * 0.36, H * 0.19); words("POWERED BY SANDISK", W * 0.77, H * 0.88, H * 0.09, "#fff", { align: "center", limit: W * 0.32 });
    } else if (own.label === "rays") {
      fill(main, 0, 0, W, H); pen.strokeStyle = second; pen.lineWidth = H * 0.035;
      if (own.name === "OPTIMUS") { pen.setLineDash([H * 0.12, H * 0.09]); for (const index of range(7)) { pen.beginPath(); pen.moveTo(0, H * (0.1 + index * 0.133)); pen.lineTo(W * (0.38 - Math.abs(index - 3) * 0.03), H * (0.5 + (index - 3) * 0.075)); pen.stroke(); } } else for (const index of range(5)) { pen.beginPath(); [[0, 0], [0.07, 0.28], [0.1, 0.42], [0.16, 0.62], [0.18, 0.8], [0.23, 1]].forEach(([x, y], step) => pen[step ? "lineTo" : "moveTo"](W * (0.03 + index * 0.047 + x * (1 - index * 0.06)), H * y)); pen.stroke(); }
      words("SANDISK", W * 0.44, H * 0.24, H * 0.16, "#e0202a"); words(own.name, W * 0.44, H * 0.42, H * 0.16, "#fff", { limit: W * 0.5 });
      words("NVMe SSD", W * 0.44, H * 0.85, H * 0.09, "#fff", { weight: 400 }); words(own.sub, W * 0.96, H * 0.84, H * 0.15, "#fff", { align: "right" });
    } else if (own.label === "samsung") {
      fill("#111215", 0, 0, W, H); const [accent, strip] = own.tint; fill(strip, W * 0.94, H * 0.06, W * 0.045, H * 0.88);
      if (own.sub) {
        words("SAMSUNG", W * 0.05, H * 0.14, H * 0.12, "#fff"); words(own.name, W * 0.05, H * 0.36, H * 0.24, "#fff");
        own.sub.split(" ").forEach((word, index) => words(word, W * 0.05, H * (0.59 + index * 0.21), H * 0.22, index ? "#fff" : accent));
        words(size, W * 0.28, H * 0.82, H * 0.14, "#d9dbe0");
      } else {
        const [number, word] = own.name.split(" ");
        words("V-NAND SSD", W * 0.05, H * 0.17, H * 0.13, "#d9dbe0", { weight: 400 }); words(number, W * 0.05, H * 0.39, H * 0.25, "#fff"); words(word, W * 0.05 + pen.measureText(`${number} `).width, H * 0.39, H * 0.25, accent);
        fill(accent, W * 0.05, H * 0.54, W * 0.24, H * 0.02); words("PCIe 4.0 NVMe M.2 SSD", W * 0.05, H * 0.65, H * 0.1, "#d9dbe0", { weight: 400 }); words(size, W * 0.36, H * 0.83, H * 0.15, "#fff"); words("SAMSUNG", W * 0.91, H * 0.17, H * 0.14, "#fff", { align: "right" });
      }
    } else {
      fill(main, 0, 0, W, H * 0.48); fill("#08090a", 0, H * 0.5, W, H * 0.5); fill("#d9dbe0", 0, H * 0.48, W, H * 0.025);
      words(own.name.slice(2), W * 0.93, H * 0.27, H * 0.52, "#0b0c0e", { align: "right" }); words("Lexar", W * 0.06, H * 0.74, H * 0.24, "#fff");
      words(own.name, W * 0.95, H * 0.68, H * 0.14, "#fff", { align: "right" }); words(own.sub, W * 0.95, H * 0.84, H * 0.08, "#fff", { align: "right", limit: W * 0.45 });
    }
    pen.restore();
  }, { key: `sticker${own.label}${own.name}${own.sub}${size}${own.tint}` });
  // Words that run along a stick of memory.
  const vertical = (words, color) => Object.assign((pen, w, h) => { pen.translate(w / 2, h / 2); pen.rotate(-PI / 2); pen.fillStyle = color; pen.textAlign = "center"; pen.textBaseline = "middle"; let px = w * 0.8; pen.font = `700 ${px}px 'IBM Plex Sans Hebrew', Arial, sans-serif`; const wide = pen.measureText(words).width; if (wide > h * 0.96) pen.font = `700 ${(px *= (h * 0.96) / wide)}px 'IBM Plex Sans Hebrew', Arial, sans-serif`; pen.fillText(words, 0, 0); }, { key: `vertical${words}${color}` });

  return { ...parts, fan, relight: shop.relight, release: shop.release, dispose: shop.dispose };
}
