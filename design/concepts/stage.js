// The 3D computer of the concepts. The models are EZPC's own illustrations (js/scene), placed by the real sizes of the parts.
// "apart" is how far the parts lie next to the case: 1 is all of them on the table, 0 is a finished computer.
import * as T from "./vendor/three.js";
import { layout } from "./scene/layout.js";
import { GLOWS, library } from "./scene/models.js";

export { GLOWS };
export const ORDER = ["case", "motherboard", "cpu", "cooler", "memory", "gpu", "storage", "psu"];
const calm = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
const studio = (renderer, tint) => {
  const room = new T.Scene();
  room.add(new T.Mesh(new T.BoxGeometry(20, 20, 20), new T.MeshBasicMaterial({ color: tint, side: T.DoubleSide })));
  for (const [x, y, z, w, hh, d, p] of [[0, 9, 2, 12, .2, 7, 7], [-9, 2, 5, .2, 9, 7, 3.6], [9, 3, 4, .2, 8, 7, 4.6], [0, 2, 9.5, 10, 6, .2, 2.8]]) {
    const lamp = new T.Mesh(new T.BoxGeometry(w, hh, d), new T.MeshBasicMaterial({ color: new T.Color(p, p, p * 1.06) }));
    lamp.position.set(x, y, z); room.add(lamp);
  }
  const maker = new T.PMREMGenerator(renderer); const map = maker.fromScene(room, .04).texture; maker.dispose(); return map;
};
const build = (kit, parts, color) => {
  const plan = layout(parts); const { inside, at, floor, compact, slotY } = plan;
  const extra = { inside, floor, compact, slotY: slotY - (at.motherboard?.y ?? 0), slots: at.memory?.slots ?? 4 };
  const groups = { case: kit.case(null, parts.case, { ...extra, slotY, color }) };
  for (const slot of ORDER) if (slot !== "case" && at[slot] && parts[slot]) {
    groups[slot] = kit[slot](at[slot], parts[slot], extra);
    const { x, y, z } = slot === "cooler" ? at.cooler.block ?? at.cooler : at[slot]; groups[slot].position.set(x, y, z);
  }
  if (at.cooler?.above === false) groups.case.getObjectsByProperty("name", "front-fan").forEach((item) => item.removeFromParent());
  return { plan, groups };
};
// On the table each part shows the side a person knows it by.
const LIE = { gpu: [-Math.PI / 2, 0], psu: [-Math.PI / 2, 0], memory: [0, -Math.PI / 2], cooler: [0, -Math.PI / 2], storage: [0, 0] };
const SPOT = {
  wide: { case: [-395, 0], motherboard: [25, 125], gpu: [25, -185], cpu: [245, 205], memory: [245, 20], cooler: [425, 165], storage: [250, -195], psu: [425, -130] },
  tall: { case: [-165, 265], motherboard: [270, 385], cpu: [170, 75], memory: [345, 80], gpu: [-215, -190], cooler: [25, -185], storage: [190, -170], psu: [335, -165] },
};

export function stage(canvas, { mode = "case", tint = 0x27304a, glow = "blue", view = [.62, 1.2], floor = null, shift = 0, margin = .94, onpick, onframe, apart = 0, color = null, drag = true } = {}) {
  const renderer = new T.WebGLRenderer({ canvas, antialias: true, alpha: true });
  renderer.toneMapping = T.ACESFilmicToneMapping; renderer.shadowMap.enabled = Boolean(floor);
  const scene = new T.Scene(); scene.environment = studio(renderer, tint);
  const camera = new T.PerspectiveCamera(26, 1, 20, 12000);
  const key = new T.DirectionalLight(0xffffff, 1.9); key.position.set(-500, 700, 1500); key.castShadow = Boolean(floor);
  Object.assign(key.shadow.camera, { left: -900, right: 900, top: 900, bottom: -900, near: 10, far: 4000 }); key.shadow.mapSize.set(2048, 2048); key.shadow.radius = 6; key.shadow.bias = -.0006;
  scene.add(key, new T.HemisphereLight(0xe6eeff, 0x20283c, .7));
  const world = new T.Group(); scene.add(world);
  if (floor) { const mat = floor(T); world.add(mat); mat.receiveShadow = true; }
  const s = { turn: view[0], tilt: view[1], apart, zoom: 1, aimTurn: view[0], aimTilt: view[1], aimApart: apart, glow, color, shift, focus: null, spin: false };
  let kit, pivots = {}, plan, parts = {}, frame = 0, glass, size = [1, 1], tall = false, radius = 2000;
  const draw = () => { frame ||= requestAnimationFrame(render); };
  const centre = new T.Vector3();
  function place() {
    const k = s.apart, ease = k * k * (3 - 2 * k);
    for (const [slot, p] of Object.entries(pivots)) {
      const spot = SPOT[tall ? "tall" : "wide"][slot];
      if (mode === "table") {
        const delay = slot === "case" ? 0 : Math.sin(Math.PI * k) * 180;
        p.position.set(p.home.x + (spot[0] - p.home.x) * ease, p.home.y + (spot[1] - p.home.y) * ease, p.home.z + ((slot === "case" ? p.home.z : p.lie) - p.home.z) * ease + delay);
        const [rx, ry] = LIE[slot] ?? [0, 0]; p.rotation.set(rx * ease, ry * ease, 0);
      } else p.position.set(p.home.x, p.home.y, p.home.z + (p.out ?? 0) * ease);
    }
    if (glass) glass.visible = k < .02;
  }
  const points = [];
  function fit() {
    const { clientWidth: w, clientHeight: hh } = canvas; if (!w || !hh || !plan) return;
    size = [w, hh]; const was = tall; tall = mode === "table" && w / hh < 1.05 && w < 760; if (was !== tall) place();
    renderer.setPixelRatio(Math.min(devicePixelRatio, 2)); renderer.setSize(w, hh, false); camera.aspect = w / hh; camera.updateProjectionMatrix();
    points.length = 0; camera.clearViewOffset();
    const far = mode === "table" ? (tall ? [-400, -350, 420, 530] : [-630, -330, 520, 320]) : null;
    for (const x of [0, 1]) for (const y of [0, 1]) for (const z of [0, 1]) points.push(mode === "table" ? new T.Vector3(far[x * 2], far[y * 2 + 1], z * 150) : new T.Vector3((x - .5) * plan.inside.depth * 1.06, (y - .5) * plan.inside.height * 1.12, (z - .5) * plan.inside.width * 1.15));
    const free = 1 - Math.abs(s.shift);
    for (radius = 700; radius < 9000; radius *= 1.03) { aim(radius, view[0], view[1]); if (points.every((p) => { const q = p.clone().project(camera); return Math.abs(q.x) < free * margin && Math.abs(q.y) < margin; })) break; }
    draw();
  }
  function aim(r, turn, tilt) {
    camera.position.set(centre.x + r * Math.sin(tilt) * Math.sin(turn), centre.y + r * Math.cos(tilt), centre.z + r * Math.sin(tilt) * Math.cos(turn));
    if (mode === "table") camera.position.set(centre.x + r * Math.sin(turn), centre.y - r * Math.sin(tilt), centre.z + r * Math.cos(tilt) * Math.cos(turn));
    camera.lookAt(centre); camera.updateMatrixWorld();
  }
  function render() {
    frame = 0; let busy = s.spin && !document.hidden;
    if (s.spin) s.aimTurn += .0022;
    for (const [now, to, rate] of [["turn", "aimTurn", .14], ["tilt", "aimTilt", .14], ["apart", "aimApart", .07]]) {
      const gap = s[to] - s[now];
      if (calm() || Math.abs(gap) < .0008) s[now] = s[to]; else { s[now] += now === "apart" ? Math.sign(gap) * Math.min(Math.abs(gap), .022) : gap * rate; busy = true; }
    }
    const near = 1 - s.apart; // A finished computer is smaller than a full table, so the camera comes closer.
    if (mode === "table") centre.set((tall ? 0 : -60) * s.apart, (tall ? 90 : -5) * s.apart, 30 + 60 * near); else centre.set(0, 0, 90 * s.apart);
    place(); aim(radius * (mode === "table" ? 1 - .3 * near : 1 + .32 * s.apart) / s.zoom, s.turn, s.tilt);
    if (s.shift) camera.setViewOffset(size[0], size[1], -s.shift * size[0] / 2, 0, size[0], size[1]); else camera.clearViewOffset();
    renderer.render(scene, camera); onframe?.(api); if (busy) draw();
  }
  function make() {
    for (const p of Object.values(pivots)) p.removeFromParent(); glass?.removeFromParent(); kit?.dispose();
    kit = library({ glow: GLOWS[s.glow] }); const made = build(kit, parts, s.color); plan = made.plan; pivots = {};
    const mid = new T.Vector3(plan.inside.depth / 2, plan.inside.height / 2, mode === "table" ? 0 : plan.inside.width / 2);
    for (const [slot, group] of Object.entries(made.groups)) {
      const box = new T.Box3().setFromObject(group), c = box.getCenter(new T.Vector3()), d = box.getSize(new T.Vector3());
      const p = new T.Group(); group.position.sub(c); p.add(group); p.home = c.clone().sub(mid); p.size = d; p.userData.slot = slot;
      const [rx, ry] = LIE[slot] ?? [0, 0]; p.flat = [ry ? d.z : d.x, rx ? d.z : d.y]; p.lie = (rx ? d.y : ry ? d.x : d.z) / 2 + 2;
      if (mode === "table") { p.home.z += 24; p.home.x += -395 * 0; }
      p.out = { motherboard: 40, cpu: 130, memory: 190, storage: 170, cooler: 330, gpu: 300, psu: 260 }[slot];
      group.traverse((m) => { if (m.isMesh && floor) { m.castShadow = true; m.receiveShadow = true; } });
      pivots[slot] = p; world.add(p);
    }
    if (mode !== "table") { glass = kit.glass({ inside: plan.inside }); glass.position.sub(mid); world.add(glass); }
    fit(); draw();
  }
  // One finger turns the computer sideways and still scrolls the page up and down.
  const ray = new T.Raycaster(); let held = null, moved = 0;
  if (drag) {
    canvas.style.touchAction = "pan-y"; canvas.style.cursor = "grab";
    canvas.addEventListener("pointerdown", (e) => { held = e; moved = 0; s.spin = false; canvas.setPointerCapture(e.pointerId); });
    canvas.addEventListener("pointermove", (e) => { if (!held) return; const dx = e.clientX - held.clientX, dy = e.clientY - held.clientY; held = e; moved += Math.abs(dx) + Math.abs(dy);
      if (mode === "table") { s.aimTurn = Math.max(-.7, Math.min(.7, s.aimTurn - dx * .003)); s.aimTilt = Math.max(.05, Math.min(1, s.aimTilt - dy * .003)); } else { s.aimTurn -= dx * .008; s.aimTilt = Math.min(1.6, Math.max(.3, s.aimTilt - dy * .006)); } draw(); });
    for (const name of ["pointerup", "pointercancel"]) canvas.addEventListener(name, (e) => { held = null; if (name === "pointercancel" || moved > 6) return; const r = canvas.getBoundingClientRect();
      ray.setFromCamera(new T.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, 1 - ((e.clientY - r.top) / r.height) * 2), camera);
      for (const hit of ray.intersectObjects(Object.values(pivots), true)) { let n = hit.object; while (n && !n.userData.slot) n = n.parent; if (n) return onpick?.(n.userData.slot); } });
  }
  new ResizeObserver(fit).observe(canvas);
  const api = {
    update(next) { parts = next; make(); },
    set(next) { const again = ("glow" in next && next.glow !== s.glow) || ("color" in next && next.color !== s.color); if ("apart" in next) { next.aimApart = next.apart; delete next.apart; } Object.assign(s, next); if (again) make(); if ("shift" in next) fit(); draw(); },
    turn(by) { s.spin = false; s.aimTurn = mode === "table" ? Math.max(-.7, Math.min(.7, s.aimTurn + by)) : s.aimTurn + by; draw(); },
    home() { s.aimTurn = view[0]; s.aimTilt = view[1]; s.zoom = 1; draw(); }, draw, state: s,
    // Where a part is on the screen: its middle, and the lower edge as it lies on the table.
    at(slot, edge = 0) { const p = pivots[slot]; if (!p) return null; const q = new T.Vector3(p.position.x, p.position.y + edge * (p.flat?.[1] ?? 0) / 2, mode === "table" ? 0 : p.position.z).project(camera); return [(q.x + 1) / 2 * size[0], (1 - q.y) / 2 * size[1]]; },
  };
  return api;
}

// Small pictures of single parts and of whole computers, drawn from the same models.
let booth;
export function picture(product, { w = 360, h = 240, tint = 0x6f7fa8, glow = "blue", parts } = {}) {
  if (!booth) { const canvas = document.createElement("canvas"); const renderer = new T.WebGLRenderer({ canvas, antialias: true, alpha: true, preserveDrawingBuffer: true }); renderer.toneMapping = T.ACESFilmicToneMapping; const scene = new T.Scene(); scene.environment = studio(renderer, tint); const key = new T.DirectionalLight(0xffffff, 1.6); key.position.set(-400, 800, 900); scene.add(key); booth = { renderer, scene, canvas }; }
  const { renderer, scene, canvas } = booth; const kit = library({ glow: GLOWS[glow] }); const root = new T.Group(); let dir = [.5, .45, 1];
  if (product.category === "laptop") { root.add(laptop(product)); dir = [.55, .42, 1]; }
  else if (product.category === "desktop") { root.add(mini(product, kit)); dir = [.8, .45, 1]; }
  else { const own = parts ?? { [product.category]: product }; const { groups, plan } = build(kit, own, null); const g = groups[product.category]; if (parts) { for (const x of Object.values(groups)) root.add(x); root.add(kit.glass({ inside: plan.inside })); } else root.add(g); const [rx, ry] = LIE[product.category] ?? [0, 0]; if (!parts && product.category !== "case") { root.rotation.set(rx, ry, 0); dir = product.category === "gpu" ? [.25, .5, 1] : product.category === "cooler" ? [.5, .25, 1] : [.35, .3, 1]; } else dir = [.72, .22, 1]; }
  scene.add(root); const box = new T.Box3().setFromObject(root), c = box.getCenter(new T.Vector3()), r = box.getSize(new T.Vector3()).length() / 2;
  const camera = new T.PerspectiveCamera(22, w / h, 1, 9000); const v = new T.Vector3(...dir).normalize(); renderer.setPixelRatio(1); renderer.setSize(w * 2, h * 2, false);
  const d = box.getSize(new T.Vector3()), corners = []; for (const x of [-.5, .5]) for (const y of [-.5, .5]) for (const z of [-.5, .5]) corners.push(new T.Vector3(x * d.x, y * d.y, z * d.z).add(c));
  for (let far = r * 1.5; far < r * 14; far *= 1.04) { camera.position.copy(c).addScaledVector(v, far); camera.lookAt(c); camera.updateMatrixWorld(); if (corners.every((p) => { const q = p.clone().project(camera); return Math.abs(q.x) < .92 && Math.abs(q.y) < .92; })) break; }
  renderer.render(scene, camera); root.removeFromParent(); kit.dispose();
  return new Promise((done) => canvas.toBlob((blob) => done(URL.createObjectURL(blob)), "image/webp", .9));
}
const TONES = { black: 0x20252f, silver: 0xc3cad6, gray: 0x7b8596, white: 0xe4e9f1, blue: 0x38507f, gold: 0xc9b184, green: 0x5d7d6c, pink: 0xd8aab8 };
const metal = (color, rough = .4, m = .6) => new T.MeshStandardMaterial({ color, roughness: rough, metalness: m });
function plate(w, d, hh, r, material) { const s = new T.Shape(); s.moveTo(r, 0).lineTo(w - r, 0).quadraticCurveTo(w, 0, w, r).lineTo(w, d - r).quadraticCurveTo(w, d, w - r, d).lineTo(r, d).quadraticCurveTo(0, d, 0, d - r).lineTo(0, r).quadraticCurveTo(0, 0, r, 0); const g = new T.ExtrudeGeometry(s, { depth: hh, bevelSize: .8, bevelThickness: .8, bevelSegments: 2, curveSegments: 6 }); g.translate(-w / 2, -d / 2, 0); return new T.Mesh(g, material); }
function screen(w, hh) { const c = document.createElement("canvas"); c.width = 640; c.height = Math.round(640 * hh / w); const x = c.getContext("2d"); const g = x.createLinearGradient(0, 0, 640, c.height); g.addColorStop(0, "#0b1c52"); g.addColorStop(1, "#1d56e8"); x.fillStyle = g; x.fillRect(0, 0, 640, c.height); x.fillStyle = "#7fb8ff"; x.beginPath(); x.moveTo(0, c.height * .8); x.bezierCurveTo(200, c.height * .35, 380, c.height * 1.05, 640, c.height * .45); x.lineTo(640, c.height); x.lineTo(0, c.height); x.fill(); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; return new T.Mesh(new T.PlaneGeometry(w, hh), new T.MeshBasicMaterial({ map: t, toneMapped: false })); }
function laptop({ specs }) {
  const inch = specs.sizeIn?.value ?? 15, w = inch * 22.2, d = w * .69, body = metal(TONES[specs.color?.value] ?? TONES.gray), dark = metal(0x10141c, .7, .1), root = new T.Group();
  const base = plate(w, d, 13, 9, body); base.rotation.x = -Math.PI / 2; root.add(base);
  const keys = plate(w * .86, d * .42, .6, 4, dark); keys.rotation.x = -Math.PI / 2; keys.position.set(0, 14, -d * .17); root.add(keys);
  const cap = metal(0x2c3342, .6, .1); for (let r = 0; r < 5; r++) for (let c = 0; c < 14; c++) { if (r === 4 && c > 3 && c < 9) { if (c === 6) { const k = new T.Mesh(new T.BoxGeometry(w * .29, 1.6, d * .066), cap); k.position.set(w * .01, 15.6, -d * .17 + 2 * d * .08); root.add(k); } continue; } const k = new T.Mesh(new T.BoxGeometry(w * .051, 1.6, d * .066), cap); k.position.set((c - 6.5) * w * .0595, 15.6, -d * .17 + (r - 2) * d * .08); root.add(k); }
  const pad = plate(w * .34, d * .27, .5, 4, metal(0x8a94a6, .5, .3)); pad.rotation.x = -Math.PI / 2; pad.position.set(0, 13.9, d * .28); root.add(pad);
  const lid = new T.Group(), tall = d * .97, back = plate(w, tall, 5, 9, body); back.position.set(0, tall / 2, -6); lid.add(back);
  const bezel = plate(w - 4, tall - 4, .4, 7, dark); bezel.position.set(0, tall / 2, -.1); lid.add(bezel); const s = screen(w - 16, tall - 26); s.position.set(0, tall / 2 + 3, 1.6); lid.add(s);
  lid.position.set(0, 12, -d / 2); lid.rotation.x = -.3; root.add(lid); return root;
}
function mini({ specs }, kit) {
  const body = metal(TONES[specs.color?.value] ?? 0x2b313d, .45, .5), dark = metal(0x0f131b, .7, .1), root = new T.Group();
  if (specs.kind?.value === "mini") { const b = plate(128, 128, 44, 16, body); b.rotation.x = -Math.PI / 2; root.add(b); const t = plate(112, 112, 1, 12, dark); t.rotation.x = -Math.PI / 2; t.position.y = 45; root.add(t); for (const [x, w] of [[-38, 13], [-18, 13], [4, 9]]) { const p = new T.Mesh(new T.BoxGeometry(w, 6, 2), dark); p.position.set(x, 20, 64.6); root.add(p); } const on = new T.Mesh(new T.CylinderGeometry(4.5, 4.5, 2, 24), new T.MeshBasicMaterial({ color: 0x7fb8ff })); on.rotation.x = Math.PI / 2; on.position.set(42, 20, 64.8); root.add(on); return root; }
  const fans = specs.gpuOptions ? 3 : 0, b = plate(200, 400, 380, 6, body); b.rotation.y = 0; b.position.set(0, 200, -190); root.add(b); const f = plate(184, 384, 1, 4, dark); f.position.set(0, 200, 191); root.add(f);
  for (let i = 0; i < fans; i++) { const w = kit.fan(118, 12, { frame: false }); w.position.set(0, 330 - i * 126, 193); root.add(w); }
  if (!fans) { const d = new T.Mesh(new T.BoxGeometry(150, 3, 2), body); d.position.set(0, 300, 192.5); root.add(d); const on = new T.Mesh(new T.CylinderGeometry(7, 7, 2, 24), new T.MeshBasicMaterial({ color: 0x7fb8ff })); on.rotation.x = Math.PI / 2; on.position.set(0, 345, 193); root.add(on); }
  return root;
}
