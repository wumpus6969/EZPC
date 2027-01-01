// How rich the picture is: a choice of the visitor, kept in this browser only. Nothing about the computer is sent anywhere.
// theme.js puts the saved choice on <html> before the first paint: data-graphics, and data-still when movement is off.
export const MODES = ["auto", "cinematic", "balanced", "performance"];
const root = document.documentElement;
const reduced = matchMedia("(prefers-reduced-motion: reduce)");

export const mode = () => (MODES.includes(root.dataset.graphics) ? root.dataset.graphics : "auto");
export const still = () => reduced.matches || "still" in root.dataset;
// A light page for a visitor who saves data, and for a computer that draws 3D without a graphics card.
export const quick = () => mode() === "performance" || still();

export function onChange(run) {
  addEventListener("ezpc-graphics", run);
  reduced.addEventListener("change", run);
}

export function initGraphics() {
  const dialog = document.querySelector("#view");
  if (!dialog) return;
  const form = dialog.querySelector("form");
  const pause = form.elements.still;
  const paint = () => {
    form.elements.graphics.value = mode();
    pause.checked = "still" in root.dataset;
  };
  form.addEventListener("change", () => {
    root.dataset.graphics = form.elements.graphics.value;
    root.toggleAttribute("data-still", pause.checked);
    try { localStorage.setItem("ezpc-graphics", `${root.dataset.graphics}${pause.checked ? " still" : ""}`); } catch { /* The choice lasts for this page only. */ }
    dispatchEvent(new Event("ezpc-graphics"));
  });
  for (const opener of document.querySelectorAll("[data-view]")) opener.addEventListener("click", () => {
    document.querySelector("#menu[open]")?.close();
    paint();
    dialog.showModal();
  });
  // A press outside the window closes it, like the Escape key.
  dialog.addEventListener("click", (event) => { if (event.target === dialog) dialog.close(); });
}
