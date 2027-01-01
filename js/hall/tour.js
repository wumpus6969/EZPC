// The computer on the home page that opens into its parts while the page scrolls, and is put together again for a budget.
// It stands in the same hall as the products above it. The places of the parts come from the 3D builder's own layout, by the
// known sizes of the chosen parts. The page (js/home-tour.js) says where the camera should be, and the scene follows softly.
import * as T from "./three.js";
import { layout } from "../scene/layout.js";
import { band, BLUE, clamp, FLOOR, loop, room, shaded, SKY, spring, step, tame } from "./stage.js";
import { GLOWS, library } from "./models.js";

const PI = Math.PI, { sin, cos, min, max, hypot } = Math, ICE = 0x43dfd0;
const ease = (k) => { const x = clamp(k); return x * x * x * (x * (x * 6 - 15) + 10); };
const ORDER = ["psu", "storage", "motherboard", "gpu", "cpu", "memory", "cooler"];
// Where each part floats when the computer is open: its way out of the case, and a small turn.
const OUT = { psu: [-470, 40, 210, .25, -.5, .1], storage: [330, -60, 470, .5, .3, .2], motherboard: [-20, 40, 190, 0, 0, 0], gpu: [170, -70, 470, .3, -.34, .06], cpu: [-10, 90, 420, -.25, .35, 0], memory: [300, 170, 380, -.1, .5, .12], cooler: [-210, 250, 250, .12, -.25, -.08], glass: [60, 0, 1000, 0, 0, 0] };
// When each part moves, from 0 to 1. The last one in is the first one out.
const WHEN = { motherboard: .04, psu: .12, storage: .22, gpu: .3, cpu: .42, memory: .5, cooler: .58, glass: .7 };

// level 2: cinematic, 1: balanced. still: no movement at all, for the pictures of assets/hall.
export function createTour(canvas, { level = 1, pale = false, still = false, side = -1, onframe, onslow } = {}) {
  const renderer = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" });
  renderer.toneMapping = T.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.06; renderer.shadowMap.enabled = true; renderer.shadowMap.type = T.PCFShadowMap; renderer.shadowMap.autoUpdate = false;
  const scene = new T.Scene(), camera = new T.PerspectiveCamera(30, 1, 60, 16000), world = new T.Group(), hall = new T.Group(); scene.add(world, hall);
  const sky = new T.Mesh(new T.SphereGeometry(9000, 32, 24), shaded(SKY)); sky.position.y = -10; scene.add(sky);
  const key = new T.DirectionalLight(0xffffff, 2); key.castShadow = true; key.shadow.bias = -.0006; key.shadow.normalBias = 2.6; key.shadow.radius = 4; Object.assign(key.shadow.camera, { left: -1100, right: 1100, top: 1100, bottom: -900, near: 100, far: 4600 }); key.position.set(600, 1900, 1500);
  const cold = new T.DirectionalLight(0x5f86ff, 1), sea = new T.DirectionalLight(ICE, 1.5), inner = new T.PointLight(0xffffff, 0, 1000, 1.25), lamps = [new T.PointLight(ICE, 0, 1700, 1.1), new T.PointLight(ICE, 0, 1700, 1.1)];
  cold.position.set(-1400, 500, -900); sea.position.set(1500, 260, -500); scene.add(key, cold, sea, inner, ...lamps);

  const stone = new T.MeshStandardMaterial({ roughness: .42, metalness: .55 }), gates = [];
  for (let i = 0; i < 6; i++) {
    const w = 3500, h = 1420, W = 9000, H = 4200, shape = new T.Shape(), hole = new T.Path();
    shape.moveTo(-W / 2, -2600).lineTo(W / 2, -2600).lineTo(W / 2, H).lineTo(-W / 2, H).closePath();
    loop(w + 120, h * 2 + 120, 420).forEach(([x, y], k) => (k ? hole.lineTo(x, y) : hole.moveTo(x, y))); shape.holes.push(hole);
    const wall = new T.Mesh(new T.ExtrudeGeometry(shape, { depth: 150, bevelEnabled: false }), stone), line = new T.Mesh(band(w + 60, h * 2 + 60, 390, 5), new T.MeshBasicMaterial({ toneMapped: false }));
    wall.position.z = -1075 - i * 980; line.position.z = -916 - i * 980; hall.add(wall, line); gates.push(line);
  }
  // The ring of light that rises around the computer and assembles it.
  const ringColor = new T.MeshBasicMaterial({ toneMapped: false }), haloColor = new T.MeshBasicMaterial({ transparent: true, opacity: .1, depthWrite: false, blending: T.AdditiveBlending }), ring = new T.Mesh(new T.BufferGeometry(), ringColor), halo = new T.Mesh(new T.BufferGeometry(), haloColor);
  ring.rotation.x = halo.rotation.x = -PI / 2; scene.add(ring, halo);

  let kit = null, plan = null, pivots = {}, rotors = [], floor = null, composer = null, env = {}, size = [0, 0], radius = 2000, frame = 0, last = 0, clock = 0, spun = 0, clean = false, shown = true, ended = false, goal = {};
  const gaps = [];
  // Everything that moves is a spring. It starts from wherever it is, so a scroll up runs the same way back.
  const now = { turn: spring(.9), tilt: spring(1.32), far: spring(1.04), x: spring(0), y: spring(0), open: spring(0), ring: spring(0) };
  const pops = new Map();

  function paint() {
    const P = pale, u = sky.material.uniforms, f = floor.material.uniforms;
    u.low.value.set(P ? 0xdfe5ee : 0x0a111e); u.high.value.set(P ? 0xf6f8fb : 0x04070c); u.a.value.set(P ? 0xffffff : 0x1d3fa8); u.power.value = P ? .2 : .85;
    stone.color.set(P ? 0xdbe1ea : 0x0d131e);
    gates.forEach((line, i) => line.material.color.set(i % 2 ? (P ? 0xffffff : ICE) : BLUE).multiplyScalar(P ? 1 : (i % 2 ? .6 : 1) * (1 - i * .1)).lerp(new T.Color(P ? 0xdfe5ee : 0x04070c), P ? (i % 2 ? 0 : .35 + i * .08) : 0));
    f.base.value.set(P ? 0xd0d8e3 : 0x04070b); f.fog.value.copy(u.low.value).lerp(u.a.value, P ? 0 : .22); f.power.value = P ? .2 : .62; f.glow.value.set(P ? 0xffffff : ICE); f.shade.value = P ? 1 : 0;
    scene.environment = (env[P] ??= room(renderer, P)); scene.environmentIntensity = P ? 1.25 : .95; key.intensity = P ? 2.4 : 1.15; cold.intensity = P ? .6 : 1; sea.intensity = P ? .3 : 1.5;
    ringColor.color.set(P ? BLUE : ICE).lerp(new T.Color(1, 1, 1), P ? 0 : .45).multiplyScalar(P ? .95 : 1.7); haloColor.color.set(ICE); halo.visible = !P; clean = false;
  }
  function rig() {
    const fine = level > 1 ? 4096 : 2048; key.shadow.mapSize.set(fine, fine); key.shadow.map?.dispose(); key.shadow.map = null;
    floor?.removeFromParent(); floor?.dispose(); const s = level > 1 ? 1 : .6;
    floor = new T.Reflector(new T.PlaneGeometry(16000, 16000), { shader: FLOOR, textureWidth: Math.round(min(1400, canvas.clientWidth * 1.2) * s), textureHeight: Math.round(min(900, canvas.clientHeight * 1.2) * s), clipBias: .002, multisample: level > 1 ? 4 : 0 }); floor.rotation.x = -PI / 2; scene.add(floor);
    composer?.dispose(); composer = null;
    if (level > 1) { composer = new T.EffectComposer(renderer, new T.WebGLRenderTarget(4, 4, { type: T.HalfFloatType, samples: 4 })); composer.addPass(new T.RenderPass(scene, camera)); composer.addPass(new T.UnrealBloomPass(new T.Vector2(4, 4), .26, .7, .95)); composer.addPass(new T.OutputPass()); }
    paint(); size = [0, 0]; fit();
  }
  function fit() {
    const w = canvas.clientWidth, h = canvas.clientHeight; if (!w || !h) return; size = [w, h];
    const dots = min(devicePixelRatio, level > 1 ? 2 : 1.5); renderer.setPixelRatio(dots); renderer.setSize(w, h, false); composer?.setPixelRatio(dots); composer?.setSize(w, h); camera.aspect = w / h;
    const a = camera.fov * PI / 360, { depth, height, width } = plan?.inside ?? { depth: 480, height: 480, width: 300 };
    radius = hypot(depth, height, width) / 2 / sin(min(a, Math.atan(Math.tan(a) * camera.aspect))) * .98; clean = false; draw();
  }

  // Each part hangs on a point in its own middle, so it can float and turn around itself.
  function build(parts) {
    for (const p of Object.values(pivots)) p.removeFromParent(); kit?.dispose(); kit = library({ glow: GLOWS.blue }); pivots = {};
    plan = layout(parts); const { inside, at, floor: base, compact, slotY, behind, dual } = plan, groups = {};
    const extra = { inside, floor: base, compact, behind, dual, glass: true, slotY: slotY - (at.motherboard?.y ?? 0), slots: at.memory?.slots ?? parts.motherboard?.specs.dimmSlots?.value ?? 4 };
    groups.case = kit.case(null, parts.case, { ...extra, slotY, color: null });
    for (const slot of ORDER) if (at[slot] && parts[slot]) { const g = groups[slot] = kit[slot](at[slot], parts[slot], extra), p = slot === "cooler" ? at[slot].block ?? at[slot] : at[slot]; g.position.set(p.x, p.y, p.z); }
    groups.glass = kit.glass({ inside }); const mid = new T.Vector3(inside.depth / 2, -15.2, (inside.width - behind) / 2);
    for (const [slot, g] of Object.entries(groups)) { const box = new T.Box3().setFromObject(g), c = box.getCenter(new T.Vector3()), p = new T.Group(); g.position.sub(c); p.add(g); p.home = c.sub(mid); p.size = box.getSize(new T.Vector3()); pivots[slot] = p; world.add(p); }
    const cables = pivots.cables = new T.Group(), made = kit.cables(plan, parts); made.position.sub(mid); cables.add(made); cables.home = new T.Vector3(); world.add(cables);
    let lights = 0; rotors = []; world.traverse((m) => { if (m.name === "rotor") rotors.push(m); if (m.userData.light) lights += 1; }); tame(world);
    inner.userData.power = lights ? 3400 : 1500; inner.color.set(lights ? GLOWS.blue : 0xffffff).lerp(new T.Color(1, 1, 1), .3);
    const w = inside.depth + 230, d = inside.width + behind + 250, r = min(w, d) * .2;
    ring.geometry.dispose(); halo.geometry.dispose(); ring.geometry = band(w, d, r, 3.6); halo.geometry = band(w, d, r, 12); fit();
  }
  function place() {
    const open = now.open.x;
    for (const [slot, p] of Object.entries(pivots)) {
      const o = side > 0 && slot === "psu" ? [-250, -40, 420, -.3, .5, .1] : OUT[slot]; // In English the words stand on that side.
      if (!o) { p.position.copy(p.home); if (slot === "cables") p.visible = open < .05 && !pops.size; continue; }
      const k = ease((open - (.7 - WHEN[slot])) / .3), q = pops.get(slot)?.x ?? 0, float = k * (still ? 0 : sin(clock * .8 + p.home.x) * 7);
      p.position.set(p.home.x + o[0] * k + q * 20, p.home.y + o[1] * k + sin(PI * k) * 60 + float, p.home.z + o[2] * (k + q * .62 * (1 - k))); p.rotation.set(o[3] * k, o[4] * k, o[5] * k);
      if (slot === "glass") { p.visible = k < .97; p.children[0].children.forEach((m) => { if (m.geometry.type !== "BoxGeometry") m.visible = k < .04 && q < .05; }); } // Its four screws show only when they hold it, or they look like dots in the air.
    }
    const top = plan.inside.height + 40, y = 7 + now.ring.x * top, { width, depth, height } = plan.inside;
    ring.position.y = halo.position.y = y; lamps[0].position.set(-depth * .5, y + 20, width * .9); lamps[1].position.set(depth * .55, y + 20, width * .6); for (const l of lamps) l.intensity = pale ? 120 : 380;
    floor.material.uniforms.pool.value = pale ? 0 : clamp(1 - y / 700) * .12;
    inner.position.set(depth * .12, height * .68, width * .32); inner.intensity = (inner.userData.power ?? 0) * (1 - ease(open * 1.4)) * (pale ? .5 : 1);
  }
  function tick(t) {
    frame = 0; if (!plan) return; const gap = last ? t - last : 0, dt = still ? 1 : clamp(gap / 1000, .001, .05); last = t; clock += dt; let busy = false;
    for (const [name, s] of Object.entries(now)) if (step(s, dt, name === "open" || name === "ring" ? 9 : 7)) { busy = true; if (name === "open") clean = false; }
    for (const [slot, s] of pops) { clean = false; if (step(s, dt, 6)) busy = true; else pops.delete(slot); }
    const alive = level > 1 && !still; if (alive) { spun += dt * 7; for (const r of rotors) r.rotation.z = -spun; }
    place(); if (!clean) { renderer.shadowMap.needsUpdate = true; clean = true; }
    const turn = now.turn.x + (alive ? sin(clock * .22) * .085 : 0), tilt = clamp(now.tilt.x, .12, 1.52), r = radius * now.far.x * (1 + now.open.x * .6), y = plan.inside.height / 2 - 6, z = now.open.x * 150;
    camera.position.set(r * sin(tilt) * sin(turn), max(24, y + r * cos(tilt)), z + r * sin(tilt) * cos(turn)); camera.lookAt(0, y, z); camera.setViewOffset(size[0], size[1], -now.x.x * size[0], -now.y.x * size[1], size[0], size[1]);
    hall.rotation.y = turn * .55; // The hall turns slower than the camera, so there is always a gate behind the computer.
    if (composer && !pale) composer.render(); else renderer.render(scene, camera);
    onframe?.();
    if (gap && gap < 400) { gaps.push(gap > 42 ? 1 : 0); if (gaps.length > 50) gaps.shift(); if (gaps.length === 50 && gaps.reduce((a, b) => a + b) > 30) { gaps.length = 0; onslow?.(); } }
    if ((busy || alive) && shown && !document.hidden && !ended) frame = requestAnimationFrame(tick); else last = 0;
  }
  const draw = () => { if (!frame && shown && !ended && !document.hidden) frame = requestAnimationFrame(tick); };
  const awake = () => { last = 0; draw(); }; document.addEventListener("visibilitychange", awake);
  const watch = new ResizeObserver(fit); watch.observe(canvas); rig();
  const point = new T.Vector3();
  return {
    draw,
    // The parts to show. The ones in "fresh" come in from the open side.
    load(parts, fresh = []) { build(parts); pops.clear(); if (!still) for (const slot of fresh) if (OUT[slot]) { const s = spring(1.5); s.to = 0; pops.set(slot, s); } clean = false; draw(); },
    warm: () => renderer.compileAsync(scene, camera),
    go(view, jump = false) { goal = { ...goal, ...view }; for (const [name, to] of Object.entries(goal)) { now[name].to = to; if (jump) { now[name].x = to; now[name].v = 0; } } draw(); },
    pale(next) { if (next === pale) return; pale = next; paint(); draw(); },
    level(next) { if (next === level) return; level = next; gaps.length = 0; rig(); },
    shown(on) { if (shown === on) return; shown = on; last = 0; if (on) draw(); },
    // Where a label belongs: above the part, in pixels of the picture.
    at(slot) { const p = pivots[slot]; if (!p) return null; point.copy(p.position); point.y += slot === "case" ? -p.size.y * .36 : p.size.y / 2; if (slot === "case") { point.x += p.size.x * .3; point.z += p.size.z / 2; } point.project(camera); return [(point.x + 1) / 2 * size[0], (1 - point.y) / 2 * size[1]]; },
    end() { ended = true; cancelAnimationFrame(frame); watch.disconnect(); document.removeEventListener("visibilitychange", awake); kit?.dispose(); composer?.dispose(); floor?.dispose(); renderer.dispose(); renderer.forceContextLoss(); },
  };
}
