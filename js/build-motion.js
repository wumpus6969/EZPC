// Movement for the 3D builder (js/scene). The builder places every part itself. This file only sets how a part gets to the
// place it was given: in from the open side of the case, apart and together again, and a slow look around a finished computer.
// The builder works the same without it. A drag, a pinch or a press stops a movement of the camera at once.
import { Box3, Box3Helper, MeshBasicMaterial } from "./vendor/three.js";
import { mode, still } from "./graphics.js";

const ease = (x) => 1 - (1 - x) ** 3;
const both = (x) => (x < 0.5 ? 4 * x ** 3 : 1 - (-2 * x + 2) ** 3 / 2);
const FIRST = ["case", "motherboard", "cpu", "memory", "storage", "psu", "cooler", "gpu"]; // The order in which people build.

export function choreograph(host, { reason }) {
  let world = null; // What the builder handed over after it placed the parts.
  let before = null; // Where each part was, and which one it was.
  let steps = [];
  let frame = 0;
  let goal = null;
  const calm = () => still() || mode() === "performance";

  function tick(now) {
    frame = 0;
    if (!world) return;
    let busy = false;
    for (const step of steps) {
      step.from ??= now + step.wait;
      const part = Math.min(1, Math.max(0, (now - step.from) / step.time));
      step.run(part);
      if (part < 1) busy = true; else step.done?.();
    }
    steps = steps.filter((step) => step.from + step.time > now);
    world.draw();
    if (busy || steps.length) frame = requestAnimationFrame(tick);
  }
  const add = (...list) => { steps.push(...list.map((step) => ({ wait: 0, ...step }))); frame ||= requestAnimationFrame(tick); };
  const halt = (kind) => { for (const step of steps) if (step.kind === kind) step.done?.(); steps = steps.filter((step) => step.kind !== kind); };
  const end = () => { for (const step of steps) { step.run(1); step.done?.(); } steps = []; };

  // A frame of light around a part that has just clicked into place: red when it does not fit.
  function flash(slot, wait) {
    const { scene, groups } = world;
    let box = null;
    add({ kind: "part", wait, time: 620, run: (part) => {
      if (!part) return;
      if (!box) { box = new Box3Helper(new Box3().setFromObject(groups.get(slot)).expandByScalar(4)); box.material = new MeshBasicMaterial({ color: reason(slot) ? 0xff3b46 : 0x43dfd0, transparent: true, toneMapped: false }); scene.add(box); }
      box.material.opacity = 1 - part;
    }, done: () => { box?.removeFromParent(); box?.geometry.dispose(); box?.material.dispose(); } });
  }

  // Turns and moves the camera to where the builder has just put it, instead of jumping there.
  function glide(from) {
    const { aim, target } = world;
    const to = { turn: aim.turn, tilt: aim.tilt, zoom: aim.zoom, place: target.clone() };
    if (Math.abs(to.turn - from.turn) + Math.abs(to.tilt - from.tilt) + Math.abs(to.zoom - from.zoom) < 0.001 && to.place.distanceTo(from.place) < 0.5) return;
    goal = to;
    halt("camera");
    const run = (part) => { const k = ease(part); for (const key of ["turn", "tilt", "zoom"]) aim[key] = from[key] + (to[key] - from[key]) * k; target.lerpVectors(from.place, to.place, k); };
    run(0);
    add({ kind: "camera", time: 420, run, done: () => { goal = null; } });
  }
  const now = () => ({ turn: world.aim.turn, tilt: world.aim.tilt, zoom: world.aim.zoom, place: world.target.clone() });

  // Runs before the builder's own buttons. It notes where the camera is, lets them set the new place, and then goes there.
  const pressed = (event) => {
    if (!world || calm() || event.target.closest(".scene-canvas")) return;
    const from = now();
    if (goal) { Object.assign(world.aim, { turn: goal.turn, tilt: goal.tilt, zoom: goal.zoom }); world.target.copy(goal.place); halt("camera"); }
    setTimeout(() => world && glide(from));
  };
  const held = () => { halt("camera"); goal = null; };
  host.addEventListener("click", pressed, true);
  host.addEventListener("pointerdown", (event) => { if (event.target.closest(".scene-canvas")) held(); }, true);
  host.addEventListener("wheel", (event) => { if (event.ctrlKey || event.metaKey) held(); }, { capture: true, passive: true });

  return {
    // The builder calls this each time it has placed the parts, before it draws them.
    built(next) {
      end();
      world = next;
      const { groups, root, parts, settings, shadows } = world;
      const places = new Map([...groups].map(([slot, group]) => [slot, { id: parts[slot]?.id ?? null, spread: settings.spread, place: group.position.clone() }]));
      const old = before;
      before = places;
      if (calm()) return;
      const opening = !old;
      const fresh = FIRST.filter((slot) => groups.has(slot) && parts[slot] && (opening || old.get(slot)?.id !== parts[slot].id));
      const loose = root.children.filter((item) => !item.userData.slot); // Cables and the glass side.
      const moving = [];
      for (const [slot, { place, spread }] of places) {
        const group = groups.get(slot);
        const order = fresh.indexOf(slot);
        const last = old?.get(slot);
        let from = null;
        if (order >= 0 && slot !== "case") { from = place.clone(); from.z += 430; from.y += slot === "psu" ? 0 : 70; }
        else if (last && last.spread !== spread) from = last.place.clone();
        if (!from || from.distanceTo(place) < 1) continue;
        const wait = opening ? order * 110 : 0;
        const time = order >= 0 ? 560 : 620;
        group.position.copy(from);
        if (order >= 0 && wait) group.visible = false;
        moving.push(wait + time);
        add({ kind: "part", wait, time, run: (part) => { if (part > 0 || !wait) group.visible = true; group.position.lerpVectors(from, place, order >= 0 ? ease(part) : both(part)); shadows(); } });
        if (order >= 0 && !settings.spread) flash(slot, wait + time - 90);
      }
      if (!moving.length) return;
      // Cables and glass come last: the glass slides in from the side, the cables only once the parts are there.
      const wait = Math.max(...moving) - 160;
      for (const item of loose) {
        const place = item.position.clone();
        item.visible = false;
        add({ kind: "part", wait, time: 320, run: (part) => { if (!part) return; item.visible = true; item.position.set(place.x, place.y, place.z + (1 - ease(part)) * 60); shadows(); } });
      }
    },
    // All parts are in and nothing conflicts: one calm turn around the computer.
    finish() {
      if (!world || calm()) return;
      held();
      const { aim, inner } = world;
      const { turn } = aim;
      const power = inner.intensity;
      add({ kind: "camera", wait: 620, time: 2600, run: (part) => { aim.turn = turn + both(part) * Math.PI * 2; inner.intensity = power * (1 + Math.sin(part * Math.PI) * 0.9); }, done: () => { inner.intensity = power; } });
    },
    stop() { steps = []; cancelAnimationFrame(frame); world = null; host.removeEventListener("click", pressed, true); },
  };
}
