// Short movements that answer what the visitor just did. None of them delays anything: the page is already in its new state
// when a movement starts. With movement off nothing runs, and in the "performance" mode only the quiet ones do.
import { mode, still } from "./graphics.js";

const OUT = "cubic-bezier(.22, 1, .36, 1)";
export const play = (node, frames, options) => (still() || !node?.animate ? null : node.animate(frames, { duration: 220, easing: OUT, ...options }));

// New results in place of old ones: one soft step for the whole list, never card after card.
export const settle = (node) => play(node, [{ opacity: 0.35, transform: "translateY(8px)" }, { opacity: 1, transform: "none" }], { duration: 240 });
// A button that took something in.
export const pop = (node) => play(node, [{ transform: "scale(.86)" }, { transform: "scale(1.12)", offset: 0.55 }, { transform: "none" }], { duration: 300, easing: "ease-out" });

// The logo is three gates, one inside the other, like the hall. A press sends them out towards the visitor, one after the other.
export function gates(brand) {
  const mark = brand?.querySelector(".mark");
  if (still() || !mark) return;
  const size = mark.getBoundingClientRect();
  for (const [index, gate] of [...mark.children].reverse().entries()) gate.animate([{ transform: "scale(.2)", opacity: 0 }, { transform: "scale(1.14)", opacity: 1, offset: 0.6 }, { transform: "none", opacity: 1 }], { duration: 620, delay: index * 90, easing: OUT, fill: "backwards" });
  play(brand.querySelector("bdi"), [{ transform: "translateX(-.5rem)", opacity: 0.2, letterSpacing: ".16em" }, { transform: "none", opacity: 1, letterSpacing: ".01em" }], { duration: 620, delay: 90, fill: "backwards" });
  for (const index of [0, 1, 2]) {
    const wave = mark.cloneNode(true);
    wave.classList.add("wave");
    wave.replaceChildren(wave.firstElementChild);
    Object.assign(wave.style, { left: `${size.left}px`, top: `${size.top}px`, width: `${size.width}px`, height: `${size.height}px`, color: ["#43dfd0", "#426dff", "#43dfd0"][index] });
    document.body.append(wave);
    setTimeout(() => wave.remove(), 1600); // Also on a device too slow to finish the movement in time.
    wave.animate([{ transform: "none", opacity: 0 }, { opacity: 0.9, offset: 0.12 }, { transform: `scale(${2.6 + index * 1.5})`, opacity: 0 }], { duration: 900, delay: index * 130, easing: "cubic-bezier(.16, .8, .3, 1)", fill: "backwards" }).finished.catch(() => {}).then(() => wave.remove());
  }
}

// An amount that runs to its new value. The text is right again at the end, whatever happens in between.
const running = new WeakMap();
export function run(node, from, to, format) {
  running.get(node)?.();
  node.textContent = format(to);
  if (still() || from === null || from === to) return;
  const began = performance.now();
  let frame = 0;
  const stop = () => { cancelAnimationFrame(frame); node.textContent = format(to); running.delete(node); };
  const tick = (now) => {
    const part = Math.min(1, Math.max(0, now - began) / 420);
    if (part === 1) return stop();
    node.textContent = format(Math.round(from + (to - from) * (1 - (1 - part) ** 3)));
    frame = requestAnimationFrame(tick);
  };
  running.set(node, stop);
  frame = requestAnimationFrame(tick);
}

// A small copy of the product flies to the place that now holds it: the list in the header, or in the bar of a phone.
export function fly(picture, name) {
  if (still() || mode() === "performance" || !picture) return;
  const goal = [...document.querySelectorAll(`a[href$="/${name}/"]`)].filter((link) => link.closest(".tools, .bar")).find((link) => { const { width, top, bottom } = link.getBoundingClientRect(); return width && bottom > 0 && top < innerHeight; });
  const from = picture.getBoundingClientRect();
  if (!goal || !from.width) return;
  const to = goal.getBoundingClientRect();
  const copy = picture.cloneNode(true);
  copy.removeAttribute("id");
  copy.setAttribute("aria-hidden", "true");
  copy.classList.add("flying");
  Object.assign(copy.style, { left: `${from.left}px`, top: `${from.top}px`, width: `${from.width}px`, height: `${from.height}px` });
  document.body.append(copy);
  const x = to.left + to.width / 2 - from.left - from.width / 2;
  const y = to.top + to.height / 2 - from.top - from.height / 2;
  const way = copy.animate([
    { transform: "none", opacity: 0.95 },
    { transform: `translate(${x * 0.45}px, ${y * 0.45 - 40}px) scale(.5)`, opacity: 0.9, offset: 0.5 },
    { transform: `translate(${x}px, ${y}px) scale(.08)`, opacity: 0.2 }], { duration: 480, easing: "cubic-bezier(.45, .05, .3, 1)" });
  way.finished.catch(() => {}).then(() => { copy.remove(); pop(goal.querySelector("svg") ?? goal); });
}

// A change of the whole page at once, such as dark to light: the browser fades between the two pictures.
export function swap(change) {
  if (still() || mode() === "performance" || !document.startViewTransition || document.hidden) return change();
  try {
    const way = document.startViewTransition(change);
    for (const step of [way.ready, way.finished, way.updateCallbackDone]) step.catch(() => {});
  } catch { change(); }
}
