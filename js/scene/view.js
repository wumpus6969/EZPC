// The 3D view of a build. Loaded only when someone opens it. It draws a frame only when something changed, so an
// idle page uses no power. Everything it shows is also in the list of parts, so nothing depends on seeing it.
import * as T from "../vendor/three.js";
import { h } from "../dom.js";
import { formatSpec } from "../format.js";
import { mode, still } from "../graphics.js";
import { formatMoney, t } from "../i18n.js";
import { loadModels } from "../store.js";
import { announce, button, select, specLine } from "../ui.js";
import { layout } from "./layout.js";
import { GLOWS, library } from "./models.js";
import { official } from "./official.js";
import { QUALITY, guess, halton, mirror, pipeline } from "./picture.js";
import { level, withShape } from "./shape.js";

const VIEWS = { angle: [0.66, 1.26], side: [0, 1.5], front: [1.5, 1.42], top: [0.02, 0.32] };
const ORDER = ["case", "cooler", "cpu", "memory", "motherboard", "gpu", "storage", "psu"];
// Taken apart: how far each part moves out of the open side.
const APART = { motherboard: 40, cpu: 130, memory: 190, storage: 170, cooler: 330, gpu: 300, psu: 260 };
// The photo studio, in its dark and its light version. The colours are those of light, before the picture is developed.
const STUDIOS = {
  dark: { low: "#76839f", mid: "#3a455e", high: "#151b28", walls: 0x252b38, lamps: 1.1, room: 1.1, sun: 3, sky: 1.5, rim: 2.2, shadow: 0.4, mirror: 0.5 },
  light: { low: "#ffffff", mid: "#e9edf3", high: "#cbd3df", walls: 0x9aa3b2, lamps: 1.05, room: 0.92, sun: 2.3, sky: 1.25, rim: 0.7, shadow: 0.5, mirror: 0.26 },
};
const MARK = { dark: 0x7db2ff, light: 0x1f5fe0 };
const SAVED = "ezpc-scene";

export function supported() {
  try { return Boolean(document.createElement("canvas").getContext("webgl2")); } catch { return false; }
}

// props: { price(slot), reason(slot): why the part does not fit, or null, change(slot) }
export function mountScene(host, props) {
  let saved = {};
  try { saved = JSON.parse(localStorage.getItem(SAVED)) ?? {}; } catch { /* Nothing was kept, or it may not be read. */ }
  const settings = { glow: "blue", color: "product", glass: true, spread: false, fans: false, spin: false, quality: ["auto", ...Object.keys(QUALITY)].includes(saved.quality) ? saved.quality : { cinematic: "high", balanced: "balanced", performance: "saver" }[mode()] ?? "auto", studio: Object.hasOwn(STUDIOS, saved.studio ?? "") ? saved.studio : "dark" };
  const keepChoice = () => { try { localStorage.setItem(SAVED, JSON.stringify({ quality: settings.quality, studio: settings.studio })); } catch { /* The choice lasts for this page only. */ } };
  const canvas = h("canvas", { class: "scene-canvas", role: "img" });
  const renderer = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" });
  renderer.toneMapping = T.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  // The parts stand still, so their shadows are worked out once for each build and not for each frame.
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFShadowMap;
  renderer.shadowMap.autoUpdate = false;
  const scene = new T.Scene();
  const camera = new T.PerspectiveCamera(27, 1, 60, 12000);
  // Where the camera is, and where it is going.
  const now = { turn: VIEWS.angle[0] - (still() ? 0 : 0.55), tilt: VIEWS.angle[1], zoom: still() ? 1 : 0.82, apart: 0, target: new T.Vector3() };
  const goal = { turn: VIEWS.angle[0], tilt: VIEWS.angle[1], zoom: 1, apart: 0, target: new T.Vector3() };
  const pan = new T.Vector3();
  const size = { width: 0, height: 0 };
  let radius = 1600;
  let kit = null;
  let kind = null; // Plain, rainbow or unlit lights: only a change between these needs new drawings.
  let root = null;
  let plan = null;
  let parts = {};
  let chosen = null;
  let frame = 0;
  let last = 0;
  let gone = false;
  let onScreen = true;
  let outline = null;
  let post = null;
  let lens = null; // The long exposure (picture.js), or null for the plain picture.
  let floor = null;
  let auto = guess(renderer);
  const quality = () => (settings.quality === "auto" ? auto : settings.quality);
  if (quality() === "saver") Object.assign(now, { turn: goal.turn, zoom: goal.zoom }); // No opening move on a slow computer.
  let scale = 1;
  let registry = {};
  let groups = new Map(); // slot → { key, group, home }
  let extras = []; // Cables and panes: only in a build that is not taken apart.
  let rotors = [];
  let version = 0;
  const arrivals = new Map(); // Parts on their way into the case.
  const grade = () => QUALITY[quality()];

  // Large soft lamps around the case, so that metal and glass have something to mirror.
  const rooms = new Map();
  function room(name) {
    if (!rooms.has(name)) {
      const { walls, lamps } = STUDIOS[name];
      const studio = new T.Scene();
      const add = (geometry, color, power = 1) => { const made = new T.Mesh(geometry, new T.MeshBasicMaterial({ color: new T.Color(color).multiplyScalar(power), side: T.DoubleSide })); studio.add(made); return made; };
      add(new T.BoxGeometry(20, 20, 20), walls);
      add(new T.BoxGeometry(20, 0.2, 20), name === "dark" ? 0x0c0f15 : 0xc4cad4).position.y = -9.5;
      for (const [x, y, z, width, height, deep, power] of [[0, 9, 1, 11, 0.2, 7, 7.5], [-9, 2, 4, 0.2, 10, 6, 3.4], [9, 3, 3, 0.2, 9, 5, 5], [-4, 3, 9.5, 2.4, 10, 0.2, 3.6], [5.4, 4, 9.5, 1.1, 9, 0.2, 5.4], [0, 4, -9.5, 12, 2, 0.2, 2.2]]) add(new T.BoxGeometry(width, height, deep), 0xffffff, power * lamps).position.set(x, y, z);
      const maker = new T.PMREMGenerator(renderer);
      rooms.set(name, maker.fromScene(studio, 0.03));
      maker.dispose();
      studio.traverse((item) => { item.geometry?.dispose(); item.material?.dispose(); });
    }
    return rooms.get(name).texture;
  }
  const backdrops = new Map();
  function backdrop(name) {
    if (!backdrops.has(name)) {
      const sheet = Object.assign(document.createElement("canvas"), { width: 256, height: 256 });
      const pen = sheet.getContext("2d");
      const fade = pen.createRadialGradient(128, 150, 6, 128, 138, 186);
      for (const [at, color] of [[0, STUDIOS[name].low], [0.5, STUDIOS[name].mid], [1, STUDIOS[name].high]]) fade.addColorStop(at, color);
      pen.fillStyle = fade;
      pen.fillRect(0, 0, 256, 256);
      const texture = new T.CanvasTexture(sheet);
      texture.colorSpace = T.SRGBColorSpace;
      backdrops.set(name, texture);
    }
    return backdrops.get(name);
  }

  const sun = new T.DirectionalLight(0xfff4e6, 2);
  const sky = new T.DirectionalLight(0xe6eeff, 1); // Stands for the light from every side. The long exposure moves it all around.
  for (const lamp of [sun, sky]) { lamp.castShadow = true; lamp.shadow.bias = -0.0006; lamp.shadow.normalBias = 0.9; lamp.shadow.radius = 3; scene.add(lamp, lamp.target); }
  const rim = new T.DirectionalLight(0xbcd2ff, 1);
  rim.position.set(-900, 500, -500);
  const inner = new T.PointLight(0xffffff, 1, 900, 1.3); // Light that comes from inside the case.
  const glows = [new T.PointLight(0xffffff, 0, 420, 1.6), new T.PointLight(0xffffff, 0, 420, 1.6)]; // What the lit parts throw on their neighbours.
  scene.add(rim, inner, ...glows);
  // The table it stands on: the shadow of the lamps, and a soft dark pool right under the case.
  const table = new T.Mesh(new T.PlaneGeometry(6000, 6000), new T.ShadowMaterial({ opacity: 0.3 }));
  table.rotation.x = -Math.PI / 2;
  table.position.y = -15.2;
  table.receiveShadow = true;
  const shade = Object.assign(document.createElement("canvas"), { width: 128, height: 128 });
  const ink = shade.getContext("2d");
  const fade = ink.createRadialGradient(64, 64, 8, 64, 64, 64);
  for (const [at, strength] of [[0, 0.78], [0.45, 0.5], [0.75, 0.14], [1, 0]]) fade.addColorStop(at, `rgba(0,0,0,${strength})`);
  ink.fillStyle = fade;
  ink.fillRect(0, 0, 128, 128);
  const pool = new T.Mesh(new T.PlaneGeometry(1, 1), new T.MeshBasicMaterial({ map: new T.CanvasTexture(shade), transparent: true, depthWrite: false }));
  pool.rotation.x = -Math.PI / 2;
  pool.position.y = -15.4;
  scene.add(pool, table);

  // ---- Drawing ----
  const draw = () => { if (!frame && !gone && onScreen && !document.hidden) frame = requestAnimationFrame(tick); };
  // Something looks different now, so the long exposure starts again.
  const changed = (shadows = false) => { lens?.restart(); dirty = true; if (shadows) renderer.shadowMap.needsUpdate = true; draw(); };
  let dirty = true;
  const middle = new T.Vector3();
  let reach = 900;
  const put = (lamp, x, y, z) => { lamp.position.set(middle.x + x, middle.y + y, middle.z + z); lamp.target.position.copy(middle); };
  // The lamps where they belong, or for picture number "index" of the long exposure at one point of their surface.
  function lamps(index = null) {
    if (index === null) { put(sun, 420, 900, 980); put(sky, 60, 1400, 260); return; }
    const a = halton(index + 1, 5) * Math.PI * 2;
    const r = Math.sqrt(halton(index + 1, 7)) * 250;
    put(sun, 420 + r * Math.cos(a), 900 + r * Math.sin(a) * 0.6, 980 - r * Math.sin(a) * 0.6);
    const turn = halton(index + 1, 2) * Math.PI * 2;
    const low = Math.sqrt(halton(index + 1, 3)) * 0.97;
    put(sky, 1400 * low * Math.cos(turn), 1400 * Math.sqrt(1 - low * low), 1400 * low * Math.sin(turn));
    if (floor) floor.material.uniforms.shift.value.set(halton(index + 1, 5), halton(index + 1, 11));
    renderer.shadowMap.needsUpdate = true;
  }
  function aimCamera() {
    const distance = radius / now.zoom;
    camera.position.set(now.target.x + distance * Math.sin(now.tilt) * Math.sin(now.turn), now.target.y + distance * Math.cos(now.tilt), now.target.z + distance * Math.sin(now.tilt) * Math.cos(now.turn));
    camera.lookAt(now.target);
    camera.updateMatrixWorld();
  }
  const near = (from, to, pace) => (Math.abs(to - from) < 0.0006 ? to : from + (to - from) * pace);
  const ease = (x) => 1 - (1 - x) ** 3;
  // Everything that moves takes one step. Returns whether something is still on its way.
  function step(seconds) {
    const calm = still();
    const pace = calm ? 1 : 1 - Math.exp(-seconds * 8);
    let busy = false;
    for (const name of ["turn", "tilt", "zoom", "apart"]) {
      const next = near(now[name], goal[name], pace);
      if (next === now[name]) continue;
      now[name] = next;
      busy = true;
      if (name === "apart") { spreadOut(); renderer.shadowMap.needsUpdate = true; }
    }
    const aim = new T.Vector3().copy(goal.target).add(pan);
    if (now.target.distanceTo(aim) > 0.05) { now.target.lerp(aim, pace); busy = true; } else now.target.copy(aim);
    for (const [slot, arrival] of arrivals) {
      arrival.at = calm ? 1 : Math.min(1, arrival.at + seconds / 0.55);
      if (arrival.at >= 1) arrivals.delete(slot);
      busy = true;
      renderer.shadowMap.needsUpdate = true;
    }
    if (busy) spreadOut();
    return busy;
  }
  function spreadOut() {
    for (const [slot, { group, home }] of groups) {
      const far = (APART[slot] ?? 0) + (plan.dual && ["psu", "storage"].includes(slot) ? plan.behind + 60 : 0);
      const arrival = arrivals.get(slot);
      group.position.set(home.x, home.y + (slot === "case" && arrival ? (1 - ease(arrival.at)) * 40 : 0), home.z + far * now.apart + (arrival && slot !== "case" ? (1 - ease(arrival.at)) * 170 : 0));
    }
    groups.get("case")?.group.traverse((item) => { if (item.name === "pane") item.visible = settings.glass; });
    for (const item of extras) item.visible = now.apart < 0.02 && (item.name !== "side-glass" || settings.glass);
    if (outline && chosen && groups.has(chosen)) outline.position.copy(groups.get(chosen).group.position).sub(groups.get(chosen).home).sub(outline.userData.from);
  }

  const slow = [];
  function tick(time) {
    frame = 0;
    if (gone) return;
    const gap = last ? time - last : 16;
    last = time;
    const seconds = Math.min(0.05, gap / 1000);
    const going = step(seconds);
    const alive = (settings.fans || settings.spin) && !still();
    if (alive) {
      if (settings.spin) { goal.turn += seconds * 0.35; now.turn += seconds * 0.35; }
      for (const rotor of rotors) rotor.rotation.z -= seconds * 11;
    }
    aimCamera();
    const most = lens?.floats ? grade().samples : 0;
    if (going || alive || dirty) {
      lamps();
      if (floor) floor.material.uniforms.shift.value.set(0.3, 0.5);
      if (lens) lens.live(); else renderer.render(scene, camera);
      if ((going || alive) && !dirty) measure(gap);
      dirty = false;
      return going || alive || most ? draw() : rest();
    }
    if (lens && lens.taken < most) {
      lens.expose(lamps);
      if (lens.taken < most) return draw();
    }
    rest();
  }
  function rest() { last = 0; canvas.dataset.ready = "true"; }
  // Real frames decide. A slow picture first gets fewer dots while it moves. If that is not enough, "automatic" goes down a step.
  function measure(gap) {
    if (gap > 400) return;
    slow.push(gap);
    if (slow.length < 24) return;
    const middleGap = slow.toSorted((a, b) => a - b)[12];
    slow.length = 0;
    if (middleGap > 27) {
      if (scale > 0.6) rescale(scale - 0.2);
      else if (settings.quality === "auto" && auto !== "saver") { auto = auto === "high" ? "balanced" : "saver"; scale = 1; dress(); }
    } else if (middleGap < 18 && scale < 1) { if ((calmRuns += 1) > 4) { calmRuns = 0; rescale(scale + 0.2); } } else calmRuns = 0;
  }
  let calmRuns = 0;
  function rescale(next) {
    scale = Math.min(1, Math.max(0.6, next));
    if (lens) lens.scale(scale); else { renderer.setPixelRatio(Math.min(devicePixelRatio, grade().pixels) * scale); renderer.setSize(size.width, size.height, false); }
  }
  function fit() {
    const { width, height } = canvas.getBoundingClientRect();
    if (!width || !height || !plan) return;
    Object.assign(size, { width, height });
    const dots = Math.min(devicePixelRatio, grade().pixels);
    renderer.setPixelRatio(lens ? dots : dots * scale);
    renderer.setSize(width, height, false);
    lens?.size(Math.round(width * dots), Math.round(height * dots));
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    const { inside, behind } = plan;
    const half = Math.hypot(inside.depth + 20, inside.height + 20, inside.width + behind) * 0.47;
    const angle = (camera.fov * Math.PI) / 360;
    radius = half / Math.sin(Math.min(angle, Math.atan(Math.tan(angle) * camera.aspect)));
    changed();
  }

  // The chosen quality and studio: lamps, mirror, background.
  async function dress() {
    const studio = STUDIOS[settings.studio];
    scene.environment = room(settings.studio);
    scene.environmentIntensity = studio.room;
    scene.background = backdrop(settings.studio);
    const { rich, shadow, mirror: shiny } = grade();
    if (rich && !post) {
      try { post = await import("../vendor/post.js"); } catch { auto = settings.quality = "saver"; return dress(); } // The plain picture needs no more files.
      if (gone) return;
    }
    if (!grade().rich && lens) { lens.dispose(); lens = null; }
    if (grade().rich && !lens && post) lens = pipeline(renderer, scene, camera, post);
    if (floor && !shiny) { floor.removeFromParent(); floor.geometry.dispose(); floor.dispose(); floor = null; }
    if (!floor && shiny && post) { floor = mirror(post, scene); floor.position.y = -15.5; scene.add(floor); }
    floorPlace();
    sun.intensity = studio.sun;
    sky.intensity = studio.sky;
    sky.castShadow = rich;
    rim.intensity = studio.rim;
    table.material.opacity = studio.shadow;
    pool.material.opacity = settings.studio === "dark" ? 1 : 0.8;
    for (const lamp of [sun, sky]) if (lamp.shadow.mapSize.x !== shadow) { lamp.shadow.mapSize.set(shadow, shadow); lamp.shadow.map?.dispose(); lamp.shadow.map = null; }
    outline?.material.color.setHex(props.reason(chosen) ? 0xff3b46 : MARK[settings.studio]);
    canvas.dataset.quality = quality();
    host.dataset.studio = settings.studio;
    light();
    fit();
    changed(true);
  }
  function floorPlace() {
    if (floor && plan) Object.assign(floor.material.uniforms.reach, { value: plan.inside.depth * 1.5 });
    if (floor) { floor.material.uniforms.middle.value.copy(pool.position); floor.material.uniforms.power.value = STUDIOS[settings.studio].mirror; }
  }
  // The light that the chosen parts really give.
  function light() {
    if (!plan || !kit) return;
    const { inside, at } = plan;
    const glow = GLOWS[settings.glow];
    kit.relight(glow, grade().rich ? 2.6 : 1);
    const lit = [...groups.values()].filter(({ group }) => { let has = false; group.traverse((item) => { has ||= Boolean(item.userData.light); }); return has; });
    const on = glow !== null && lit.length > 0;
    const tint = glow === "rainbow" ? 0xb9a5ff : glow;
    inner.color.set(on ? tint : 0xffffff).lerp(new T.Color(0xffffff), on ? 0.5 : 1);
    inner.intensity = on ? 2300 : 2000;
    inner.position.set(inside.depth * 0.5, inside.height * 0.72, inside.width + 40);
    const spots = [groups.has("case") && lit.includes(groups.get("case")) && [inside.depth - 70, inside.height * 0.45, inside.width * 0.5], at.cooler && lit.includes(groups.get("cooler")) && (at.cooler.kind === "liquid" ? [inside.depth * 0.45, inside.height - 90, inside.width * 0.5] : [at.cooler.x + 60, at.cooler.y, at.cooler.z + 70]), at.memory && lit.includes(groups.get("memory")) && [at.memory.x + 15, at.memory.y + 66, at.memory.z + 90]].filter(Boolean);
    for (const [index, lamp] of glows.entries()) { lamp.intensity = on && spots[index] ? 5600 : 0; if (on) lamp.color.set(glow === "rainbow" ? [0x58a6ff, 0xff66c4][index] : tint); if (spots[index]) lamp.position.set(...spots[index]); }
  }

  function focus(slot) {
    chosen = slot;
    outline?.removeFromParent();
    outline?.geometry.dispose();
    outline?.material.dispose();
    outline = null;
    const { inside, behind } = plan;
    const entry = groups.get(slot);
    goal.target.set(inside.depth / 2, inside.height / 2 - 34, (inside.width - behind) / 2 + goal.apart * 130);
    pan.set(0, 0, 0);
    if (entry && slot !== "case") {
      const bounds = new T.Box3().setFromObject(entry.group).expandByScalar(4);
      outline = corners(bounds, props.reason(slot) ? 0xff3b46 : MARK[settings.studio]);
      outline.userData.from = entry.group.position.clone().sub(entry.home);
      scene.add(outline);
      const center = bounds.getCenter(new T.Vector3());
      goal.target.lerp(center, 0.6);
    }
    paintInfo();
    changed();
  }
  // Only the corners of a box, so the mark does not cover what it marks.
  function corners(box, color) {
    const points = [];
    const from = box.min.toArray();
    const long = box.getSize(new T.Vector3()).toArray();
    const arm = Math.min(26, Math.min(...long) * 0.5 + 6);
    for (let corner = 0; corner < 8; corner += 1) {
      const sides = [corner & 1, (corner >> 1) & 1, corner >> 2];
      const place = from.map((value, axis) => value + long[axis] * sides[axis]);
      for (let axis = 0; axis < 3; axis += 1) { const end = [...place]; end[axis] += (sides[axis] ? -1 : 1) * Math.min(arm, long[axis] / 2); points.push(...place, ...end); }
    }
    const geometry = new T.BufferGeometry();
    geometry.setAttribute("position", new T.Float32BufferAttribute(points, 3));
    return new T.LineSegments(geometry, new T.LineBasicMaterial({ color, toneMapped: false }));
  }

  // Builds what is new. A part that did not change keeps its drawing.
  function build() {
    const turn = (version += 1);
    const nextKind = settings.glow === "rainbow" || settings.glow === "off" ? settings.glow : "plain";
    if (kit && nextKind !== kind) { for (const { group } of groups.values()) group.removeFromParent(); groups.clear(); kit.dispose(); kit = null; }
    kind = nextKind;
    const first = !kit;
    const fresh = !root;
    kit ??= library({ glow: GLOWS[settings.glow] });
    if (!root) { root = new T.Group(); scene.add(root); }
    plan = layout(parts);
    const { inside, at, floor: ground, compact, short, slotY, top, behind, dual } = plan;
    const extra = { inside, floor: ground, compact, short, behind, dual, glass: true, slotY: slotY - (at.motherboard?.y ?? 0), slots: at.memory?.slots ?? parts.motherboard?.specs.dimmSlots?.value ?? (at.motherboard?.size[0] === 170 ? 2 : 4) };
    const color = settings.color === "product" ? null : settings.color;
    const wanted = new Map([["case", { home: new T.Vector3(), make: () => kit.case(null, parts.case, { ...extra, slotY, top, color }), sign: [inside, ground, compact, short, behind, dual, slotY, top, color] }]]);
    for (const slot of ORDER) if (slot !== "case" && at[slot] && parts[slot]) {
      const place = slot === "cooler" ? at[slot].block ?? at[slot] : at[slot];
      wanted.set(slot, { home: new T.Vector3(place.x, place.y, place.z), make: () => kit[slot](at[slot], parts[slot], extra), sign: [at[slot], slot === "motherboard" && [extra.slots, extra.slotY], slot === "cooler" && [inside, compact, short, settings.glow]] });
    }
    for (const [slot, { group }] of groups) if (!wanted.has(slot)) { group.removeFromParent(); kit.release(group); groups.delete(slot); arrivals.delete(slot); }
    for (const [slot, { home, make, sign }] of wanted) {
      const key = JSON.stringify([parts[slot]?.id ?? null, sign]);
      const old = groups.get(slot);
      if (old?.key === key) { old.home = home; continue; }
      if (old) { old.group.removeFromParent(); kit.release(old.group); }
      const group = make();
      group.userData.slot = slot;
      root.add(group);
      groups.set(slot, { key, group, home, part: parts[slot] });
      if (!fresh && !first && old?.part?.id !== parts[slot]?.id) arrivals.set(slot, { at: 0 });
      // A maker's own model, where there is permission for one, replaces the illustration when it has loaded.
      official(parts[slot]).then((model) => {
        const entry = groups.get(slot);
        if (!model || gone || entry?.group !== group || turn > version) return;
        group.updateMatrixWorld(true);
        const place = new T.Box3().setFromObject(group).getCenter(new T.Vector3()).sub(group.position);
        const own = new T.Box3().setFromObject(model.scene).getCenter(new T.Vector3());
        model.scene.position.copy(place).sub(own);
        const held = new T.Group();
        held.add(model.scene);
        held.userData.slot = slot;
        group.removeFromParent();
        kit.release(group);
        entry.group = held;
        root.add(held);
        spreadOut();
        changed(true);
      }).catch(() => {}); // The illustration stays.
    }
    for (const item of extras) { item.removeFromParent(); kit.release(item); }
    extras = [Object.assign(kit.cables(plan, parts), { name: "cables" }), Object.assign(kit.glass(plan, parts.case), { name: "side-glass" })];
    root.add(...extras);
    rotors = root.getObjectsByProperty("name", "rotor");
    middle.set(inside.depth / 2, inside.height / 2, inside.width / 2);
    reach = Math.hypot(inside.depth, inside.height, inside.width + behind) * 0.62 + (goal.apart ? 260 : 0);
    for (const lamp of [sun, sky]) { Object.assign(lamp.shadow.camera, { left: -reach, right: reach, top: reach, bottom: -reach, near: 100, far: 3000 }); lamp.shadow.camera.updateProjectionMatrix(); }
    pool.scale.set(inside.depth * 1.7, (inside.width + behind) * 2.3, 1);
    pool.position.set(inside.depth / 2, -15.4, (inside.width - behind) / 2);
    floorPlace();
    canvas.setAttribute("aria-label", t("scene.label", { list: ORDER.filter((slot) => parts[slot]).map((slot) => `${t(`cat.${slot}.one`)}: ${parts[slot].name}`).join(", ") || t("scene.empty") }));
    light();
    if (fresh) now.target.set(inside.depth / 2, inside.height / 2 - 34, (inside.width - behind) / 2);
    spreadOut();
    root.updateMatrixWorld(true);
    fit();
    focus(groups.has(chosen) ? chosen : null);
    changed(true);
  }

  // ---- What the page shows around it ----
  const info = h("div", { class: "scene-info", role: "status" });
  const list = h("ul", { class: "scene-parts", "aria-label": t("scene.parts") });
  function paintInfo() {
    list.replaceChildren(...ORDER.map((slot) => h("li", {}, button(t(`cat.${slot}.one`), () => (parts[slot] ? focus(chosen === slot ? null : slot) : props.change(slot)), { class: `chip toggle${parts[slot] ? "" : " vacant"}`, id: `scene-${slot}`, "aria-pressed": parts[slot] ? String(chosen === slot) : null, "aria-label": parts[slot] ? null : t("builder.choose", { part: t(`cat.${slot}.one`) }) }))));
    const part = chosen && parts[chosen];
    if (!part) return info.replaceChildren(h("p", { class: "muted" }, t(Object.keys(parts).length ? "scene.hint" : "scene.empty")));
    const price = props.price(chosen);
    const measures = Object.entries(plan.sizes[chosen] ?? {});
    const words = (known) => measures.filter(([name, size]) => name !== "size" && size.known === known).map(([name, { value }]) => `${t(`spec.${name}`)}: ${formatSpec(name, value)}`);
    const general = measures.find(([name]) => name === "size")?.[1];
    const sizes = [...words(true), ...(general?.known ? [t("scene.standard")] : []), ...(words(false).length || (general && !general.known) ? [`${t("scene.typical.size")}${words(false).length ? ` (${words(false).join(", ")})` : ""}`] : [])];
    const reason = props.reason(chosen);
    info.replaceChildren(...[
      h("p", {}, h("strong", {}, h("bdi", {}, part.name)), price !== null && h("span", { class: "scene-price" }, formatMoney(price, "ILS"))),
      part.category && specLine(part, 4),
      h("p", { class: "muted" }, [t(`scene.level.${level(chosen, part, registry)}`), ...sizes].join(" · ")),
      reason && h("p", { class: "bad" }, reason),
      h("p", { class: "row" }, button(t("builder.change"), () => props.change(chosen), { "aria-label": t("builder.change.label", { part: t(`cat.${chosen}.one`) }) }))].filter(Boolean));
  }
  loadModels().then((file) => { registry = file; if (chosen && !gone) paintInfo(); });

  // One finger turns the model sideways and still scrolls the page up and down. Two fingers, or the right button, move it.
  const fingers = new Map();
  let moved = 0;
  let pinch = null;
  const clampAim = () => { goal.tilt = Math.min(1.62, Math.max(0.15, goal.tilt)); goal.zoom = Math.min(4, Math.max(0.6, goal.zoom)); pan.clampLength(0, 420); draw(); };
  const slide = (x, y) => {
    const unit = (2 * Math.tan((camera.fov * Math.PI) / 360) * (radius / now.zoom)) / size.height;
    pan.addScaledVector(new T.Vector3().setFromMatrixColumn(camera.matrixWorld, 0), -x * unit).addScaledVector(new T.Vector3().setFromMatrixColumn(camera.matrixWorld, 1), y * unit);
  };
  canvas.addEventListener("contextmenu", (event) => event.preventDefault());
  canvas.addEventListener("pointerdown", (event) => { fingers.set(event.pointerId, event); moved = 0; pinch = null; canvas.setPointerCapture(event.pointerId); });
  canvas.addEventListener("pointermove", (event) => {
    const before = fingers.get(event.pointerId);
    if (!before) return;
    fingers.set(event.pointerId, event);
    const [x, y] = [event.clientX - before.clientX, event.clientY - before.clientY];
    moved += Math.abs(x) + Math.abs(y);
    if (fingers.size === 2) {
      const [a, b] = [...fingers.values()];
      const next = { gap: Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY), x: (a.clientX + b.clientX) / 2, y: (a.clientY + b.clientY) / 2 };
      if (pinch) { goal.zoom *= next.gap / pinch.gap; slide(next.x - pinch.x, next.y - pinch.y); }
      pinch = next;
    } else if (event.buttons & 2 || event.shiftKey) slide(x, y);
    else { goal.turn -= x * 0.008; goal.tilt -= y * 0.006; }
    clampAim();
  });
  const ray = new T.Raycaster();
  const lift = (event) => {
    const click = event.type === "pointerup" && event.button === 0 && fingers.size === 1 && moved < 6;
    fingers.delete(event.pointerId);
    pinch = null;
    if (!click) return;
    const area = canvas.getBoundingClientRect();
    ray.setFromCamera(new T.Vector2(((event.clientX - area.left) / area.width) * 2 - 1, 1 - ((event.clientY - area.top) / area.height) * 2), camera);
    for (const hit of ray.intersectObjects([...groups.values()].map(({ group }) => group), true)) {
      let node = hit.object;
      while (node && !node.userData.slot) node = node.parent;
      if (node && (node.userData.slot !== "case" || parts.case)) return focus(node.userData.slot);
    }
  };
  canvas.addEventListener("pointerup", lift);
  canvas.addEventListener("pointercancel", lift);
  canvas.addEventListener("wheel", (event) => { if (!event.ctrlKey && !event.metaKey && !document.fullscreenElement) return; event.preventDefault(); goal.zoom *= event.deltaY < 0 ? 1.1 : 0.9; clampAim(); }, { passive: false });
  canvas.addEventListener("webglcontextlost", (event) => { event.preventDefault(); if (!gone) host.dispatchEvent(new CustomEvent("scene-lost")); });

  // A picture to keep or to send: the same view in a fixed size, with a long exposure, whatever the quality on the screen.
  async function photo() {
    const [width, height] = [1920, 1080];
    const own = post ?? (await import("../vendor/post.js").catch(() => null));
    if (gone) return;
    const marked = outline?.visible;
    if (outline) outline.visible = false;
    step(99);
    const before = { aspect: camera.aspect, radius };
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    radius *= Math.min(1, Math.max(0.5, before.aspect ? Math.min(1, before.aspect) : 1)); // A narrow screen stands further back.
    aimCamera();
    renderer.setPixelRatio(1);
    renderer.setSize(width, height, false);
    const camera2 = own && pipeline(renderer, scene, camera, own);
    if (camera2?.floats) { camera2.size(width, height); const count = quality() === "saver" ? 12 : 40; for (let index = 0; index < count; index += 1) camera2.expose(lamps, index === count - 1); } else renderer.render(scene, camera);
    const sheet = Object.assign(document.createElement("canvas"), { width, height });
    const pen = sheet.getContext("2d");
    pen.drawImage(canvas, 0, 0);
    camera2?.dispose();
    camera.aspect = before.aspect;
    radius = before.radius;
    if (outline) outline.visible = marked;
    fit();
    pen.font = "500 24px 'IBM Plex Sans Hebrew', Arial, sans-serif";
    pen.fillStyle = settings.studio === "dark" ? "rgba(235,240,248,.72)" : "rgba(30,38,52,.72)";
    pen.direction = document.dir === "rtl" ? "rtl" : "ltr";
    pen.textAlign = "center";
    pen.fillText(t("scene.photo.mark"), width / 2, height - 34);
    const blob = await new Promise((done) => sheet.toBlob(done, "image/png"));
    const file = new File([blob], "ezpc-build.png", { type: "image/png" });
    if (matchMedia("(pointer: coarse)").matches && navigator.canShare?.({ files: [file] })) {
      try { await navigator.share({ files: [file], title: t("scene.title") }); return; } catch (error) { if (error.name === "AbortError") return; }
    }
    const address = URL.createObjectURL(blob);
    Object.assign(document.createElement("a"), { href: address, download: file.name }).click();
    setTimeout(() => URL.revokeObjectURL(address), 10_000);
    announce(t("scene.photo.done"));
  }

  const move = (key, label, act) => button(label, () => { act(); clampAim(); }, { class: "icon-button", "aria-label": t(`scene.${key}`), title: t(`scene.${key}`) });
  const toggle = (key, act) => { const node = button(t(`scene.${key}`), () => { settings[key] = !settings[key]; node.setAttribute("aria-pressed", String(settings[key])); act(); }, { class: "chip toggle", "aria-pressed": String(settings[key]) }); return node; };
  const field = (key, options, act = build) => h("div", { class: "field inline" }, h("label", { for: `scene-${key}` }, t(`scene.${key}`)), select(options, settings[key], { id: `scene-${key}`, onchange: (event) => { settings[key] = event.target.value; act(); } }));
  const screen = h("div", { class: "scene-stage" }, canvas);
  const whole = document.fullscreenEnabled && button("⛶", () => (document.fullscreenElement ? document.exitFullscreen() : screen.requestFullscreen()).catch(() => {}), { class: "icon-button", "aria-label": t("scene.full"), title: t("scene.full") });
  const snap = button(t("scene.photo"), async () => { snap.disabled = true; try { await photo(); } finally { snap.disabled = false; } }, { class: "button" });
  screen.append(h("div", { class: "scene-move", role: "group", "aria-label": t("scene.move") },
    move("left", "⟲", () => { goal.turn -= 0.35; }), move("right", "⟳", () => { goal.turn += 0.35; }), move("up", "↑", () => { goal.tilt -= 0.2; }), move("down", "↓", () => { goal.tilt += 0.2; }), move("in", "+", () => { goal.zoom *= 1.2; }), move("out", "−", () => { goal.zoom /= 1.2; }), whole));
  const again = () => { keepChoice(); scale = 1; dress(); };
  const tools = h("div", { class: "scene-tools" },
    h("div", { class: "scene-views", role: "group", "aria-label": t("scene.views") }, ...Object.entries(VIEWS).map(([name, [turn, tilt]]) => button(t(`scene.view.${name}`), () => { now.turn %= Math.PI * 2; Object.assign(goal, { turn, tilt, zoom: 1 }); focus(null); }, { class: "chip" }))),
    h("div", { class: "scene-looks" }, toggle("glass", () => { spreadOut(); changed(); }), toggle("spread", () => { Object.assign(goal, { apart: settings.spread ? 1 : 0, zoom: settings.spread ? 0.84 : 1 }); build(); }), !still() && toggle("fans", draw), !still() && toggle("spin", draw), snap),
    h("div", { class: "scene-looks" },
      field("color", ["product", "black", "white", "silver"].map((name) => [name, t(name === "product" ? "scene.color.product" : `value.${name}`)])),
      field("glow", Object.keys(GLOWS).map((name) => [name, t(["off", "rainbow"].includes(name) ? `scene.glow.${name}` : `value.${name}`)])),
      field("studio", Object.keys(STUDIOS).map((name) => [name, t(`scene.studio.${name}`)]), again),
      field("quality", ["auto", ...Object.keys(QUALITY)].map((name) => [name, t(`scene.quality.${name}`)]), again)));
  host.replaceChildren(screen, list, info, tools, h("p", { class: "muted" }, t("scene.note")));
  const watcher = new ResizeObserver(() => { const { width, height } = canvas.getBoundingClientRect(); if (Math.abs(width - size.width) > 0.5 || Math.abs(height - size.height) > 0.5) fit(); });
  watcher.observe(canvas);
  // Out of sight, nothing is drawn.
  const eye = new IntersectionObserver(([entry]) => { onScreen = entry.isIntersecting; last = 0; draw(); });
  eye.observe(canvas);
  const awake = () => { last = 0; draw(); };
  document.addEventListener("visibilitychange", awake);

  return {
    update(next) { parts = Object.fromEntries(Object.entries(next).map(([slot, part]) => [slot, withShape(slot, part, props.shapes)])); const first = !plan; build(); if (first) dress(); },
    // For the tests and for measuring.
    state: () => ({ quality: quality(), scale, samples: lens?.taken ?? 0, calls: renderer.info.render.calls, triangles: renderer.info.render.triangles, geometries: renderer.info.memory.geometries, textures: renderer.info.memory.textures }),
    stop() {
      gone = true;
      cancelAnimationFrame(frame);
      watcher.disconnect();
      eye.disconnect();
      document.removeEventListener("visibilitychange", awake);
      if (document.fullscreenElement === screen) document.exitFullscreen();
      kit?.dispose();
      lens?.dispose();
      floor?.dispose();
      for (const made of [...rooms.values(), ...backdrops.values(), pool.material.map, pool.material, pool.geometry, table.material, table.geometry]) made.dispose();
      renderer.dispose();
      renderer.forceContextLoss(); // Gives the memory of the graphics card back at once.
    },
  };
}
