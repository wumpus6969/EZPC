// The 3D view of a build. Loaded only when someone opens it. It draws a frame only when something changed, so an
// idle page uses no power. Everything it shows is also in the list of parts, so nothing depends on seeing it.
import * as T from "../vendor/three.js";
import { h } from "../dom.js";
import { formatSpec } from "../format.js";
import { formatMoney, t } from "../i18n.js";
import { button, select } from "../ui.js";
import { layout } from "./layout.js";
import { GLOWS, library } from "./models.js";
import { official } from "./official.js";

const VIEWS = { angle: [0.62, 1.22], side: [0, 1.5], front: [1.5, 1.42], top: [0.02, 0.32] };
const ORDER = ["case", "cooler", "cpu", "memory", "motherboard", "gpu", "storage", "psu"];
const still = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

export function supported() {
  try { return Boolean(document.createElement("canvas").getContext("webgl2")); } catch { return false; }
}

// props: { price(slot), reason(slot): why the part does not fit, or null, change(slot), built(world): called after the parts were
// placed and before they are drawn, for movement (js/build-motion.js). Nothing here depends on it. }
export function mountScene(host, props) {
  const settings = { glow: "blue", color: "product", glass: true, spread: false, spin: false };
  const canvas = h("canvas", { class: "scene-canvas", role: "img" });
  const renderer = new T.WebGLRenderer({ canvas, antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.toneMapping = T.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  // The parts stand still, so their shadows are worked out once for each build and not for each frame.
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFShadowMap;
  renderer.shadowMap.autoUpdate = false;
  const scene = new T.Scene();
  const camera = new T.PerspectiveCamera(32, 1, 20, 8000);
  const target = new T.Vector3();
  const aim = { turn: VIEWS.angle[0], tilt: VIEWS.angle[1], zoom: 1 };
  let radius = 1600;
  let kit = null;
  let root = null;
  let plan = null;
  let parts = {};
  let chosen = null;
  let frame = 0;
  let gone = false;
  let outline = null;
  let groups = new Map();
  let rotors = [];
  let version = 0;

  // Soft boxes of light around the case, so metal has something to reflect.
  const studio = new T.Scene();
  studio.add(new T.Mesh(new T.BoxGeometry(20, 20, 20), new T.MeshBasicMaterial({ color: 0x2c313c, side: T.DoubleSide })));
  for (const [x, y, z, width, height, power] of [[0, 9, 1, 11, 0.2, 7.5], [-9, 2, 4, 0.2, 9, 3.6], [9, 3, 3, 0.2, 8, 5], [-4, 3, 9.5, 3, 9, 3.4], [5, 4, 9.5, 1.6, 8, 4.6]]) {
    const lamp = new T.Mesh(new T.BoxGeometry(width, height, z > 9 ? 0.2 : 7), new T.MeshBasicMaterial({ color: new T.Color(power, power, power * 1.04) }));
    lamp.position.set(x, y, z);
    studio.add(lamp);
  }
  const maker = new T.PMREMGenerator(renderer);
  const surroundings = maker.fromScene(studio, 0.04);
  scene.environment = surroundings.texture;
  maker.dispose();
  const key = new T.DirectionalLight(0xfff6ea, 2.5);
  key.castShadow = true;
  const sharp = matchMedia("(max-width: 700px)").matches ? 1024 : 2048;
  key.shadow.mapSize.set(sharp, sharp);
  key.shadow.bias = -0.0006;
  key.shadow.normalBias = 0.9;
  key.shadow.radius = 3;
  const rim = new T.DirectionalLight(0xbcd2ff, 1.1);
  rim.position.set(-900, 500, -500);
  const inner = new T.PointLight(0xffffff, 1, 900, 1.3); // Light that comes from inside the case.
  scene.add(key, key.target, rim, inner, new T.HemisphereLight(0xe8eefb, 0x2a2d35, 0.35));
  // The table it stands on: only a shadow, so the page's own background stays.
  const table = new T.Mesh(new T.PlaneGeometry(6000, 6000), new T.ShadowMaterial({ opacity: 0.22 }));
  table.rotation.x = -Math.PI / 2;
  table.position.y = -15.2;
  table.receiveShadow = true;
  const shade = document.createElement("canvas");
  shade.width = shade.height = 128;
  const pen = shade.getContext("2d");
  const fade = pen.createRadialGradient(64, 64, 8, 64, 64, 64);
  for (const [at, strength] of [[0, 0.78], [0.45, 0.5], [0.75, 0.14], [1, 0]]) fade.addColorStop(at, `rgba(0,0,0,${strength})`);
  pen.fillStyle = fade;
  pen.fillRect(0, 0, 128, 128);
  const pool = new T.Mesh(new T.PlaneGeometry(1, 1), new T.MeshBasicMaterial({ map: new T.CanvasTexture(shade), transparent: true, depthWrite: false }));
  pool.rotation.x = -Math.PI / 2;
  pool.position.y = -15.4;
  scene.add(pool, table);

  const draw = () => { if (!frame && !gone) frame = requestAnimationFrame(render); };
  function render() {
    frame = 0;
    if (gone) return;
    if (settings.spin) { aim.turn += 0.006; for (const rotor of rotors) rotor.rotation.z -= 0.16; }
    const distance = radius / aim.zoom;
    camera.position.set(target.x + distance * Math.sin(aim.tilt) * Math.sin(aim.turn), target.y + distance * Math.cos(aim.tilt), target.z + distance * Math.sin(aim.tilt) * Math.cos(aim.turn));
    camera.lookAt(target);
    renderer.render(scene, camera);
    if (settings.spin && !document.hidden) draw();
  }
  function fit() {
    const { width, height } = canvas.getBoundingClientRect();
    if (!width || !height || !plan) return;
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    const { inside, behind } = plan;
    const half = Math.hypot(inside.depth + 20, inside.height + 20, inside.width + behind) * 0.46;
    const angle = (camera.fov * Math.PI) / 360;
    radius = half / Math.sin(Math.min(angle, Math.atan(Math.tan(angle) * camera.aspect)));
    draw();
  }

  function focus(slot) {
    chosen = slot;
    outline?.removeFromParent();
    outline?.geometry.dispose();
    outline = null;
    const { inside, behind } = plan;
    const group = groups.get(slot);
    target.set(inside.depth / 2, inside.height / 2 - 10, (inside.width - behind) / 2 + (settings.spread ? 90 : 0));
    if (group && slot !== "case") {
      const bounds = new T.Box3().setFromObject(group);
      outline = new T.Box3Helper(bounds.clone().expandByScalar(3), props.reason(slot) ? 0xff3b46 : 0x5aa2ff);
      scene.add(outline);
      target.lerp(bounds.getCenter(new T.Vector3()), 0.6);
    }
    paintInfo();
    draw();
  }

  function build() {
    const turn = (version += 1);
    root?.removeFromParent();
    kit?.dispose();
    kit = library({ glow: GLOWS[settings.glow] });
    plan = layout(parts);
    root = new T.Group();
    groups = new Map();
    const { inside, at, floor, compact, slotY, behind, dual } = plan;
    const extra = { inside, floor, compact, behind, dual, glass: settings.glass, slotY: slotY - (at.motherboard?.y ?? 0), slots: at.memory?.slots ?? parts.motherboard?.specs.dimmSlots?.value ?? (at.motherboard?.size[0] === 170 ? 2 : 4) };
    const add = (slot, group, { x, y, z }) => { group.position.set(x, y, z); group.userData.slot = slot; groups.set(slot, group); root.add(group); };
    add("case", kit.case(null, parts.case, { ...extra, slotY, color: settings.color === "product" ? null : settings.color }), { x: 0, y: 0, z: 0 });
    for (const slot of ORDER) if (slot !== "case" && at[slot] && parts[slot]) add(slot, kit[slot](at[slot], parts[slot], extra), slot === "cooler" ? at[slot].block ?? at[slot] : at[slot]);
    if (!settings.spread) root.add(kit.cables(plan, parts));
    if (settings.glass && !settings.spread) root.add(kit.glass({ inside }));
    // Taken apart: each part moves out of the open side by a different distance.
    if (settings.spread) for (const [slot, far] of Object.entries({ motherboard: 40, cpu: 130, memory: 190, storage: 170, cooler: 330, gpu: 300, psu: 260 })) if (groups.has(slot)) groups.get(slot).position.z += far + (dual && ["psu", "storage"].includes(slot) ? behind + 60 : 0);
    scene.add(root);
    rotors = root.getObjectsByProperty("name", "rotor");
    // The sun of this small world, its shadows, and the glow of the lights that the chosen parts really have.
    const reach = Math.hypot(inside.depth, inside.height, inside.width + behind) * 0.62 + (settings.spread ? 260 : 0);
    key.target.position.set(inside.depth / 2, inside.height / 2, inside.width / 2);
    key.position.set(inside.depth / 2 + 420, inside.height / 2 + 900, inside.width / 2 + 980);
    Object.assign(key.shadow.camera, { left: -reach, right: reach, top: reach, bottom: -reach, near: 200, far: 2800 });
    key.shadow.camera.updateProjectionMatrix();
    pool.scale.set(inside.depth * 1.7, (inside.width + behind) * 2.3, 1);
    pool.position.set(inside.depth / 2, -15.4, (inside.width - behind) / 2);
    let lamps = 0;
    root.traverse((item) => { if (item.userData.light) lamps += 1; });
    const glow = GLOWS[settings.glow];
    const lit = glow !== null && lamps > 0;
    inner.color.set(lit ? (glow === "rainbow" ? 0xb9a5ff : glow) : 0xffffff).lerp(new T.Color(0xffffff), lit ? 0.35 : 1);
    inner.intensity = settings.spread ? 0 : (lit ? 2600 : 1500);
    inner.position.set(inside.depth * 0.62, inside.height * 0.72, inside.width * 0.8);
    renderer.shadowMap.needsUpdate = true;
    // A maker's own model, where there is permission for one, replaces the illustration when it has loaded.
    for (const slot of groups.keys()) official(parts[slot]).then((model) => {
      if (!model || gone || turn !== version) return;
      const old = groups.get(slot);
      const place = new T.Box3().setFromObject(old);
      const own = new T.Box3().setFromObject(model.scene);
      model.scene.position.add(place.getCenter(new T.Vector3())).sub(own.getCenter(new T.Vector3()));
      model.scene.userData.slot = slot;
      old.removeFromParent();
      groups.set(slot, model.scene);
      root.add(model.scene);
      renderer.shadowMap.needsUpdate = true;
      paintInfo();
      draw();
    }).catch(() => {}); // The illustration stays.
    canvas.setAttribute("aria-label", t("scene.label", { list: ORDER.filter((slot) => parts[slot]).map((slot) => `${t(`cat.${slot}.one`)}: ${parts[slot].name}`).join(", ") || t("scene.empty") }));
    fit();
    focus(groups.has(chosen) ? chosen : null);
    props.built?.({ scene, root, groups, parts, settings, aim, target, inner, draw, shadows: () => { renderer.shadowMap.needsUpdate = true; } });
  }

  const info = h("div", { class: "scene-info", role: "status" });
  const list = h("ul", { class: "scene-parts", "aria-label": t("scene.parts") });
  function paintInfo() {
    list.replaceChildren(...ORDER.map((slot) => h("li", {}, button(t(`cat.${slot}.one`), () => (parts[slot] ? focus(chosen === slot ? null : slot) : props.change(slot)), { class: `chip toggle${parts[slot] ? "" : " vacant"}`, id: `scene-${slot}`, "aria-pressed": parts[slot] ? String(chosen === slot) : null, "aria-label": parts[slot] ? null : t("builder.choose", { part: t(`cat.${slot}.one`) }) }))));
    const part = chosen && parts[chosen];
    if (!part) return info.replaceChildren(h("p", { class: "muted" }, t(Object.keys(parts).length ? "scene.hint" : "scene.empty")));
    const price = props.price(chosen);
    const sizes = Object.entries(plan.sizes[chosen] ?? {}).map(([name, { value, known }]) => (name === "size" ? t(known ? "scene.standard" : "scene.typical.size") : `${t(`spec.${name}`)}: ${formatSpec(name, value)}${known ? "" : ` (${t("scene.typical")})`}`));
    const reason = props.reason(chosen);
    info.replaceChildren(...[
      h("p", {}, h("strong", {}, h("bdi", {}, part.name)), price !== null && h("span", { class: "scene-price" }, formatMoney(price, "ILS"))),
      sizes.length > 0 && h("p", { class: "muted" }, sizes.join(" · ")),
      reason && h("p", { class: "bad" }, reason),
      h("p", { class: "row" }, button(t("builder.change"), () => props.change(chosen), { "aria-label": t("builder.change.label", { part: t(`cat.${chosen}.one`) }) }))].filter(Boolean));
  }

  // One finger turns the model sideways and still scrolls the page up and down.
  const fingers = new Map();
  let moved = 0;
  let pinch = 0;
  const clampAim = () => { aim.tilt = Math.min(1.62, Math.max(0.15, aim.tilt)); aim.zoom = Math.min(3.2, Math.max(0.7, aim.zoom)); draw(); };
  canvas.addEventListener("pointerdown", (event) => { fingers.set(event.pointerId, event); moved = 0; pinch = 0; canvas.setPointerCapture(event.pointerId); });
  canvas.addEventListener("pointermove", (event) => {
    const last = fingers.get(event.pointerId);
    if (!last) return;
    fingers.set(event.pointerId, event);
    if (fingers.size === 2) {
      const [a, b] = [...fingers.values()];
      const gap = Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY);
      if (pinch) aim.zoom *= gap / pinch;
      pinch = gap;
    } else {
      aim.turn -= (event.clientX - last.clientX) * 0.008;
      aim.tilt -= (event.clientY - last.clientY) * 0.006;
      moved += Math.abs(event.clientX - last.clientX) + Math.abs(event.clientY - last.clientY);
    }
    clampAim();
  });
  const ray = new T.Raycaster();
  const lift = (event) => {
    const click = event.type === "pointerup" && fingers.size === 1 && moved < 6;
    fingers.delete(event.pointerId);
    pinch = 0;
    if (!click) return;
    const area = canvas.getBoundingClientRect();
    ray.setFromCamera(new T.Vector2(((event.clientX - area.left) / area.width) * 2 - 1, 1 - ((event.clientY - area.top) / area.height) * 2), camera);
    for (const hit of ray.intersectObjects([...groups.values()], true)) {
      let node = hit.object;
      while (node && !node.userData.slot) node = node.parent;
      if (node && (node.userData.slot !== "case" || parts.case)) return focus(node.userData.slot);
    }
  };
  canvas.addEventListener("pointerup", lift);
  canvas.addEventListener("pointercancel", lift);
  canvas.addEventListener("wheel", (event) => { if (!event.ctrlKey && !event.metaKey) return; event.preventDefault(); aim.zoom *= event.deltaY < 0 ? 1.1 : 0.9; clampAim(); }, { passive: false });
  canvas.addEventListener("webglcontextlost", (event) => { event.preventDefault(); host.dispatchEvent(new CustomEvent("scene-lost")); });

  const move = (key, label, act) => button(label, () => { act(); clampAim(); }, { class: "icon-button", "aria-label": t(`scene.${key}`), title: t(`scene.${key}`) });
  const toggle = (key, act) => { const node = button(t(`scene.${key}`), () => { settings[key] = !settings[key]; node.setAttribute("aria-pressed", String(settings[key])); act(); }, { class: "chip toggle", "aria-pressed": String(settings[key]) }); return node; };
  const field = (key, options) => h("div", { class: "field inline" }, h("label", { for: `scene-${key}` }, t(`scene.${key}`)), select(options, settings[key], { id: `scene-${key}`, onchange: (event) => { settings[key] = event.target.value; build(); } }));
  const tools = h("div", { class: "scene-tools" },
    h("div", { class: "scene-move", role: "group", "aria-label": t("scene.move") },
      move("left", "⟲", () => { aim.turn -= 0.35; }), move("right", "⟳", () => { aim.turn += 0.35; }), move("up", "↑", () => { aim.tilt -= 0.2; }), move("down", "↓", () => { aim.tilt += 0.2; }), move("in", "+", () => { aim.zoom *= 1.2; }), move("out", "−", () => { aim.zoom /= 1.2; })),
    h("div", { class: "scene-views", role: "group", "aria-label": t("scene.views") }, ...Object.entries(VIEWS).map(([name, [turn, tilt]]) => button(t(`scene.view.${name}`), () => { Object.assign(aim, { turn, tilt, zoom: 1 }); focus(null); }, { class: "chip" }))),
    h("div", { class: "scene-looks" }, toggle("glass", build), toggle("spread", build), !still() && toggle("spin", draw),
      field("color", ["product", "black", "white", "silver"].map((name) => [name, t(name === "product" ? "scene.color.product" : `value.${name}`)])), field("glow", Object.keys(GLOWS).map((name) => [name, t(["off", "rainbow"].includes(name) ? `scene.glow.${name}` : `value.${name}`)]))));
  host.replaceChildren(h("div", { class: "scene-stage" }, canvas), list, info, tools, h("p", { class: "muted" }, t("scene.note")));
  const watcher = new ResizeObserver(fit);
  watcher.observe(canvas);

  return {
    update(next) { parts = next; build(); },
    stop() {
      gone = true;
      cancelAnimationFrame(frame);
      watcher.disconnect();
      kit?.dispose();
      surroundings.dispose();
      renderer.dispose();
    },
  };
}
