// The hall: one 3D world behind the whole site. A computer stands in a long hall of light gates, over a polished floor.
// A ring of light travels around it. The ring assembles the parts, and it surrounds the part that a person chooses.
// The models are EZPC's own illustrations (js/scene), placed by the real sizes of the parts.
import * as T from "./vendor/three.js";
import { layout } from "./scene/layout.js";
import { GLOWS, library } from "./scene/models.js";
import { devices } from "./scene/devices.js";

export const ORDER = ["psu", "storage", "motherboard", "gpu", "cpu", "memory", "cooler"];
export const LIGHTS = { ice: 0x43dfd0, blue: 0x426dff, white: 0xe6eeff, red: 0xff3d4d, purple: 0x9a62ff, green: 0x2be08a };
const PI = Math.PI, TAU = PI * 2, { sin, cos, min, max, abs, exp, hypot } = Math;
const clamp = (v, a = 0, b = 1) => min(b, max(a, v)), ease = (k) => { const x = clamp(k); return x * x * x * (x * (x * 6 - 15) + 10); }, mix = (a, b, k) => a + (b - a) * k;
export const calm = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
export const supported = () => { try { return Boolean(document.createElement("canvas").getContext("webgl2")); } catch { return false; } };

// Where each part floats when the computer is open: its way out of the case, and a small turn.
const OUT = { psu: [-470, 40, 210, .25, -.5, .1], storage: [330, -60, 470, .5, .3, .2], motherboard: [-20, 40, 190, 0, 0, 0], gpu: [150, -90, 560, .3, -.34, .06], cpu: [-60, 120, 560, -.25, .35, 0], memory: [300, 170, 380, -.1, .5, .12], cooler: [-190, 330, 300, .12, -.25, -.08], glass: [60, 0, 1000, 0, 0, 0] };
// When the ring passes each part on its way up, from 0 to 1.
const WHEN = { motherboard: .04, psu: .12, storage: .22, gpu: .3, cpu: .42, memory: .5, cooler: .58, glass: .74 };

// The exhibition: which category, where it stands (x, z), its turn, its size, and how high its stand is.
export const SHOW = {
  monitor: { at: [60, -190], turn: 0, make: (k) => k.monitor({ inch: 34, wide: 21 / 9, curved: true, hue: 0 }) },
  laptop: { at: [700, -20], turn: -.42, stand: [470, 330, 120], make: (k) => k.laptop({ inch: 15.6, hue: 2, color: "graphite" }) },
  keyboards: { at: [-10, 400], turn: .06, size: 1.06, make: (k) => { const g = new T.Group(), b = k.keyboard(), m = k.mouse(); m.position.set(235, 0, 12); m.rotation.y = Math.PI - .35; g.add(b, m); return g; } },
  headphones: { at: [-1110, 120], turn: .62, size: 1.5, stand: [270, 230, 150], make: (k) => k.headphones() },
  gpu: { at: [1190, 60], turn: -.5, size: 1.06, stand: [400, 210, 110], part: true },
  phone: { at: [-460, 420], turn: .34, size: 1.35, stand: [250, 150, 46], make: (k) => { const g = new T.Group(), a = k.phone({ hue: 3, color: "graphite" }), b = k.phone({ back: true, color: "silver" }); a.position.set(-22, 0, 22); b.position.set(46, 0, -26); b.rotation.y = -.2; a.rotation.x = b.rotation.x = -.1; g.add(b, a); return g; } },
  tablet: { at: [560, 430], turn: -.38, size: 1.05, stand: [310, 150, 26], make: (k) => { const g = k.tablet({ hue: 1 }); g.rotation.x = -.24; return g; } },
  networking: { at: [1640, -260], turn: -.55, size: 1.35, stand: [390, 300, 90], make: (k) => k.router() },
};
const loop = (w, d, r, n = 128) => { const p = [], a = w / 2 - r, b = d / 2 - r, side = [[a, b, 0], [-a, b, 1], [-a, -b, 2], [a, -b, 3]], q = n / 4; for (const [x, z, k] of side) for (let i = 0; i < q; i++) { const t = (k + i / (q - 1)) * Math.PI / 2; p.push([x + r * cos(t), z + r * sin(t)]); } return p; };
// A closed tube along a rounded rectangle. It lies flat, or stands when "up" is set.
function band(w, d, r, thick, { up = false, sides = 8 } = {}) {
  const path = loop(w, d, r), n = path.length, pos = new Float32Array((n + 1) * (sides + 1) * 3), nor = new Float32Array(pos.length), idx = [];
  for (let i = 0; i <= n; i++) { const [x, z] = path[i % n], [x0, z0] = path[(i - 1 + n) % n], [x1, z1] = path[(i + 1) % n], l = hypot(x1 - x0, z1 - z0) || 1, nx = (z1 - z0) / l, nz = -(x1 - x0) / l;
    for (let j = 0; j <= sides; j++) { const a = j / sides * TAU, c = cos(a), s = sin(a), k = (i * (sides + 1) + j) * 3, P = [x + nx * c * thick, s * thick, z + nz * c * thick], N = [nx * c, s, nz * c]; if (up) { [P[1], P[2]] = [P[2], P[1]]; [N[1], N[2]] = [N[2], N[1]]; } pos.set(P, k); nor.set(N, k);
      if (i < n && j < sides) { const o = i * (sides + 1) + j; idx.push(o, o + 1, o + sides + 1, o + 1, o + sides + 2, o + sides + 1); } } }
  const g = new T.BufferGeometry(); g.setAttribute("position", new T.BufferAttribute(pos, 3)); g.setAttribute("normal", new T.BufferAttribute(nor, 3)); g.setIndex(idx); return g;
}

const FLOOR = {
  name: "floor", uniforms: { color: { value: null }, tDiffuse: { value: null }, textureMatrix: { value: null }, base: { value: new T.Color() }, fog: { value: new T.Color() }, glow: { value: new T.Color() }, power: { value: .6 }, pool: { value: 0 }, shade: { value: 0 } },
  vertexShader: `uniform mat4 textureMatrix; varying vec4 vUv; varying vec3 vP; void main(){ vUv = textureMatrix * vec4(position,1.); vec4 w = modelMatrix * vec4(position,1.); vP = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
  // A polished stone floor: the reflection is sharp near the object and softens with distance.
  fragmentShader: `uniform sampler2D tDiffuse; uniform vec3 base, fog, glow; uniform float power, pool, shade; varying vec4 vUv; varying vec3 vP;
    float h(vec2 p){ return fract(52.9829189 * fract(dot(p, vec2(.06711056, .00583715)))); }
    void main(){ vec2 uv = vUv.xy / vUv.w; float far = length(vP.xz); float soft = .0009 + .0046 * smoothstep(0., 900., far); vec3 c = vec3(0.); float sum = 0.; float a0 = h(gl_FragCoord.xy) * 6.283;
      for (int i = 0; i < 22; i++) { float r = sqrt((float(i) + .5) / 22.); float a = a0 + float(i) * 2.39996; vec2 o = vec2(cos(a), sin(a) * 2.1) * r * soft * 2.4; float w = 1. - r * .5; c += min(texture2D(tDiffuse, uv + o).rgb, vec3(1.6)) * w; sum += w; }
      c /= sum; vec2 tile = abs(fract(vP.xz / 620. + .5) - .5); float line = smoothstep(.0025, .0008, min(tile.x, tile.y)); float fade = exp(-far * .00042);
      vec3 col = base * (1. - shade * .55 * exp(-pow(far / 420., 2.))) + c * power * (.35 + .65 * fade) * (1. - line * .55) + glow * pool * exp(-far * .0034); col = mix(fog, col, clamp(exp(-pow(far / 5200., 2.)), 0., 1.));
      gl_FragColor = vec4(col, 1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`,
};
const SKY = {
  side: T.BackSide, depthWrite: false, uniforms: { low: { value: new T.Color() }, high: { value: new T.Color() }, a: { value: new T.Color() }, b: { value: new T.Color() }, power: { value: 1 } },
  vertexShader: `varying vec3 vD; void main(){ vD = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }`,
  fragmentShader: `uniform vec3 low, high, a, b; uniform float power; varying vec3 vD; float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898,78.233))) * 43758.5453); }
    void main(){ vec3 d = normalize(vD); float y = max(d.y, 0.); vec3 c = mix(low, high, smoothstep(0., .7, y)); float back = max(-d.z, 0.);
      c += a * power * exp(-pow(length(vec2((d.x + .22) * 1.5, (y - .12) * 2.3)), 2.) * 4.) * back; c += b * power * .8 * exp(-pow(length(vec2((d.x - .5) * 1.8, (y - .05) * 3.)), 2.) * 4.) * back; c += (h(gl_FragCoord.xy) - .5) / 200.;
      gl_FragColor = vec4(c, 1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`,
};
const shaded = (def, more) => new T.ShaderMaterial({ ...def, uniforms: Object.fromEntries(Object.entries(def.uniforms).map(([k, u]) => [k, { value: u.value?.clone?.() ?? u.value }])), ...more });

export function room(renderer, pale = false) {
  const s = new T.Scene(); s.add(new T.Mesh(new T.BoxGeometry(20, 20, 20), new T.MeshBasicMaterial({ color: pale ? 0x9aa3b2 : 0x0b0f17, side: T.DoubleSide })));
  for (const [x, y, z, w, h, d, c] of [[0, 9.5, 0, 9, .2, 2.4, [9, 9.6, 11]], [0, 9.5, 6, 9, .2, .8, [6, 6.4, 7]], [-9.6, 3, 2, .2, 9, 1.2, [4, 5.4, 9]], [-9.6, 3, -4, .2, 9, .5, [2, 4.4, 11]], [9.6, 3, 3, .2, 9, 1.4, [8, 9, 9.6]], [9.6, 3, -3, .2, 9, .4, [2, 9, 9]], [3.5, 4, 9.6, 1.1, 9, .2, [7, 7.4, 8]], [-4, 4, 9.6, .5, 9, .2, [5, 5.4, 6.5]], [0, 2, -9.6, 12, 3, .2, [.9, 1.5, 3.4]]]) {
    const m = new T.Mesh(new T.BoxGeometry(w, h, d), new T.MeshBasicMaterial({ color: new T.Color(...c) })); m.position.set(x, y, z); s.add(m); }
  const maker = new T.PMREMGenerator(renderer), map = maker.fromScene(s, .025).texture; maker.dispose(); return map;
}
export function assemble(kit, parts, { color = null, glass = true } = {}) {
  const plan = layout(parts), { inside, at, floor, compact, slotY, behind, dual } = plan, groups = {};
  const extra = { inside, floor, compact, behind, dual, glass, slotY: slotY - (at.motherboard?.y ?? 0), slots: at.memory?.slots ?? parts.motherboard?.specs.dimmSlots?.value ?? 4 };
  groups.case = kit.case(null, parts.case, { ...extra, slotY, color });
  for (const s of ORDER) if (at[s] && parts[s]) { groups[s] = kit[s](at[s], parts[s], extra); const p = s === "cooler" ? at[s].block ?? at[s] : at[s]; groups[s].position.set(p.x, p.y, p.z); }
  return { plan, groups };
}

export function createStage(canvas, { tier = 2, pale = false, onframe, still = false } = {}) {
  const renderer = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" });
  renderer.toneMapping = T.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.06; renderer.shadowMap.enabled = true; renderer.shadowMap.type = T.PCFShadowMap; renderer.shadowMap.autoUpdate = false;
  const scene = new T.Scene(), camera = new T.PerspectiveCamera(30, 1, 30, 16000), world = new T.Group(), hall = new T.Group(); scene.add(world, hall);
  const sky = new T.Mesh(new T.SphereGeometry(9000, 32, 24), shaded(SKY)); sky.position.y = -10; scene.add(sky);
  const key = new T.DirectionalLight(0xffffff, 2); key.castShadow = true; key.shadow.mapSize.set(tier > 1 ? 4096 : 2048, tier > 1 ? 4096 : 2048); key.shadow.bias = -.0006; key.shadow.normalBias = 2.6; key.shadow.radius = 4; Object.assign(key.shadow.camera, { left: -1900, right: 1900, top: 1300, bottom: -1000, near: 100, far: 4600 }); key.position.set(600, 1900, 1500);
  const cold = new T.DirectionalLight(0x5f86ff, 2.6), sea = new T.DirectionalLight(0x43dfd0, 1.9), inner = new T.PointLight(0xffffff, 0, 1000, 1.25), lamps = [new T.PointLight(0xffffff, 0, 1700, 1.1), new T.PointLight(0xffffff, 0, 1700, 1.1)];
  cold.position.set(-1400, 500, -900); sea.position.set(1500, 260, -500); scene.add(key, cold, sea, inner, ...lamps);

  // The hall: gates of light that stand one behind the other, and a dark wall that each one is set into.
  const lit = new T.MeshBasicMaterial({ toneMapped: false, side: T.DoubleSide }), lit2 = new T.MeshBasicMaterial({ toneMapped: false, side: T.DoubleSide }), stone = new T.MeshStandardMaterial({ roughness: .42, metalness: .55 });
  const gates = [], expo = new T.Group(), items = {}; scene.add(expo);
  for (let i = 0; i < 7; i++) {
    const z = -1000 - i * 980, w = 3500, h = 1420, g = new T.Group(), shape = new T.Shape(), hole = new T.Path(), W = 7000, H = 4200;
    shape.moveTo(-W / 2, -2600).lineTo(W / 2, -2600).lineTo(W / 2, H).lineTo(-W / 2, H).closePath();
    loop(w + 120, h * 2 + 120, 420).forEach(([x, y], k) => (k ? hole.lineTo(x, y) : hole.moveTo(x, y))); shape.holes.push(hole);
    const wall = new T.Mesh(new T.ExtrudeGeometry(shape, { depth: 150, bevelEnabled: false }), stone); wall.position.z = -75; g.add(wall);
    const line = new T.Mesh(band(w + 60, h * 2 + 60, 390, i ? 5 : 6, { up: true, sides: 6 }), i % 2 ? lit2 : lit); line.position.z = 84; g.add(line);
    g.position.z = z; hall.add(g); gates.push(line);
  }
  const dawn = new T.Mesh(new T.PlaneGeometry(5200, 3600), new T.ShaderMaterial({ depthWrite: false, uniforms: { c: { value: new T.Color(0x426dff) }, k: { value: 1 } }, vertexShader: `varying vec2 v; void main(){ v = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }`, fragmentShader: `uniform vec3 c; uniform float k; varying vec2 v; void main(){ float d = length((v - vec2(.5,.52)) * vec2(1.,1.25)); gl_FragColor = vec4(c * k * exp(-d * d * 17.) * .34 + vec3(.3,.55,1.) * k * exp(-d * d * 70.) * .16, 1.); }` })); dawn.position.set(0, 700, -7600); hall.add(dawn);
  const dock = new T.Mesh(band(760, 560, 120, 2.2), lit2); dock.position.y = 1; scene.add(dock);

  const floorMat = { ...FLOOR, uniforms: FLOOR.uniforms };
  let floor = null;
  const makeFloor = () => { floor?.removeFromParent(); floor?.dispose?.(); const s = tier ? (tier > 1 ? 1 : .6) : .4; floor = new T.Reflector(new T.PlaneGeometry(16000, 16000), { shader: floorMat, textureWidth: Math.round(1400 * s), textureHeight: Math.round(900 * s), clipBias: .002, multisample: tier > 1 ? 4 : 0 }); floor.rotation.x = -Math.PI / 2; scene.add(floor); };

  const ringMat = new T.MeshBasicMaterial({ toneMapped: false }), haloMat = new T.MeshBasicMaterial({ transparent: true, opacity: .16, depthWrite: false, blending: T.AdditiveBlending }); let ring = new T.Mesh(band(800, 620, 120, 5), ringMat), halo = new T.Mesh(band(800, 620, 120, 20), haloMat); scene.add(ring, halo); let ringKey = "";
  let composer = null, bloom = null;
  const chain = () => { composer?.dispose?.(); composer = null; if (!tier) return; composer = new T.EffectComposer(renderer, new T.WebGLRenderTarget(4, 4, { type: T.HalfFloatType, samples: tier > 1 ? 4 : 2 })); composer.addPass(new T.RenderPass(scene, camera)); bloom = new T.UnrealBloomPass(new T.Vector2(4, 4), .5, .72, .82); composer.addPass(bloom); composer.addPass(new T.OutputPass()); };

  // Everything that moves is a number with a goal. "now" follows "to" smoothly, from wherever it is.
  const VIEW = { turn: .62, tilt: 1.36, far: 1, x: 0, y: 0, tx: 0, ty: 0, tz: 0, open: 0, ring: 1.15, ringW: 1, ringX: 0, ringZ: 0, ringD: 1, power: 1, wx: 0, wz: 0, wr: 0, expo: 0 };
  const now = { ...VIEW }, to = { ...VIEW }, rate = { turn: 4.2, tilt: 4.2, far: 3.6, open: 5, ring: 6 };
  let devs = null, over = null;
  const s = { set: "studio", glow: "blue", light: "ice", color: null, focus: null, alive: !still, shown: true, pale }, pop = {}, popTo = {};
  let kit = null, env = null, parts = {}, pivots = {}, plan = null, rotors = [], frame = 0, last = 0, clock = 0, size = [1, 1], radius = 2000, drift = 0, spun = 0, slow = 0, seen = 0, painted = false;
  const centre = new T.Vector3(), tmp = new T.Vector3();

  function paint() {
    dawn.visible = !s.pale; const P = s.pale, glow = new T.Color(LIGHTS[s.light]), u = sky.material.uniforms, f = floor.material.uniforms;
    u.low.value.set(P ? 0xdfe5ee : 0x0a111e); u.high.value.set(P ? 0xf6f8fb : 0x04070c); u.a.value.set(P ? 0xffffff : 0x1d3fa8); u.b.value.copy(P ? new T.Color(0xffffff) : glow.clone().multiplyScalar(.3)); u.power.value = P ? .2 : .85;
    stone.color.set(P ? 0xd3dae5 : 0x0d131e); lit.color.copy(P ? new T.Color(0x426dff) : new T.Color(0x426dff).multiplyScalar(1.35)); lit2.color.copy(P ? new T.Color(0xffffff) : glow.clone().multiplyScalar(.95));
    f.base.value.set(P ? 0xc9d1dd : 0x04070b); f.fog.value.copy(u.low.value).lerp(u.a.value, P ? 0 : .22); f.power.value = P ? .2 : .62; f.glow.value.copy(glow); f.shade.value = P ? 1 : 0;
    scene.environment = (env?.pale === P ? env : (env = Object.assign(room(renderer, P), { pale: P }))); scene.environmentIntensity = P ? 1.25 : .95; key.intensity = P ? 2.4 : 1.15; cold.intensity = P ? .6 : 1; sea.intensity = P ? .3 : 1.5; sea.color.copy(glow).lerp(new T.Color(1, 1, 1), .25);
    ringMat.color.copy(glow).lerp(new T.Color(1, 1, 1), P ? 0 : .45).multiplyScalar(P ? .9 : 2.2); haloMat.color.copy(glow); haloMat.opacity = P ? 0 : .1; for (const l of lamps) l.color.copy(glow).lerp(new T.Color(1, 1, 1), .25); if (bloom) { bloom.strength = P ? .06 : .3; bloom.threshold = P ? 1 : .95; }
  }
  function make() {
    for (const p of Object.values(pivots)) p.removeFromParent(); kit?.dispose(); kit = library({ glow: GLOWS[s.glow] ?? GLOWS.blue });
    const made = assemble(kit, parts, { color: s.color }); plan = made.plan; pivots = {}; const { inside, behind } = plan, groups = made.groups;
    groups.glass = kit.glass({ inside }); const mid = new T.Vector3(inside.depth / 2, -15.2, (inside.width - behind) / 2);
    for (const [slot, g] of Object.entries(groups)) { const box = new T.Box3().setFromObject(g), c = box.getCenter(new T.Vector3()), p = new T.Group(); g.position.sub(c); p.add(g); p.home = c.clone().sub(mid); p.size = box.getSize(new T.Vector3()); p.userData.slot = slot; pivots[slot] = p; world.add(p); }
    const cables = kit.cables(plan, parts); cables.position.sub(mid); pivots.cables = Object.assign(new T.Group(), { home: new T.Vector3(), size: new T.Vector3() }); pivots.cables.add(cables); world.add(pivots.cables);
    rotors = []; world.traverse((m) => { if (m.name === "rotor") rotors.push(m); });
    let lights = 0; world.traverse((m) => { if (m.userData.light) lights += 1; }); inner.userData.power = lights ? 3400 : 1500; inner.color.set(lights && GLOWS[s.glow] !== "rainbow" ? GLOWS[s.glow] : 0xffffff).lerp(new T.Color(1, 1, 1), .3);
    tame(world);
    fit();
  }
  // Lit plastic stays a colour and does not burn out, and glass stays clear.
  function tame(root) { root.traverse((m) => { const a = m.material; if (!a) return; if (a.emissiveIntensity > .5 && a.emissive?.getHex()) a.emissiveIntensity = .3; if (a.isMeshPhysicalMaterial && a.transparent) { a.envMapIntensity = .12; a.opacity = min(a.opacity, .07); if (!a.userData.dim) { a.userData.dim = 1; a.color.multiplyScalar(.2); } a.clearcoat = 0; a.specularIntensity = .25; } }); }
  function stand(name, o) {
    const g = new T.Group(), body = new T.Group(); const made = o.part ? (() => { const { groups } = assemble(kit, { gpu: parts.gpu }), q = new T.Group(); q.add(groups.gpu); groups.gpu.position.set(0, 0, 0); q.rotation.x = -PI / 2 + .1; return q; })() : o.make(devs); tame(made);
    if (o.size) made.scale.multiplyScalar(o.size); body.add(made); const box = new T.Box3().setFromObject(body), c = box.getCenter(new T.Vector3()); made.position.x -= c.x; made.position.z -= c.z; made.position.y -= box.min.y; const size3 = box.getSize(new T.Vector3()), up = o.stand?.[2] ?? 0;
    if (o.stand) g.add(devs.plinth(...o.stand)); body.position.y = up + (o.stand ? 1 : 2); g.add(body); g.position.set(o.at[0], 0, o.at[1]); g.rotation.y = o.turn; items[name] = Object.assign(g, { body, up, size3, lift: 0, name }); expo.add(g);
  }
  async function exhibit(wait) { devs = devices({ glow: 0x426dff }); for (const [n, o] of Object.entries(SHOW)) { stand(n, o); painted = false; draw(); if (wait) await new Promise((go) => setTimeout(go, 12)); } }
  function fit() {
    const w = canvas.clientWidth, h = canvas.clientHeight; if (!w || !h) return; size = [w, h];
    renderer.setPixelRatio(min(devicePixelRatio, [1, 1.5, 2][tier])); renderer.setSize(w, h, false); composer?.setPixelRatio(renderer.getPixelRatio()); composer?.setSize(w, h); camera.aspect = w / h;
    const a = camera.fov * Math.PI / 360, { inside } = plan ?? { inside: { depth: 480, height: 480, width: 300 } }, half = hypot(inside.depth, inside.height, inside.width) / 2; radius = half / sin(min(a, Math.atan(Math.tan(a) * max(camera.aspect, .2)))) * .98; draw();
  }
  const local = (slot, open) => { const a = WHEN[slot]; return ease((open - (1 - a - .3)) / .3); }; // The lowest part leaves last.
  function place() {
    for (const [slot, p] of Object.entries(pivots)) {
      const o = OUT[slot]; if (!o) { p.position.copy(p.home); continue; }
      const k = local(slot, now.open), q = pop[slot] ?? 0, far = k + q * .62 * (1 - k), arc = sin(Math.PI * k) * 60, float = k * (s.alive ? sin(clock * .8 + p.home.x) * 7 : 0);
      p.position.set(p.home.x + o[0] * k + q * 20, p.home.y + o[1] * k + arc + float, p.home.z + o[2] * far); p.rotation.set(o[3] * k, o[4] * k, o[5] * k);
      if (slot === "glass") p.visible = k < .97;
    }
    if (pivots.cables) pivots.cables.visible = now.open < .05 && !Object.values(pop).some((v) => v > .05);
  }
  function rings() { const quick = calm() || still;
    const { inside } = plan, top = inside.height + 40, f = s.focus && pivots[s.focus], home = s.set === "home", it = home && items[over]; let w = inside.depth + 230, d = inside.width + plan.behind + 250, x = 0, z = 0, y = now.ring * top, r = 120;
    to.ringX = f ? f.position.x : 0; to.ringZ = f ? f.position.z : 0; to.ringW = f ? max(f.size.x, 60) + 70 : w; to.ringD = f ? max(f.size.z, 60) + 70 : d; if (f) y = f.position.y;
    if (home) { const o = it ?? { position: { x: now.wx, z: now.wz }, size3: { x: w, z: d } }, a = it && it.up ? 54 : 0, q = Math.abs(sin(it ? it.rotation.y : now.wr)), W = it ? max(it.up ? SHOW[over].stand[0] : it.size3.x, 120) + 96 : w, D = it ? max(it.up ? SHOW[over].stand[1] : it.size3.z, 120) + 96 : d; void a; to.ringX = o.position.x; to.ringZ = o.position.z; to.ringW = W + (D - W) * q * .4; to.ringD = D + (W - D) * q * .4; y = over ? 7 : 7; to.power = over ? 1 : 0; }
    s.ringY = s.ringY === undefined ? y : mix(s.ringY, y, quick ? 1 : f || s.was || home ? .16 : 1); s.was = Boolean(f) || abs(s.ringY - y) > 2; if (!f && !s.was) s.ringY = y;
    w = now.ringW; d = now.ringD; x = now.ringX; z = now.ringZ; r = min(w, d) * .2; const id = `${w.toFixed(0)}|${d.toFixed(0)}`;
    if (id !== ringKey) { ringKey = id; ring.geometry.dispose(); halo.geometry.dispose(); ring.geometry = band(w, d, r, clamp(w / 190, 1.6, 4.2)); halo.geometry = band(w, d, r, clamp(w / 60, 6, 13)); }
    for (const m of [ring, halo]) m.position.set(x, s.ringY, z); const on = now.power; ring.visible = halo.visible = on > .02; ringMat.opacity = on;
    lamps[0].position.set(x - w * .42, s.ringY + (home ? 260 : 20), z + d * .5 + (home ? 200 : 0)); lamps[1].position.set(x + w * .5, s.ringY + (home ? 90 : 20), z + d * .32 + (home ? 160 : 0)); for (const l of lamps) l.intensity = on * (s.pale ? 200 : f ? 300 : home ? 520 : 380);
    floor.material.uniforms.pool.value = s.pale ? 0 : on * clamp(1 - s.ringY / 700) * .09;
    inner.position.set(inside.depth * .12, inside.height * .68, inside.width * .32); inner.intensity = (inner.userData.power ?? 0) * (1 - ease(now.open * 1.4)) * (s.pale ? .5 : 1);
  }
  const draw = () => { if (!frame && s.shown && plan) frame = requestAnimationFrame(tick); };
  function tick(t) {
    frame = 0; const raw = last ? (t - last) / 1000 : .016, dt = min(raw, .05); last = t; clock += dt; let busy = false, moved = false;
    const quick = calm() || still;
    for (const k of Object.keys(now)) { const gap = to[k] - now[k]; if (!gap) continue; const small = /^(tx|ty|tz|ring[WXDZ])$/.test(k) ? .3 : .0006; if (quick || abs(gap) < small) now[k] = to[k]; else { now[k] += gap * (1 - exp(-dt * (rate[k] ?? 4.5))); busy = true; } if (k === "open") moved = true; }
    for (const k of Object.keys(popTo)) { const gap = popTo[k] - (pop[k] ?? 0); if (!gap) continue; moved = true; if (quick || abs(gap) < .003) pop[k] = popTo[k]; else { pop[k] = (pop[k] ?? 0) + gap * (1 - exp(-dt * 7)); busy = true; } }
    if (s.was) busy = true;
    if (s.alive && !quick) { drift = sin(clock * .22) * .085; spun += dt * 7; for (const r of rotors) r.rotation.z = -spun; }
    world.position.set(now.wx, 0, now.wz); world.rotation.y = now.wr; dock.position.x = now.wx; dock.position.z = now.wz; dock.visible = s.set !== "home" && !s.bare;
    expo.visible = now.expo > .01; if (expo.visible) { let i = 0; for (const g of Object.values(items)) { const k = ease(now.expo * 1.5 - (i++) * .06), aim = g.name === over ? 1 : 0; if (g.lift !== aim) { g.lift = quick || abs(aim - g.lift) < .004 ? aim : g.lift + (aim - g.lift) * (1 - exp(-dt * 7)); busy = busy || g.lift !== aim; moved = true; } g.position.y = (k - 1) * (g.size3.y + g.up + 60); g.body.position.y = g.up + 2 + g.lift * 26; g.body.rotation.y = g.lift * -SHOW[g.name].turn * .8; g.visible = k > .005; } if (now.expo !== to.expo) moved = true; }
    if (now.wx !== to.wx || now.wz !== to.wz) moved = true;
    place(); rings(); if (moved || !painted) renderer.shadowMap.needsUpdate = true;
    const turn = now.turn + drift, tilt = clamp(now.tilt, .12, 1.52), h = plan.inside.height / 2 - 6, r = radius * now.far * (1 + now.open * .42);
    centre.set(now.wx * (s.set === "home" ? 0 : 1) + now.tx, h + now.ty, now.tz + now.open * 120); camera.position.set(centre.x + r * sin(tilt) * sin(turn), max(24, centre.y + r * cos(tilt)), centre.z + r * sin(tilt) * cos(turn)); camera.lookAt(centre);
    if (now.x || now.y) camera.setViewOffset(size[0], size[1], -now.x * size[0], -now.y * size[1], size[0], size[1]); else { camera.clearViewOffset(); } camera.updateProjectionMatrix();
    hall.rotation.y = now.turn * .55; // The hall turns a little slower than the camera, so there is always a gate behind the computer.
    if (composer) composer.render(); else renderer.render(scene, camera);
    painted = true; seen += 1; onframe?.(api, dt);
    // A slow machine gets a lighter picture. It never has to ask for it.
    if (seen > 20 && raw < .5) { slow = raw > .042 ? slow + 1 : max(0, slow - .5); if (slow > 26 && tier > 0) { api.tier(tier - 1); slow = 0; seen = 0; } else if (slow > 40 && s.alive) { s.alive = false; } }
    if (busy || (s.alive && !quick && !document.hidden)) draw(); else last = 0;
  }
  const api = {
    get state() { return s; }, get now() { return now; }, get parts() { return parts; }, get level() { return tier; }, get info() { return renderer.info.render; },
    load(next, slot) { parts = next; make(); if (slot) { pop[slot] = 1.5; popTo[slot] = s.focus === slot ? 1 : 0; } draw(); },
    // Where the camera should be. "jump" goes there at once.
    go(view, jump = false) { Object.assign(to, view); if (jump) Object.assign(now, view); draw(); },
    look(next) { const again = ("glow" in next && next.glow !== s.glow) || ("color" in next && next.color !== s.color); Object.assign(s, next); if (again && plan) make(); paint(); painted = false; draw(); },
    focus(slot) { s.focus = pivots[slot] && slot !== "case" ? slot : null; for (const k of ORDER) popTo[k] = k === s.focus ? 1 : 0; popTo.glass = s.focus ? .9 : 0; draw(); },
    shown(on) { if (s.shown === on) return; s.shown = on; last = 0; draw(); }, tier(n) { tier = clamp(n, 0, 2); chain(); makeFloor(); paint(); fit(); }, draw, fit,
    at(slot, up = 0) { const p = pivots[slot]; if (!p) return null; tmp.copy(p.position); tmp.y += up * p.size.y / 2; tmp.project(camera); return [(tmp.x + 1) / 2 * size[0], (1 - tmp.y) / 2 * size[1]]; },
    empty(on) { world.visible = dock.visible = !on; s.bare = on; painted = false; draw(); },
    exhibit, get items() { return items; }, set(name) { if (s.set === name) return; s.set = name; over = null; Object.assign(to, name === "home" ? { wx: -640, wz: -150, wr: -.12, expo: 1 } : { wx: 0, wz: 0, wr: 0, expo: 0, power: 1 }); draw(); },
    over(name) { if (over === name) return; over = name; painted = false; draw(); },
    spot(name, up = 1) { const g = name === "desktop" ? null : items[name]; if (g) tmp.set(g.position.x, g.position.y + g.up + g.size3.y * up, g.position.z); else tmp.set(now.wx, (plan?.inside.height ?? 400) * up, now.wz); tmp.project(camera); return [(tmp.x + 1) / 2 * size[0], (1 - tmp.y) / 2 * size[1]]; },
    touch(x, y) { const b = canvas.getBoundingClientRect(), ray = new T.Raycaster(); ray.setFromCamera(new T.Vector2((x - b.left) / b.width * 2 - 1, 1 - (y - b.top) / b.height * 2), camera); let best = null, near = Infinity; for (const [k, g] of [...Object.entries(items), ["desktop", world]]) { const q = ray.ray.intersectBox(new T.Box3().setFromObject(k === "desktop" ? pivots.case : g), new T.Vector3()); if (!q) continue; const d = q.distanceTo(ray.ray.origin); if (d < near) { near = d; best = k; } } return best; },
    // The part under a point of the screen. Boxes are enough, and they are quick.
    hit(x, y) { const b = canvas.getBoundingClientRect(), ray = new T.Raycaster(); ray.setFromCamera(new T.Vector2((x - b.left) / b.width * 2 - 1, 1 - (y - b.top) / b.height * 2), camera); let best = null, near = Infinity; for (const k of ORDER) { const p = pivots[k]; if (!p) continue; const q = ray.ray.intersectBox(new T.Box3().setFromObject(p), new T.Vector3()); if (!q) continue; const d = q.distanceTo(ray.ray.origin) + (k === "motherboard" ? 400 : 0); if (d < near) { near = d; best = k; } } return best; },
  };
  chain(); makeFloor(); paint(); new ResizeObserver(fit).observe(canvas); document.addEventListener("visibilitychange", () => { last = 0; draw(); });
  return api;
}
