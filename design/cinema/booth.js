// The photo studio: pictures of single products on a clear background, from the same models as the hall.
import * as T from "./vendor/three.js";
import { devices } from "./scene/devices.js";
import { GLOWS, library } from "./scene/models.js";
import { assemble, room } from "./stage.js";
const LIE = { gpu: [-Math.PI / 2, 0], psu: [-Math.PI / 2 * .9, 0], memory: [0, -Math.PI / 2], cooler: [0, -Math.PI / 2] };
let booth;
export function shoot(spec, { w = 640, h = 480, turn = .5, tilt = 1.25, glow = "blue", scale = 1, fill = .92, fixed = false } = {}) {
  if (!booth) { const canvas = document.createElement("canvas"), r = new T.WebGLRenderer({ canvas, antialias: true, alpha: true, preserveDrawingBuffer: true }); r.toneMapping = T.ACESFilmicToneMapping; r.toneMappingExposure = 1.5; r.shadowMap.enabled = true; r.shadowMap.type = T.PCFShadowMap; const s = new T.Scene(); s.environment = room(r); s.environmentIntensity = 1.5;
    const key = new T.DirectionalLight(0xfff8ef, 3.4); key.castShadow = true; key.shadow.mapSize.set(2048, 2048); key.shadow.bias = -.0008; key.shadow.normalBias = .8; const cold = new T.DirectionalLight(0x5f86ff, 1.3), sea = new T.DirectionalLight(0x43dfd0, 1.5); s.add(key, key.target, cold, cold.target, sea, sea.target); booth = { canvas, r, s, key, cold, sea, sets: new Map() }; }
  const { canvas, r, s, key, cold, sea, sets } = booth; const id = JSON.stringify([spec.kind, spec.id, spec.opt, glow, spec.parts && Object.values(spec.parts).map((p) => p.id)]);
  if (!sets.has(id)) { for (const o of sets.values()) o.removeFromParent(); sets.clear(); const pivot = new T.Group(); let made;
    if (spec.kind) { const kit = devices({ glow: GLOWS[glow] ?? GLOWS.blue }); made = kit[spec.kind](spec.opt); } else { const kit = library({ glow: GLOWS[glow] ?? GLOWS.blue }), own = spec.parts ?? { [spec.category]: spec }, { groups, plan } = assemble(kit, own, { glass: true }); made = new T.Group(); if (spec.parts) { for (const g of Object.values(groups)) made.add(g); made.add(kit.glass({ inside: plan.inside }), kit.cables(plan, own)); } else { made.add(groups[spec.category]); const [a, b] = LIE[spec.category] ?? [0, 0], q = new T.Group(); q.add(...made.children); q.rotation.set(a, b, 0); made.add(q); } }
    const box = new T.Box3().setFromObject(made); made.position.sub(box.getCenter(new T.Vector3())); pivot.add(made); pivot.userData.size = box.getSize(new T.Vector3()); s.add(pivot); sets.set(id, pivot); }
  const pivot = sets.get(id), d = pivot.userData.size, R = d.length() / 2, cam = new T.PerspectiveCamera(20, w / h, 1, 20000), v = new T.Vector3(Math.sin(tilt) * Math.sin(turn), Math.cos(tilt), Math.sin(tilt) * Math.cos(turn));
  Object.assign(key.shadow.camera, { left: -R, right: R, top: R, bottom: -R, near: 1, far: R * 6 }); key.shadow.camera.updateProjectionMatrix(); key.position.set(R * .9, R * 2.4, R * 1.5); cold.position.set(-R * 2, R * .6, -R * 1.2); sea.position.set(R * 2, R * .2, -R); r.shadowMap.needsUpdate = true;
  let far = R * 3; const fits = (f) => { cam.position.copy(v).multiplyScalar(f); cam.lookAt(0, 0, 0); cam.updateMatrixWorld(); for (const x of [-.5, .5]) for (const y of [-.5, .5]) for (const z of [-.5, .5]) { const p = new T.Vector3(x * d.x, y * d.y, z * d.z).project(cam); if (Math.abs(p.x) > fill || Math.abs(p.y) > fill) return false; } return true; };
  if (fixed) { if (!pivot.userData.far) { for (const a of [-.9, -.45, 0, .45, .9, 1.2]) { v.set(Math.sin(tilt) * Math.sin(a), Math.cos(tilt), Math.sin(tilt) * Math.cos(a)); for (far = R * 2; far < R * 20 && !fits(far); far *= 1.03); pivot.userData.far = Math.max(pivot.userData.far ?? 0, far); } v.set(Math.sin(tilt) * Math.sin(turn), Math.cos(tilt), Math.sin(tilt) * Math.cos(turn)); } far = pivot.userData.far; fits(far); } else for (far = R * 2; far < R * 20 && !fits(far); far *= 1.03);
  r.setPixelRatio(1); r.setSize(w * scale, h * scale, false); r.render(s, cam); return canvas;
}
export const reach = (spec, o) => { shoot(spec, o); return booth; };
