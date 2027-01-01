// The hall on the home page: one 3D scene with a product of each kind, over a polished floor.
// The links of the page lie over the products (js/hall/index.js), so the scene never decides what was pressed. It only shows it.
// The models are EZPC's own illustrations and are built from the same kit as the 3D builder.
import * as T from "./three.js";
import { layout } from "../scene/layout.js";
import { GLOWS, library } from "./models.js";
import { devices } from "./devices.js";
import { SAMPLE } from "./sample.js";

const PI = Math.PI, TAU = PI * 2, { sin, cos, min, max, abs, exp, hypot } = Math;
export const clamp = (v, a = 0, b = 1) => min(b, max(a, v));
export const BLUE = 0x426dff, ICE = 0x43dfd0;

// Where each product stands (x, z), its turn, its size, and the width, depth and height of its stand.
const SHOW = {
  desktop: { at: [-800, -120], turn: -.16, stand: [600, 360, 40] },
  monitor: { at: [0, -190], turn: 0, make: (k) => k.monitor({ inch: 27, wide: 16 / 9, hue: 0 }), size: 1.06 },
  laptop: { at: [800, -110], turn: -.34, stand: [500, 360, 150], size: 1.12, make: (k) => k.laptop({ inch: 15.6, hue: 2, color: "graphite" }) },
  keyboards: { at: [-10, 330], turn: .04, size: 1.02, make: (k) => { const g = new T.Group(), b = k.keyboard(), m = k.mouse(); m.position.set(235, 0, 12); m.rotation.y = PI - .35; g.add(b, m); return g; } },
  headphones: { at: [-1235, 130], turn: .5, size: 1.36, stand: [260, 220, 130], make: (k) => k.headphones() },
  phone: { at: [-420, 250], turn: .22, size: 1.22, stand: [230, 150, 40], make: (k) => { const g = new T.Group(), a = k.phone({ hue: 3, color: "graphite" }), b = k.phone({ back: true, color: "silver" }); a.position.set(-22, 0, 22); b.position.set(46, 0, -26); b.rotation.y = -.2; a.rotation.x = b.rotation.x = -.1; g.add(b, a); return g; } },
  tablet: { at: [425, 250], turn: -.24, size: .9, stand: [290, 150, 26], make: (k) => { const g = k.tablet({ hue: 1 }); g.rotation.x = -.24; return g; } },
  gpu: { at: [1235, 120], turn: -.36, size: 1, stand: [370, 210, 110] },
};

// The tall room of a phone: one product at a time stands in the middle, and the row behind it follows the finger.
// SPAN is how much of the room, in mm, the height of the picture shows where the products stand.
const SPAN = 1380, FAR = 4200;

export const loop = (w, d, r, n = 128) => { const p = [], a = w / 2 - r, b = d / 2 - r, side = [[a, b, 0], [-a, b, 1], [-a, -b, 2], [a, -b, 3]], q = n / 4; for (const [x, z, k] of side) for (let i = 0; i < q; i++) { const t = (k + i / (q - 1)) * PI / 2; p.push([x + r * cos(t), z + r * sin(t)]); } return p; };
// A closed tube along a rounded rectangle that stands upright.
export function band(w, d, r, thick, sides = 6) {
  const way = loop(w, d, r), n = way.length, pos = new Float32Array((n + 1) * (sides + 1) * 3), nor = new Float32Array(pos.length), idx = [];
  for (let i = 0; i <= n; i++) {
    const [x, y] = way[i % n], [x0, y0] = way[(i - 1 + n) % n], [x1, y1] = way[(i + 1) % n], l = hypot(x1 - x0, y1 - y0) || 1, nx = (y1 - y0) / l, ny = -(x1 - x0) / l;
    for (let j = 0; j <= sides; j++) {
      const a = j / sides * TAU, c = cos(a), s = sin(a), k = (i * (sides + 1) + j) * 3;
      pos.set([x + nx * c * thick, y + ny * c * thick, s * thick], k); nor.set([nx * c, ny * c, s], k);
      if (i < n && j < sides) { const o = i * (sides + 1) + j; idx.push(o, o + 1, o + sides + 1, o + 1, o + sides + 2, o + sides + 1); }
    }
  }
  const g = new T.BufferGeometry(); g.setAttribute("position", new T.BufferAttribute(pos, 3)); g.setAttribute("normal", new T.BufferAttribute(nor, 3)); g.setIndex(idx); return g;
}

export const FLOOR = {
  name: "floor", uniforms: { color: { value: null }, tDiffuse: { value: null }, textureMatrix: { value: null }, base: { value: new T.Color() }, fog: { value: new T.Color() }, glow: { value: new T.Color() }, power: { value: .6 }, pool: { value: 0 }, spot: { value: new T.Vector2() }, shade: { value: 0 }, dim: { value: 1 } },
  vertexShader: `uniform mat4 textureMatrix; varying vec4 vUv; varying vec3 vP; void main(){ vUv = textureMatrix * vec4(position,1.); vec4 w = modelMatrix * vec4(position,1.); vP = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
  // A polished stone floor: the reflection is sharp near the object and softens with distance. A pool of light lies under the chosen product.
  fragmentShader: `uniform sampler2D tDiffuse; uniform vec3 base, fog, glow; uniform vec2 spot; uniform float power, pool, shade, dim; varying vec4 vUv; varying vec3 vP;
    float h(vec2 p){ return fract(52.9829189 * fract(dot(p, vec2(.06711056, .00583715)))); }
    void main(){ vec2 uv = vUv.xy / vUv.w; float far = length(vP.xz); float soft = .0012 + .0046 * smoothstep(0., 900., far); vec3 c = vec3(0.); float sum = 0.; float a0 = h(gl_FragCoord.xy) * 6.283;
      for (int i = 0; i < 22; i++) { float r = sqrt((float(i) + .5) / 22.); float a = a0 + float(i) * 2.39996; vec2 o = vec2(cos(a), sin(a) * 2.1) * r * soft * 2.4; float w = 1. - r * .5; c += min(texture2D(tDiffuse, uv + o).rgb, vec3(1.4)) * w; sum += w; }
      c /= sum; float fade = exp(-far * .0004);
      float row = exp(-pow(vP.z / 420., 2.)) * exp(-pow(vP.x / 1700., 2.)); vec3 col = (base * (1. - shade * .2 * row) + c * power * (.35 + .65 * fade)) * dim + glow * pool * exp(-pow(distance(vP.xz, spot) / 300., 2.)); col = mix(fog * dim, col, clamp(exp(-pow(far / 5200., 2.)), 0., 1.));
      gl_FragColor = vec4(col, 1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`,
};
export const SKY = {
  side: T.BackSide, depthWrite: false, uniforms: { low: { value: new T.Color() }, high: { value: new T.Color() }, a: { value: new T.Color() }, power: { value: 1 } },
  vertexShader: `varying vec3 vD; void main(){ vD = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }`,
  fragmentShader: `uniform vec3 low, high, a; uniform float power; varying vec3 vD; float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898,78.233))) * 43758.5453); }
    void main(){ vec3 d = normalize(vD); float y = max(d.y, 0.); vec3 c = mix(low, high, smoothstep(0., .7, y)); float back = max(-d.z, 0.);
      c += a * power * exp(-pow(length(vec2(d.x * 1.3, (y - .1) * 2.3)), 2.) * 4.) * back; c += (h(gl_FragCoord.xy) - .5) / 200.;
      gl_FragColor = vec4(c, 1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`,
};
export const shaded = (def) => new T.ShaderMaterial({ ...def, uniforms: Object.fromEntries(Object.entries(def.uniforms).map(([k, u]) => [k, { value: u.value?.clone?.() ?? u.value }])) });

// The lamps that the surfaces mirror.
export function room(renderer, pale) {
  const s = new T.Scene(); s.add(new T.Mesh(new T.BoxGeometry(20, 20, 20), new T.MeshBasicMaterial({ color: pale ? 0x9aa3b2 : 0x0b0f17, side: T.DoubleSide })));
  for (const [x, y, z, w, h, d, c] of [[0, 9.5, 0, 9, .2, 2.4, [9, 9.6, 11]], [0, 9.5, 6, 9, .2, .8, [6, 6.4, 7]], [-9.6, 3, 2, .2, 9, 1.2, [4, 5.4, 9]], [-9.6, 3, -4, .2, 9, .5, [2, 4.4, 11]], [9.6, 3, 3, .2, 9, 1.4, [8, 9, 9.6]], [9.6, 3, -3, .2, 9, .4, [2, 9, 9]], [3.5, 4, 9.6, 1.1, 9, .2, [7, 7.4, 8]], [-4, 4, 9.6, .5, 9, .2, [5, 5.4, 6.5]], [0, 2, -9.6, 12, 3, .2, [.9, 1.5, 3.4]]]) {
    const m = new T.Mesh(new T.BoxGeometry(w, h, d), new T.MeshBasicMaterial({ color: new T.Color(...c) })); m.position.set(x, y, z); s.add(m);
  }
  const maker = new T.PMREMGenerator(renderer), map = maker.fromScene(s, .025).texture; maker.dispose(); return map;
}
function computer(kit) {
  const plan = layout(SAMPLE), { inside, at, floor, compact, slotY, behind, dual } = plan, all = new T.Group();
  const extra = { inside, floor, compact, behind, dual, glass: true, slotY: slotY - (at.motherboard?.y ?? 0), slots: at.memory?.slots ?? 4 };
  all.add(kit.case(null, SAMPLE.case, { ...extra, slotY, color: null }));
  for (const slot of ["psu", "storage", "motherboard", "gpu", "cpu", "memory", "cooler"]) if (at[slot]) { const g = kit[slot](at[slot], SAMPLE[slot], extra), p = slot === "cooler" ? at[slot].block ?? at[slot] : at[slot]; g.position.set(p.x, p.y, p.z); all.add(g); }
  all.add(kit.glass({ inside }), kit.cables(plan, SAMPLE));
  return all;
}
function card(kit) { const g = new T.Group(); const made = kit.gpu(layout({ gpu: SAMPLE.gpu }).at.gpu ?? layout(SAMPLE).at.gpu, SAMPLE.gpu, { glass: true }); g.add(made); g.rotation.x = -PI / 2 + .1; const out = new T.Group(); out.add(g); return out; }
// Lit plastic stays a colour and does not burn out, and glass stays clear.
export function tame(root) { root.traverse((m) => { const a = m.material; if (!a) return; if (a.emissiveIntensity > .5 && a.emissive?.getHex()) a.emissiveIntensity = .3; if (a.isMeshPhysicalMaterial && a.transparent) { a.envMapIntensity = .12; a.opacity = min(a.opacity, .07); if (!a.userData.dim) { a.userData.dim = 1; a.color.multiplyScalar(.2); } a.clearcoat = 0; a.specularIntensity = .25; } }); }

// A critically damped spring, solved exactly for the time that passed: it starts from the speed it has, never overshoots and
// gives the same path at 30 and at 120 frames a second. "pace" is how eager it is: it settles in about 5 / pace seconds.
export const spring = (x = 0) => ({ x, v: 0, to: x });
export function step(s, dt, pace) {
  const y = s.x - s.to, k = (s.v + pace * y) * dt, e = exp(-pace * dt);
  s.v = (s.v - pace * k) * e; s.x = s.to + (y + k) * e;
  if (abs(s.x - s.to) < .0004 && abs(s.v) < .004) { s.x = s.to; s.v = 0; return false; }
  return true;
}

// slim: the names of the products from left to right, for the tall room. Without it all of them stand in the wide hall.
// level 2: cinematic, 1: balanced. still: no movement at all, for the pictures of assets/hall.
export function createStage(canvas, { level = 1, pale = false, still = false, slim = null, onslow } = {}) {
  const renderer = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" });
  renderer.toneMapping = T.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.06; renderer.shadowMap.enabled = true; renderer.shadowMap.type = T.PCFShadowMap; renderer.shadowMap.autoUpdate = false;
  const scene = new T.Scene(), camera = new T.PerspectiveCamera(slim ? 2 * Math.atan(SPAN / 2 / FAR) * 180 / PI : 21.8, 16 / 9, 2200, 16000), items = {};
  const sky = new T.Mesh(new T.SphereGeometry(9000, 32, 24), shaded(SKY)); sky.position.y = -10; scene.add(sky);
  const key = new T.DirectionalLight(0xffffff, 2); key.castShadow = true; key.shadow.bias = -.0006; key.shadow.normalBias = 2.6; key.shadow.radius = 4; Object.assign(key.shadow.camera, slim ? { left: -800, right: 800, top: 900, bottom: -700, near: 100, far: 4600 } : { left: -1900, right: 1900, top: 1300, bottom: -1000, near: 100, far: 4600 }); key.position.set(600, 1900, 1500);
  const cold = new T.DirectionalLight(0x5f86ff, 1), sea = new T.DirectionalLight(ICE, 1.2), lamp = new T.SpotLight(0xffffff, 0, 0, .34, 1, 0), inner = new T.PointLight(0xdfe8ff, 0, 900, 1.25);
  cold.position.set(-1400, 500, -900); sea.position.set(1500, 260, -500); scene.add(key, cold, sea, lamp, lamp.target, inner);

  // Gates of light that stand one behind the other, each set into a dark wall. They fade with distance, so the products lead.
  const stone = new T.MeshStandardMaterial({ roughness: .42, metalness: .55 }), gates = [];
  for (let i = 0; i < 6; i++) {
    const w = slim ? 960 : 3900, h = slim ? 1120 : 1500, W = 9000, H = 4200, away = slim ? -620 - i * 760 : -1100 - i * 1050, shape = new T.Shape(), hole = new T.Path();
    shape.moveTo(-W / 2, -2600).lineTo(W / 2, -2600).lineTo(W / 2, H).lineTo(-W / 2, H).closePath();
    loop(w + 120, h * 2 + 120, slim ? 300 : 420).forEach(([x, y], k) => (k ? hole.lineTo(x, y) : hole.moveTo(x, y))); shape.holes.push(hole);
    const wall = new T.Mesh(new T.ExtrudeGeometry(shape, { depth: 150, bevelEnabled: false }), stone), line = new T.Mesh(band(w + 60, h * 2 + 60, slim ? 270 : 390, slim ? 4 : 5), new T.MeshBasicMaterial({ toneMapped: false }));
    wall.position.z = away - 75; line.position.z = away + 84; scene.add(wall, line); gates.push(line);
  }
  const dawn = new T.Mesh(new T.PlaneGeometry(5600, 3600), new T.ShaderMaterial({ depthWrite: false, uniforms: { k: { value: 1 } }, vertexShader: `varying vec2 v; void main(){ v = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }`, fragmentShader: `uniform float k; varying vec2 v; void main(){ float d = length((v - vec2(.5,.5)) * vec2(1.,1.3)); gl_FragColor = vec4(vec3(.05,.13,.46) * k * exp(-d * d * 12.) * .6 + vec3(.1,.24,.5) * k * exp(-d * d * 50.) * .16, 1.); }` })); if (slim) dawn.scale.set(.42, .8, 1); dawn.position.set(0, 560, slim ? -4700 : -6900); scene.add(dawn);

  let floor = null, composer = null, bloom = null, env = {}, size = [0, 0], frame = 0, last = 0, clean = false, rotors = [], plinths = [], spun = 0, seen = 0, shown = true, ended = false, place = 0, step1 = 700, touched = 0;
  const gaps = [];
  function rig() {
    const fine = (level > 1 ? 4096 : 2048) / (slim ? 2 : 1); key.shadow.mapSize.set(fine, fine); key.shadow.map?.dispose(); key.shadow.map = null;
    floor?.removeFromParent(); floor?.dispose(); const s = level > 1 ? 1 : .6, [wide, tall] = slim ? [canvas.clientWidth * 1.3, canvas.clientHeight * 1.3] : [1500, 844];
    floor = new T.Reflector(new T.PlaneGeometry(16000, 16000), { shader: FLOOR, textureWidth: Math.round(wide * s), textureHeight: Math.round(tall * s), clipBias: .002, multisample: level > 1 ? 4 : 0 }); floor.rotation.x = -PI / 2; scene.add(floor);
    composer?.dispose(); composer = null;
    if (level > 1) { composer = new T.EffectComposer(renderer, new T.WebGLRenderTarget(4, 4, { type: T.HalfFloatType, samples: 4 })); composer.addPass(new T.RenderPass(scene, camera)); bloom = new T.UnrealBloomPass(new T.Vector2(4, 4), .2, .6, .96); composer.addPass(bloom); composer.addPass(new T.OutputPass()); }
    paint(); size = [0, 0]; fit();
  }
  let base = {};
  function paint() {
    const P = pale, u = sky.material.uniforms, f = floor.material.uniforms;
    dawn.visible = !P; u.low.value.set(P ? 0xdfe5ee : 0x0a111e); u.high.value.set(P ? 0xf6f8fb : 0x04070c); u.a.value.set(P ? 0xffffff : 0x1d3fa8); u.power.value = P ? .2 : .6;
    stone.color.set(P ? 0xdbe1ea : 0x0d131e);
    gates.forEach((line, i) => line.material.color.set(i % 2 ? (P ? 0xffffff : ICE) : BLUE).multiplyScalar(P ? 1 : (i % 2 ? .4 : .72) * (1 - i * .1)).lerp(new T.Color(P ? 0xdfe5ee : 0x04070c), P ? (i % 2 ? 0 : .35 + i * .08) : 0));
    f.base.value.set(P ? 0xd5dbe5 : 0x04070b); f.fog.value.copy(u.low.value).lerp(u.a.value, P ? 0 : .12); f.power.value = P ? .2 : .6; f.glow.value.set(P ? 0xffffff : 0x3f78d8); f.shade.value = P ? 1 : 0;
    for (const m of new Set(plinths)) { m.userData.own ??= m.color.getHex(); m.color.set(P ? 0xf2f4f8 : m.userData.own); if (P) { m.userData.metal ??= m.metalness; m.metalness = .05; } else m.metalness = m.userData.metal ?? m.metalness; }
    scene.environment = (env[P] ??= room(renderer, P));
    base = P ? { env: 1.25, key: 2.4, cold: .6, sea: .3, lamp: 5, pool: .28, inner: 1400 } : { env: .95, key: 1.3, cold: 1.1, sea: 1.1, lamp: 11, pool: .5, inner: 3000 };
    clean = false;
  }
  function fit() {
    const w = canvas.clientWidth, h = canvas.clientHeight; if (!w || !h || (w === size[0] && h === size[1])) return; size = [w, h];
    const dots = min(devicePixelRatio, level > 1 ? 2 : 1.5); renderer.setPixelRatio(dots); renderer.setSize(w, h, false); composer?.setPixelRatio(dots); composer?.setSize(w, h); camera.aspect = w / h; clean = false; draw();
  }

  // One number for each thing that moves. The camera rests: it moves only towards a product that was chosen.
  const near = spring(0), dark = spring(0), beam = spring(0); let over = null, lit = null, picked = null, side = 0;
  const eye = slim ? new T.Vector3(0, 660, FAR) : new T.Vector3(0, 590, 4700), aim = slim ? new T.Vector3(0, 440, 0) : new T.Vector3(0, 505, 0), from = new T.Vector3(), goal = new T.Vector3(), look = new T.Vector3();

  async function build(pause) {
    const kit = library({ glow: GLOWS.blue }), devs = devices({ glow: BLUE });
    for (const [name, o] of Object.entries(SHOW).filter(([name]) => !slim || slim.includes(name))) {
      const g = new T.Group(), body = new T.Group(), made = name === "desktop" ? computer(kit) : name === "gpu" ? card(kit) : o.make(devs); tame(made);
      if (o.size) made.scale.multiplyScalar(o.size); body.add(made);
      const box = new T.Box3().setFromObject(body), c = box.getCenter(new T.Vector3()); made.position.x -= c.x; made.position.z -= c.z; made.position.y -= box.min.y;
      if (slim) { const d = box.getSize(new T.Vector3()), k = min(600 / hypot(d.x, d.z * .5), 500 / d.y, 2.6); body.scale.setScalar(k); box.min.multiplyScalar(k); box.max.multiplyScalar(k); }
      const up = slim ? 0 : o.stand?.[2] ?? 0; if (o.stand && !slim) { const s = devs.plinth(...o.stand); s.traverse((m) => { if (m.isMesh) plinths.push(m.material); }); g.add(s); } g.add(body); g.position.set(o.at[0], 0, o.at[1]); g.rotation.y = o.turn;
      items[name] = { g, body, up: up + 2, size: box.getSize(new T.Vector3()), lift: spring(0), yaw: spring(0) }; body.position.y = up + 2; scene.add(g);
      if (pause) await pause(); if (ended) return;
    }
    paint(); rotors = []; items.desktop.g.traverse((m) => { if (m.name === "rotor") rotors.push(m); });
    const d = items.desktop; inner.position.set(d.g.position.x, d.up + d.size.y * .62, d.g.position.z + 60); clean = false;
  }

  function tick(now) {
    frame = 0; const gap = last ? now - last : 0, dt = clamp(gap / 1000, .001, .034); last = now; let busy = false;
    if (step(near, dt, 9)) busy = true; if (step(dark, dt, 11)) busy = true;
    // The light goes out at one product before it comes on at the next, so it never sweeps over the neighbours.
    const wish = picked ?? over; if (lit !== wish && beam.x < .05) lit = wish; beam.to = lit && lit === wish ? (picked ? 1.5 : 1) : 0; if (step(beam, dt, lit === wish ? 9 : 16)) busy = true; if (lit !== wish && beam.x < .05) busy = true;
    for (const [name, it] of Object.entries(items)) {
      const on = name === wish, turn = SHOW[name].turn;
      it.lift.to = on ? 1 : 0; it.yaw.to = on ? clamp(-turn * .22, -.07, .07) + side * .035 : 0;
      // Up with intent, back down at ease.
      if (slim) { // The row goes exactly where the finger is, and a product turns to the visitor on its way in.
        const off = slim.indexOf(name) - place, seen = abs(off) < 1.7; it.g.visible = seen; if (it.off !== off) { it.off = off; clean = false; busy = true; it.g.position.x = off * step1; it.g.position.z = -min(abs(off), 2) * 130; it.g.rotation.y = turn + clamp(off, -1, 1) * .62; }
        if (!seen) continue;
      }
      const a = step(it.lift, dt, on ? 10 : 7), b = step(it.yaw, dt, on ? 7 : 6);
      if (a || b) { busy = true; clean = false; it.body.position.y = it.up + it.lift.x * 13; it.body.rotation.y = it.yaw.x; }
    }
    const turning = level > 1 && !still && rotors.length && (!slim || (items.desktop.g.visible && now - touched < 9000)); if (turning) { spun += dt * 6; for (const r of rotors) r.rotation.z = -spun; }
    const q = near.x, t = items[picked ?? lit]?.g.position; from.copy(eye); goal.copy(aim); if (t && q) { look.set(t.x, slim ? 260 : 300, t.z); goal.lerp(look, q * .5); from.lerp(look, q * (slim ? .26 : .2)); }
    camera.position.copy(from); camera.lookAt(goal); camera.updateProjectionMatrix();
    const dim = 1 - dark.x * .72; scene.environmentIntensity = base.env * dim; key.intensity = base.key * dim; cold.intensity = base.cold * dim; sea.intensity = base.sea * dim; if (slim) inner.position.x = items.desktop.g.position.x; inner.intensity = slim && !items.desktop.g.visible ? 0 : base.inner * dim * (slim ? .6 : 1); sky.material.uniforms.power.value = (pale ? .2 : .6) * dim; dawn.material.uniforms.k.value = dim;
    const f = floor.material.uniforms; f.dim.value = 1 - dark.x * (pale ? .5 : .6); f.pool.value = beam.x * base.pool; lamp.intensity = beam.x * base.lamp;
    if (lit) { const p = items[lit]; if (p) { f.spot.value.set(p.g.position.x, p.g.position.z); lamp.target.position.set(p.g.position.x, p.up + p.size.y * .4, p.g.position.z); lamp.position.set(p.g.position.x * .8, 1500, p.g.position.z + 1100); lamp.angle = clamp(Math.atan(max(p.size.x, p.size.y, 200) * .62 / 1860), .1, .3); } }
    if (!clean) { renderer.shadowMap.needsUpdate = true; clean = true; }
    if (composer && !pale) composer.render(); else renderer.render(scene, camera);
    seen += 1; if (gap && gap < 400 && !document.hidden) measure(gap);
    const alive = (slim ? turning : level > 1 && !still) || testing; if ((busy || alive) && shown && !document.hidden && !ended) frame = requestAnimationFrame(tick); else last = 0;
  }
  const draw = () => { if (!frame && shown && !ended && !document.hidden) frame = requestAnimationFrame(tick); };
  let testing = null;
  // Real frames on this screen decide, nothing else. A few slow ones in a row ask for a lighter picture, once.
  function measure(gap) {
    if (testing) { if (seen > testing.from) { testing.list.push(gap); if (testing.list.length >= 24) { const list = testing.list.sort((a, b) => a - b); const done = testing.done; testing = null; done(list[12]); } } return; }
    gaps.push(gap > 42 ? 1 : 0); if (gaps.length > 50) gaps.shift(); if (gaps.length === 50 && gaps.reduce((a, b) => a + b) > 30) { gaps.length = 0; onslow?.(); }
  }

  const awake = () => { last = 0; draw(); }; document.addEventListener("visibilitychange", awake);
  const watch = new ResizeObserver(fit); watch.observe(canvas); rig();
  return {
    build, draw,
    // The browser prepares the shaders on the side, so that the page keeps answering meanwhile.
    warm: () => renderer.compileAsync(scene, camera),
    // The middle gap between frames over about half a second, after the first ones, which compile the shaders.
    test: () => new Promise((done) => { testing = { from: seen + 8, list: [], done }; draw(); }),
    level(next) { if (next === level) return; level = next; gaps.length = 0; rig(); draw(); },
    pale(next) { if (next === pale) return; pale = next; paint(); draw(); },
    // across: where the pointer is over the product, from -1 to 1.
    over(name, across = 0) { over = name; side = name ? across : 0; draw(); },
    choose(name) { picked = name; near.to = name ? 1 : 0; dark.to = name ? 1 : 0; draw(); },
    // The tall room: which product is in the middle, as a number between two of them, and the way from one to the next as a share of the height.
    slide(at, share) { place = at; step1 = share * SPAN; touched = performance.now(); draw(); },
    shown(on) { shown = on; last = 0; if (on) draw(); },
    place(name) { const it = items[name], v = new T.Vector3(), box = new T.Box3().setFromObject(it.g), out = [1, 1, 0, 0]; for (const x of [box.min.x, box.max.x]) for (const y of [0, box.max.y]) for (const z of [box.min.z, box.max.z]) { v.set(x, y, z).project(camera); out[0] = min(out[0], (v.x + 1) / 2); out[1] = min(out[1], (1 - v.y) / 2); out[2] = max(out[2], (v.x + 1) / 2); out[3] = max(out[3], (1 - v.y) / 2); } return out; },
    end() { ended = true; cancelAnimationFrame(frame); watch.disconnect(); document.removeEventListener("visibilitychange", awake); composer?.dispose(); floor?.dispose(); renderer.dispose(); renderer.forceContextLoss(); },
  };
}
