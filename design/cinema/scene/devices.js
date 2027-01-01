// The exhibits that are not computer parts: laptop, monitor, keyboard, mouse, headphones, phone, tablet, router.
// Original illustrations by EZPC. They show a kind of product, never an exact model, and carry no maker's name.
import * as T from "../vendor/three.js";
import { rect, round, workshop } from "./kit.js";

const TAU = Math.PI * 2, { sin, cos, abs, sqrt, pow, max } = Math;
export const SKIN = { black: 0x0d0f13, graphite: 0x23272f, gray: 0x565d69, silver: 0xbcc3cd, white: 0xc4cad4, blue: 0x2f4a86, pink: 0xd9a6b4, red: 0x9c2733, green: 0x4d7362, gold: 0xc9b184, purple: 0x6e5ca6 };
// The picture on every screen: gates of light, one behind the other. It is the sign of EZPC, drawn here.
const art = (hue = 0) => Object.assign((c, w, h) => {
  const A = [["#071026", "#426dff", "#43dfd0"], ["#04161a", "#43dfd0", "#8fa8ff"], ["#0e0a24", "#8a6bff", "#43dfd0"], ["#160a10", "#ff6a4d", "#426dff"]][hue % 4];
  c.fillStyle = A[0]; c.fillRect(0, 0, w, h); const g = c.createRadialGradient(w * .5, h * .62, 0, w * .5, h * .62, w * .6); g.addColorStop(0, A[1]); g.addColorStop(.25, `${A[1]}88`); g.addColorStop(1, `${A[1]}00`); c.fillStyle = g; c.fillRect(0, 0, w, h);
  for (let i = 9; i >= 0; i--) { const k = pow(.74, 9 - i), W = w * 1.25 * k, H = h * 1.5 * k, x = w * .5 - W / 2, y = h * .62 - H * .62; c.beginPath(); c.roundRect(x, y, W, H, Math.min(W, H) * .22); c.fillStyle = `rgba(2,5,12,${.34})`; if (i < 9) c.fill(); c.lineWidth = max(1, w * .0085 * k); c.strokeStyle = i % 2 ? A[1] : A[2]; c.shadowColor = c.strokeStyle; c.shadowBlur = w * .03 * k; c.stroke(); c.shadowBlur = 0; }
  const f = c.createLinearGradient(0, h * .62, 0, h); f.addColorStop(0, "rgba(2,5,12,0)"); f.addColorStop(1, "rgba(2,5,12,.72)"); c.fillStyle = f; c.fillRect(0, h * .62, w, h * .38);
}, { key: `art${hue}` });

// Round things look round: neighbouring faces share a normal unless the edge between them is sharp.
function smooth(g, crease = .62) {
  const p = g.attributes.position, n = g.attributes.normal, map = new Map(), key = (i) => `${Math.round(p.getX(i) * 20)},${Math.round(p.getY(i) * 20)},${Math.round(p.getZ(i) * 20)}`, keys = [], src = n.array.slice(), lim = Math.cos(crease);
  if (p.count > 260000) return; for (let i = 0; i < p.count; i++) { const k = key(i); keys.push(k); (map.get(k) ?? map.set(k, []).get(k)).push(i); }
  for (let i = 0; i < p.count; i++) { const a = src[i * 3], b = src[i * 3 + 1], c = src[i * 3 + 2]; let x = 0, y = 0, z = 0; for (const j of map.get(keys[i])) { const d = src[j * 3], e = src[j * 3 + 1], f = src[j * 3 + 2]; if (a * d + b * e + c * f > lim) { x += d; y += e; z += f; } } const l = Math.hypot(x, y, z) || 1; n.setXYZ(i, x / l, y / l, z / l); }
}

export function devices({ glow = 0x426dff } = {}) {
  const shop = workshop(glow), { metal, plastic, gloss, rubber, light } = shop;
  const bench = () => { const b = shop.bench(), done = b.done; b.done = (g) => { const made = done(g); for (const m of made.children) if (m.isMesh && !m.material.map && m.material !== light) smooth(m.geometry); return made; }; return b; };
  const skin = (color, rough = .38) => { const c = SKIN[color] ?? SKIN.graphite; return shop.keep(`skin${c}${rough}`, () => new T.MeshPhysicalMaterial({ color: c, roughness: rough, metalness: .75, clearcoat: .25, clearcoatRoughness: .4 })); };
  const soft = (color, rough = .55) => { const c = SKIN[color] ?? SKIN.graphite; return shop.keep(`soft${c}${rough}`, () => new T.MeshPhysicalMaterial({ color: c, roughness: rough, metalness: .05, clearcoat: .12, clearcoatRoughness: .5 })); };
  const glassy = shop.keep("glassy", () => new T.MeshPhysicalMaterial({ color: 0x05070b, roughness: .06, metalness: 0, clearcoat: 1 }));
  const flatten = (g) => (g.index ? g.toNonIndexed() : g);
  const legends = (rows, W, D) => Object.assign((c, w, h) => { const k = w / W; c.fillStyle = "rgba(235,241,250,.92)"; c.textAlign = "center"; c.textBaseline = "middle"; for (const [x, z, text, size] of rows) { c.font = `600 ${size * k}px "Google Sans", Arial, sans-serif`; c.fillText(text, (x + W / 2) * k, (z + D / 2) * k); } }, { key: `legend${W}${rows.length}` });
  // Keys in rows. Returns what is written on them.
  function keys(b, mat, accent, { x0, z0, pitch, rows, y, tall, gap = 1.6, size = 5 }) {
    const marks = []; rows.forEach((row, r) => { let x = x0; for (const [text, w = 1, tone] of row) { if (text !== null) { b.block(tone ? accent : mat, x + gap / 2, y, z0 + r * pitch + gap / 2, w * pitch - gap, tall, pitch - gap, { axis: "y", r: pitch * .17, soft: Math.min(tall * .3, 1.4) }); if (text) marks.push([x + w * pitch / 2, z0 + (r + .5) * pitch, text, text.length > 2 ? size * .66 : size]); } x += w * pitch; } }); return marks;
  }
  const line = (s) => [...s].map((c) => [c]);
  const ROWS = [[["esc", 1, 1], ...line("1234567890-="), ["⌫", 2]], [["tab", 1.5], ...line("QWERTYUIOP[]"), ["\\", 1.5]], [["caps", 1.75], ...line("ASDFGHJKL;'"), ["enter", 2.25, 1]], [["shift", 2.25], ...line("ZXCVBNM,./"), ["shift", 1.75], ["↑"]], [["ctrl", 1.25], ["", 1.25], ["alt", 1.25], ["", 6.25], ["alt"], ["fn"], ["←"], ["↓"], ["→"]]];

  const kit = {
    shop,
    laptop({ color = "graphite", inch = 15, hue = 0, open = 1.86 } = {}) {
      const w = inch * 22.4, d = w * .67, root = new T.Group(), b = bench(), body = skin(color), dark = plastic(0x12151b);
      b.plate(body, "y", rect(-w / 2, -d / 2, w, d, 14), 2, 13, { soft: 2.6 }); for (const x of [-1, 1]) for (const z of [-1, 1]) b.rod(rubber, "y", x * w * .4, 1.4, z * d * .4, 8, 2.4);
      const kw = w * .9, pitch = kw / 15, rows = ROWS.map((r) => r.map(([t, k, a]) => [t, k, 0])), kz = -d / 2 + d * .12; b.plate(dark, "y", rect(-kw / 2 - 2, kz - 2, kw + 4, pitch * 5 + 4, 4), 14.6, .8, { soft: 0 });
      const marks = keys(b, plastic(0x1e222b), plastic(0x1e222b), { x0: -kw / 2, z0: kz, pitch, rows, y: 15.2, tall: 1.5, gap: 2.2, size: 7 });
      b.sheet(light, "+y", 0, 15.5, kz + pitch * 2.5, kw - 3, pitch * 5 - 3); b.sign("+y", 0, 16.85, kz + pitch * 2.5, kw, pitch * 5, Object.assign(legends(marks.map(([x, z, t, s]) => [x, z - kz - pitch * 2.5, t, s]), kw, pitch * 5), { key: `lap${inch}` }), { lit: true });
      b.plate(plastic(0x2a303b), "y", rect(-w * .18, d * .18, w * .36, d * .27, 6), 14.9, .5, { soft: 0 }); for (const x of [-1, 1]) b.sheet(shop.mesh(0x0c0e12, "fine"), "+y", x * w * .476, 15.3, kz + pitch * 2.5, 8, pitch * 5, 6);
      for (const x of [-w * .5, w * .5]) for (let i = 0; i < 3; i++) b.box(dark, x - .3, 6, -d * .3 + i * 22, .6, 5, 13);
      root.add(b.done()); const lid = new T.Group(), l = bench(), h = d * .96; l.plate(body, "z", rect(-w / 2, 0, w, h, 14), -5, 5.6, { soft: 1.6 }); l.plate(glassy, "z", rect(-w / 2 + 2.5, 2.5, w - 5, h - 5, 11), .6, .8, { soft: 0 });
      l.sign("+z", 0, h / 2 + 3, 1.5, w - 14, h - 24, art(hue), { lit: true, back: "#04070c" }); l.rod(metal(0x2b303a), "z", 0, h - 5.4, 1.5, 1.6, .4); l.ring(light, "z", 0, h * .55, -5.2, 13, .9); lid.add(l.done()); lid.position.set(0, 13, -d / 2 + 5); lid.rotation.x = Math.PI / 2 - open; root.add(lid); return root;
    },
    monitor({ color = "black", inch = 27, hue = 1, wide = 16 / 9, curved = false } = {}) {
      const w = inch * 25.4 * wide / sqrt(1 + wide * wide), h = w / wide, root = new T.Group(), b = bench(), body = soft(color, .46), arm = skin(color === "white" ? "silver" : "graphite", .3), y = 150;
      const bend = (g) => { if (!curved) return g; const R = 1500; for (const m of g.children) { const p = m.geometry.clone(); m.updateMatrix(); p.applyMatrix4(m.matrix); m.position.set(0, 0, 0); m.quaternion.identity(); m.scale.set(1, 1, 1); m.geometry = p; const a = p.attributes.position; for (let i = 0; i < a.count; i++) { const x = a.getX(i), t = x / R, z = a.getZ(i); a.setX(i, (R - z) * sin(t)); a.setZ(i, R - (R - z) * cos(t)); } a.needsUpdate = true; } return g; };
      const p = bench(); if (!curved) { p.box(glassy, -w / 2, y, 0, w, h, 6); p.box(body, -w / 2, y, -9, w, h, 9); }
      const show = new T.Mesh(new T.PlaneGeometry(w - 7, h - 13, 48, 1), new T.MeshBasicMaterial({ toneMapped: false, map: shop.picture(`screen${hue}${wide}`, 1400, Math.round(1400 * (h - 13) / (w - 7)), art(hue)) })); show.position.set(0, y + h / 2 + 2, curved ? 13 : 9);
      if (!curved) { p.plate(body, "z", rect(-w * .36, y + h * .16, w * .72, h * .62, 26), -30, 22, { soft: 6 }); p.ring(light, "z", 0, y + h * .47, -30.5, 46, 2); } const face = p.done(); face.add(show); if (curved) { const shell = new T.Mesh(new T.BoxGeometry(w, h, 15, 48, 1, 1), body); shell.position.set(0, y + h / 2, -1.5); shell.castShadow = true; face.add(shell); } root.add(bend(face));
      b.block(arm, -24, 12, -72, 48, y + h * .5, 16, { axis: "z", r: 8 }); b.rod(arm, "z", 0, y + h * .47, -44, 34, 34); b.plate(arm, "y", rect(-125, -150, 250, 200, 22), 0, 9, { soft: 3 }); b.rod(body, "y", 0, 12, -64, 40, 8); root.add(b.done()); return root;
    },
    keyboard({ color = "black", accent = "blue" } = {}) {
      const pitch = 19.05, W = 15 * pitch + 18, D = 5 * pitch + 18, b = bench(), cap = soft(color === "white" ? "white" : color, .6), root = new T.Group(); const at = color === "white" ? plastic(0x426dff) : plastic(0x2c6f9c); void accent;
      b.plate(skin(color === "white" ? "silver" : "graphite", .34), "y", rect(-W / 2, -D / 2, W, D, 9), 0, 17, { soft: 2.4 }); b.plate(plastic(0x0d1016), "y", rect(-W / 2 + 7, -D / 2 + 7, W - 14, D - 14, 4), 16.6, .8, { soft: 0 }); b.sheet(light, "+y", 0, 17.7, 0, W - 18, D - 18); b.sheet(light, "+z", 0, 8, D / 2 + .1, W - 30, 1.6);
      const marks = keys(b, cap, at, { x0: -7.5 * pitch, z0: -2.5 * pitch, pitch, rows: ROWS, y: 18.6, tall: 9.5, gap: 2.1, size: 5.6 }); b.sign("+y", 0, 28.25, 0, 15 * pitch, 5 * pitch, color === "white" ? Object.assign((c, w, h) => { const k = w / (15 * pitch); c.fillStyle = "#2a3342"; c.textAlign = "center"; c.textBaseline = "middle"; for (const [x, z, t, s] of marks) { c.font = `600 ${s * k}px "Google Sans", Arial`; c.fillText(t, (x + 7.5 * pitch) * k, (z + 2.5 * pitch) * k); } }, { key: "kbw" }) : Object.assign(legends(marks, 15 * pitch, 5 * pitch), { key: "kb" }), { lit: color !== "white" });
      const g = b.done(); g.rotation.x = .09; root.add(g); root.userData.flat = true; return root;
    },
    mouse({ color = "black" } = {}) {
      const L = 122, W = 64, H = 39, N = 48, M = 22, pos = [], uv = [], idx = [], root = new T.Group();
      const edge = (a) => { const c = cos(a), s = sin(a), z = s * L / 2 * (1 - .02 * s), waist = 1 - .13 * pow(cos(s * 1.5), 6) + .05 * s; return [Math.sign(c) * pow(abs(c), .72) * W / 2 * waist, Math.sign(s) * pow(abs(s), .86) * abs(z) / max(abs(s), .001) * max(abs(s), .001)]; };
      const hill = (z, k) => { const t = z / (L / 2), spine = H * (1 - .42 * pow(max(0, -t + .12), 1.7) - .5 * pow(max(0, t - .1), 2.3)); return 6 + (spine - 6) * pow(max(0, 1 - pow(k, 3.1)), .62); };
      for (let j = 0; j <= M; j++) for (let i = 0; i <= N; i++) { const [x, z] = edge(i / N * TAU), k = pow(j / M, .8); pos.push(x * k, hill(z * k, k), z * k); uv.push(i / N, j / M); }
      for (let j = 0; j < M; j++) for (let i = 0; i < N; i++) { const a = j * (N + 1) + i; idx.push(a, a + 1, a + N + 2, a, a + N + 2, a + N + 1); }
      const g = new T.BufferGeometry(); g.setAttribute("position", new T.Float32BufferAttribute(pos, 3)); g.setAttribute("uv", new T.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
      const shell = new T.Mesh(g, soft(color, .44)); shell.castShadow = true; root.add(shell); const b = bench(), out = []; for (let i = 0; i < N; i++) { const [x, z] = edge(i / N * TAU); out.push([x * .97, -z * .97]); }
      b.plate(plastic(0x0d1016), "y", out.map(([x, z]) => [x, -z]), 1, 5.6, { soft: .6 });
      const seam = (pts, r, m) => b.hose(m, pts, r, { steps: 40, sides: 6 }); const top = (x, z) => { let k = 0; for (let t = 0; t < 1; t += .02) { const [ex] = edge(Math.asin(Math.max(-1, Math.min(1, z / (L / 2))))); k = abs(x) / max(abs(ex), 1); } return hill(z, Math.min(.96, sqrt(k * k + pow(z / (L / 2), 2)))); };
      seam([-56, -50, -44, -40].map((z) => [0, top(0, z) + .1, z]), .9, rubber); seam([-22, -14, -6, 2].map((z) => [0, top(0, z) + .1, z]), .9, rubber); seam([-27, -18, -9, 0, 9, 18, 27].map((x) => [x, top(x, 3 + x * x * .008) + .05, 3 + x * x * .008]), .8, rubber);
      b.rod(rubber, "x", 0, top(0, -31) - 3.4, -31, 11.5, 7.5, { sides: 36 }); b.ring(light, "x", 0, top(0, -31) - 3.4, -31, 11.2, .9); for (let i = 0; i < 24; i++) { const a = i / 24 * TAU; b.tilted(plastic(0x242933), 0, top(0, -31) - 3.4 + sin(a) * 11.6, -31 + cos(a) * 11.6, 7, 1, 1.4, "X", -a); }
      b.add(light, flatten(new T.TubeGeometry(new T.CatmullRomCurve3(Array.from({ length: 30 }, (_, i) => { const [x, z] = edge((.1 + i / 29 * .8) * Math.PI); return new T.Vector3(x * .985, 7.4, z * .985); })), 80, 1.1, 6))); root.add(b.done()); return root;
    },
    headphones({ color = "black", cup = null } = {}) {
      const b = bench(), root = new T.Group(), shell = soft(color, .42), leather = soft(color === "white" ? "silver" : "black", .7), steel = metal(0xaeb6c2, .24), R = 84, arc = (r, a0, a1, n = 24) => Array.from({ length: n }, (_, i) => { const a = a0 + (a1 - a0) * i / (n - 1); return new T.Vector3(r * cos(a), 92 + r * 1.06 * sin(a), 0); });
      const strap = (pts, wide, thick, mat) => { const s = new T.Shape(); rect(-thick / 2, -wide / 2, thick, wide, thick * .48).forEach(([x, y], i) => (i ? s.lineTo(x, y) : s.moveTo(x, y))); s.closePath(); b.add(mat, flatten(new T.ExtrudeGeometry(s, { steps: 60, bevelEnabled: false, extrudePath: new T.CatmullRomCurve3(pts) }))); };
      strap(arc(R + 6, .16, Math.PI - .16), 26, 5, shell); strap(arc(R - 2, .5, Math.PI - .5), 30, 13, leather); for (const s of [-1, 1]) { const x = s * 80; b.hose(steel, [[s * 88, 110, 0], [s * 91, 88, 0], [s * 92, 64, 0]], 3.4); b.hose(shell, [[s * 90, 74, 0], [s * 96, 66, 24], [s * 92, 30, 41]], 4.6); b.hose(shell, [[s * 90, 74, 0], [s * 96, 66, -24], [s * 92, 30, -41]], 4.6);
        const side = new T.Group(), c = bench(); const oval = Array.from({ length: 48 }, (_, i) => { const a = i / 48 * TAU; return [cos(a) * 38, sin(a) * 46]; }), inner = oval.map(([p, q]) => [p * .56, q * .6]);
        c.plate(leather, "z", oval, -18, 17, { holes: [inner], soft: 7 }); c.plate(plastic(0x0b0d12), "z", inner, -12, 2, { soft: 0 }); c.plate(shell, "z", oval.map(([p, q]) => [p * 1.02, q * 1.02]), -1, 20, { soft: 6 }); c.plate(cup ? skin(cup) : metal(0x2c323d, .32), "z", oval.map(([p, q]) => [p * .74, q * .74]), 18.4, 2, { soft: .8 }); const rim = oval.map(([p, q]) => new T.Vector3(p * .8, q * .8, 19.4)); c.add(light, flatten(new T.TubeGeometry(new T.CatmullRomCurve3(rim, true), 90, 1.1, 6, true)));
        side.add(c.done()); side.position.set(x - s * 2, 34, 0); side.rotation.y = s * Math.PI / 2; root.add(side); }
      root.add(b.done()); return root;
    },
    phone({ color = "blue", hue = 0, back = false } = {}) {
      const w = 76, h = 158, d = 8.6, b = bench(), rim = skin(color, .22), root = new T.Group(); b.plate(rim, "z", rect(-w / 2, 0, w, h, 14), -d / 2, d, { soft: 1.8 }); b.plate(glassy, "z", rect(-w / 2 + 1.8, 1.8, w - 3.6, h - 3.6, 12.4), d / 2 - .2, .5, { soft: 0 });
      b.sign("+z", 0, h / 2, d / 2 + .5, w - 7, h - 7, Object.assign((c, W, H) => { c.beginPath(); c.roundRect(0, 0, W, H, W * .15); c.clip(); art(hue)(c, W, H); c.fillStyle = "#04060a"; c.beginPath(); c.roundRect(W * .37, H * .022, W * .26, H * .028, H * .02); c.fill(); }, { key: `phone${hue}` }), { lit: true }); b.plate(soft(color, .34), "z", rect(-w / 2 + 2, 2, w - 4, h - 4, 12), -d / 2 - .5, .6, { soft: 0 });
      b.plate(rim, "z", rect(-w / 2 + 7, h - 46, w - 14, 38, 17), -d / 2 - 3.4, 3.2, { soft: 1.2 }); for (const x of [-19, 0, 19]) { b.rod(metal(0x1c2028, .25), "z", x, h - 27, -d / 2 - 4.2, 9.2, 3.4, { sides: 36 }); b.rod(glassy, "z", x, h - 27, -d / 2 - 6, 6.6, .6, { sides: 32 }); b.ring(metal(0x9aa4b2, .2), "z", x, h - 27, -d / 2 - 5.9, 8.6, .6); } b.box(rim, w / 2 - .2, h * .6, -2, 1, 22, 4); const g = b.done(); if (back) g.rotation.y = Math.PI; root.add(g); return root;
    },
    tablet({ color = "silver", hue = 2 } = {}) {
      const w = 252, h = 180, d = 6.4, b = bench(), root = new T.Group(); b.plate(skin(color, .26), "z", rect(-w / 2, 0, w, h, 13), -d / 2, d, { soft: 1.3 }); b.plate(glassy, "z", rect(-w / 2 + 1.6, 1.6, w - 3.2, h - 3.2, 11.6), d / 2 - .2, .5, { soft: 0 }); b.sign("+z", 0, h / 2, d / 2 + .5, w - 15, h - 15, Object.assign((c, W, H) => { c.beginPath(); c.roundRect(0, 0, W, H, W * .025); c.clip(); art(hue)(c, W, H); }, { key: `tab${hue}` }), { lit: true });
      b.rod(soft("white", .4), "x", 0, h + 5, 0, 4.4, 150, { sides: 24 }); b.rod(soft("white", .4), "x", 79, h + 5, 0, 4.4, 9, { end: 1.2, sides: 24 }); root.add(b.done()); return root;
    },
    router({ color = "black" } = {}) {
      const b = bench(), root = new T.Group(), body = soft(color, .5); b.plate(body, "y", rect(-120, -80, 240, 160, 30), 6, 30, { soft: 7 }); b.plate(shop.mesh(0x22262f, "triangle"), "y", rect(-92, -54, 184, 96, 14), 36.2, .5, { soft: 0 }); b.add(light, flatten(new T.TubeGeometry(new T.CatmullRomCurve3(rect(-104, -64, 208, 128, 24).map(([x, z]) => new T.Vector3(x, 36.8, z)), true, "catmullrom", .1), 160, 1.3, 6, true)));
      for (const [x, a] of [[-104, .2], [-40, .07], [40, -.07], [104, -.2]]) { const m = new T.Matrix4().makeRotationZ(a), g = flatten(new T.ExtrudeGeometry((() => { const s = new T.Shape(); rect(-8, 0, 16, 150, 7).forEach(([p, q], i) => (i ? s.lineTo(p, q) : s.moveTo(p, q))); return s; })(), { depth: 6, bevelSize: 1.5, bevelThickness: 1.5, bevelSegments: 2 })); b.add(body, g, m.setPosition(x, 26, -84)); b.rod(rubber, "x", x, 24, -80, 8, 18); }
      for (let i = 0; i < 5; i++) b.sheet(light, "+z", -30 + i * 15, 18, 80.4, 5, 2); root.add(b.done()); return root;
    },
    // A low stand for an exhibit.
    plinth(w, d, h) { const b = bench(); b.plate(shop.keep("plinth", () => new T.MeshStandardMaterial({ color: 0x131a26, roughness: .3, metalness: .65 })), "y", rect(-w / 2, -d / 2, w, d, Math.min(w, d) * .2), 0, h, { soft: 3 }); return b.done(); },
    set({ color = "black" } = {}) { const g = new T.Group(), k = kit.keyboard({ color }), m = kit.mouse({ color }); m.position.set(205, 0, 8); m.rotation.y = Math.PI - .2; g.add(k, m); return g; },
    headset({ color = "black" } = {}) { const g = kit.headphones({ color }), b = bench(); b.hose(rubber, [[-92, 22, 30], [-96, 2, 62], [-70, -18, 96], [-34, -24, 108]], 2.6); b.rod(soft("black", .8), "x", -27, -24, 108, 7.5, 20); b.ring(light, "x", -38, -24, 108, 5, .8); g.add(b.done()); return g; },
    buds({ color = "white" } = {}) {
      const g = new T.Group(), b = bench(), body = soft(color, .24); b.plate(body, "y", rect(-31, -24, 62, 48, 21), 0, 20, { soft: 6 }); b.plate(rubber, "y", rect(-28, -21, 56, 42, 18), 19.6, .8, { soft: 0 }); b.sheet(light, "+z", 0, 8, 24.2, 5, 1.6); const lid = bench(); lid.plate(body, "y", rect(-31, 0, 62, 48, 21), 0, 12, { soft: 5 }); const L = lid.done(); L.position.set(0, 21, -24); L.rotation.x = -1.25; g.add(L);
      for (const s of [-1, 1]) { const e = bench(); e.add(body, flatten(new T.SphereGeometry(8.6, 32, 24)).clone().translate(0, 17, 0)); e.rod(body, "y", 0, 3, 1.5, 3.7, 26, { end: 4.2, sides: 24 }); e.add(rubber, flatten(new T.SphereGeometry(5.2, 24, 16)).clone().translate(-s * 7.6, 18.5, 1)); e.rod(metal(0xb9c1cc, .25), "y", 0, -9.4, 1.5, 3.5, 1.4); const o = e.done(); o.position.set(s * 13, 24, 2); o.rotation.z = -s * .1; g.add(o); } g.add(b.done()); return g;
    },
    phones({ color = "graphite", hue = 0 } = {}) { const g = new T.Group(), a = kit.phone({ hue, color }), b = kit.phone({ back: true, color }); a.position.set(-24, 0, 20); b.position.set(40, 0, -24); b.rotation.y = -.16; g.add(b, a); return g; },
    mesh({ color = "white" } = {}) { const g = new T.Group(); [[-66, 0], [66, 26], [0, -92]].forEach(([x, z]) => { const b = bench(), c = round(x, z, 46, 56); b.plate(soft(color, .5), "y", c.map(([p, q]) => [p, -q]), 0, 112, { soft: 10 }); b.ring(light, "y", x, 9, -z, 46.2, .9); g.add(b.done()); }); return g; },
    point({ color = "white" } = {}) { const g = new T.Group(), b = bench(), c = round(0, 0, 92, 72); b.plate(soft(color, .5), "z", c, 0, 30, { soft: 11 }); b.ring(light, "z", 0, 0, 30.3, 32, 1.5); g.add(b.done()); return g; },
    netswitch({ color = "black" } = {}) { const g = new T.Group(), b = bench(); b.plate(skin(color === "white" ? "white" : "graphite", .4), "y", rect(-120, -55, 240, 110, 6), 0, 30, { soft: 2 }); for (let i = 0; i < 8; i++) { const x = -102 + i * 25; b.box(rubber, x, 6, 54.6, 17, 14, 1); b.box(metal(0xc9a24a, .3), x + 3, 15, 55.3, 11, 2, .6); b.sheet(light, "+z", x + 8.5, 24, 55.4, 5, 1.6); } g.add(b.done()); return g; },
    mini({ color = "gray" } = {}) { const g = new T.Group(), b = bench(), body = skin(color, .32); b.plate(body, "y", rect(-66, -66, 132, 132, 20), 3, 46, { soft: 3 }); b.plate(rubber, "y", rect(-60, -60, 120, 120, 16), 0, 4, { soft: 0 }); b.plate(shop.mesh(0x14181f, "fine"), "y", rect(-52, -52, 104, 104, 12), 49.1, .4, { soft: 0 }); for (const [x, w] of [[-44, 14], [-24, 14], [-3, 9]]) b.box(rubber, x, 18, 65.6, w, 6.4, 1); b.ring(metal(0x9aa4b2, .3), "z", 40, 22, 66.2, 7, .8); b.sheet(light, "+z", 40, 22, 66.4, 4, 4); g.add(b.done()); return g; },
    aio({ color = "silver", hue = 0 } = {}) { const g = kit.monitor({ inch: 27, hue, color: color === "black" ? "black" : "white" }), b = bench(); b.plate(soft(color === "black" ? "black" : "white", .46), "z", rect(-299, 100, 598, 56, 8), -10, 16, { soft: 2 }); b.sheet(light, "+z", 0, 126, 6.4, 46, 2); g.add(b.done()); return g; },
    tower({ color = "black" } = {}) { const g = new T.Group(), b = bench(), body = skin(color === "white" ? "white" : color === "black" ? "black" : color, .42); b.plate(body, "z", rect(-105, 8, 210, 430, 8), -400, 396, { soft: 3 }); b.plate(plastic(0x0a0c11), "z", rect(-96, 18, 192, 410, 8), -5, 6, { soft: 1 }); b.plate(shop.clear(0x223044, .22), "x", rect(70, -378, 340, 340, 6), 105, 2.4, { soft: .6 }); for (const x of [-80, 80]) for (const z of [-360, -40]) b.box(rubber, x - 12, 0, z - 20, 24, 9, 40); for (const x of [-98, 98]) b.sheet(light, "+z", x, 223, 1.6, 2.4, 380); g.add(b.done()); for (let i = 0; i < 3; i++) { const f = shop.fan(128, 16, { lit: "ring", frame: null, color: 0x1a1e26 }); f.position.set(0, 356 - i * 132, 4); g.add(f); } return g; },
    office({ color = "black" } = {}) { const g = new T.Group(), b = bench(), body = skin(color === "white" ? "white" : color, .42); b.plate(body, "z", rect(-85, 6, 170, 360, 10), -300, 300, { soft: 3 }); b.plate(shop.mesh(0x12161d, "hex"), "z", rect(-70, 24, 140, 220, 8), .2, .6, { soft: 0 }); for (const [x, w] of [[-52, 15], [-28, 15], [-4, 10]]) b.box(rubber, x, 302, .2, w, 6.5, .8); b.ring(metal(0x9aa4b2, .3), "z", 48, 305, .6, 8, .9); b.sheet(light, "+z", 48, 305, .8, 4, 4); b.sheet(light, "+z", 0, 272, .8, 140, 1.8); g.add(b.done()); return g; },
    fan({ color = "black" } = {}) { const g = new T.Group(); [-64, 64].forEach((x, i) => { const f = shop.fan(120, 25, { lit: "ring", frame: color === "white" ? 0xd6d9de : 0x15181e, color: color === "white" ? 0xd6d9de : 0x1c2027 }); f.position.set(x, 60, i * -40); g.add(f); }); return g; },
  };
  return kit;
}
