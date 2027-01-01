// A link to "Upgrade" that already names the part opens wide, so the page does not jump when the options come.
document.documentElement.toggleAttribute("data-options", new URLSearchParams(location.search).has("part"));
// Runs before first paint so the saved theme does not flash.
(() => {
  let theme = "light";
  try {
    if (localStorage.getItem("ezpc-theme") === "dark") theme = "dark";
  } catch {
    // Storage can be blocked; light stays the default.
  }
  document.documentElement.dataset.theme = theme;
  document.querySelector("meta[name=theme-color]")?.setAttribute("content", theme === "dark" ? "#080c12" : "#f8fafc");
  // How rich the picture is, and whether movement is off (js/graphics.js).
  try {
    const [graphics, still] = (localStorage.getItem("ezpc-graphics") ?? "auto").split(" ");
    document.documentElement.dataset.graphics = graphics;
    document.documentElement.toggleAttribute("data-still", Boolean(still));
  } catch {
    document.documentElement.dataset.graphics = "auto";
  }
  // Someone who chose English and opens the bare address gets English. Links inside the site are never redirected.
  try {
    if (location.pathname === "/" && localStorage.getItem("ezpc-lang") === "en" && !document.referrer.startsWith(location.origin)) { globalThis.leaving = true; location.replace(`/en/${location.hash}`); }
  } catch {
    // Without storage there is no saved choice.
  }
})();
// A link to "Help me choose" that already holds the request opens wide, so the page does not jump when the answer comes.
document.documentElement.toggleAttribute("data-answer", new URLSearchParams(location.search).has("type"));

// The code of this page, asked for at once. Not behind the coming-soon screen, where nothing of it runs.
if (!globalThis.leaving && (!document.querySelector("script[data-key]") || "open" in document.documentElement.dataset)) for (const name of document.currentScript.dataset.load?.split(" ") ?? []) {
  const link = document.createElement("link");
  // Not "modulepreload": Firefox remembers one that was cut off, and the page then stays broken when the visitor comes back to it.
  link.rel = "preload";
  link.as = "script";
  link.crossOrigin = "anonymous";
  link.href = `/js/${name}.js`;
  document.head.append(link);
}
// The soft change from one page of the site to the next. A page takes part only while it holds this rule, so it is added
// for a press on a link (js/main.js) and taken back after it. Back and Forward change at once.
let soft = null, later = 0;
globalThis.soften = (on, after = 0) => {
  clearTimeout(later);
  if (after) { later = setTimeout(() => globalThis.soften(on), after); return; }
  const { graphics, still } = document.documentElement.dataset;
  try {
    if (!soft) { soft = new CSSStyleSheet(); soft.insertRule("@view-transition { navigation: auto; }"); }
    const wanted = on && graphics !== "performance" && still === undefined && !matchMedia("(prefers-reduced-motion: reduce)").matches;
    document.adoptedStyleSheets = [...document.adoptedStyleSheets.filter((sheet) => sheet !== soft), ...(wanted ? [soft] : [])];
  } catch { /* A browser without it changes the page as usual. */ }
};
// A browser may drop the effect, for example in a tab that is not seen. The page is there all the same, so that is no error.
for (const name of ["pageswap", "pagereveal"]) addEventListener(name, ({ viewTransition: way }) => { for (const step of [way?.ready, way?.finished, way?.updateCallbackDone]) step?.catch(() => {}); });
if (document.referrer.startsWith(location.origin) && (performance.getEntriesByType("navigation")[0]?.type ?? "navigate") === "navigate") {
  globalThis.soften(true);
  addEventListener("load", () => globalThis.soften(false, 800), { once: true }); // The change itself can begin after this event, and it ends when the rule goes.
}

// Browsers keep script files for some minutes, so right after a release a page can get old files next to new ones and
// fail. This gets every script of the page again past the browser's cache, then loads the page again. It happens by
// itself once for each visit of a page (the mark is in history.state, not in storage), and again when asked to.
// Returns false when nothing was done.
globalThis.freshScripts = async (asked = false) => {
  if (!asked && history.state?.fresh) return false;
  const scripts = performance.getEntriesByType("resource").map(({ name }) => name).filter((name) => name.startsWith(`${location.origin}/js/`));
  try {
    await Promise.all([...new Set(scripts)].map((url) => fetch(url, { cache: "reload" })));
  } catch {
    return false; // No connection: old files are not the problem.
  }
  history.replaceState({ ...history.state, fresh: true }, "");
  location.reload();
  return true;
};
// When main.js or a file that it imports cannot start, main.js cannot react. It takes this away once it runs.
// A file that did not arrive does not come here: that is an event of the script element, not of the window.
// Safari names no file when an import is missing. A browser extension names its own file.
// A page that is on its way to the other language is not repaired: loading it again would cancel the way there.
globalThis.onScriptFailure = ({ filename, message }) => { if (globalThis.leaving || /Importing a module script failed/.test(message)) return; if (!filename || filename.startsWith(`${location.origin}/js/`)) globalThis.freshScripts(); };
addEventListener("error", globalThis.onScriptFailure);
