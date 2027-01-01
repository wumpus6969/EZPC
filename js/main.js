// Starts the parts every page shares, then the page's own script.
import { onListChange, readList } from "./saved.js";
import { initGraphics, still } from "./graphics.js";
import { initMenu } from "./menu.js";
import { gates, swap } from "./motion.js";
import { initSuggest } from "./suggest.js";
import { LANG, t } from "./i18n.js";
import { h } from "./dom.js";
import { $, button, failure } from "./ui.js";

if (globalThis.leaving) await new Promise(() => {}); // theme.js already sent the visitor to the other language, and this page is not complete.

const theme = $("#theme");
const paintTheme = () => theme.setAttribute("aria-pressed", String(document.documentElement.dataset.theme === "dark"));
theme.addEventListener("click", () => {
  const next = document.documentElement.dataset.theme === "dark" ? "light" : "dark";
  try { localStorage.setItem("ezpc-theme", next); } catch { /* The choice lasts for this page only. */ }
  swap(() => {
    document.documentElement.dataset.theme = next;
    document.querySelector("meta[name=theme-color]")?.setAttribute("content", next === "dark" ? "#080c12" : "#f8fafc");
    paintTheme();
  });
});
paintTheme();

// The logo answers a press. On the home page it goes back to the top; from another page the home page opens at once, and the gates open there.
const logo = $(".top .brand");
logo.addEventListener("click", (event) => {
  if (event.button || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
  gates(logo);
  if (logo.pathname !== location.pathname) return;
  event.preventDefault();
  scrollTo({ top: 0, behavior: still() ? "instant" : "smooth" });
});
if (logo.pathname === location.pathname && document.referrer.startsWith(`${location.origin}/`) && performance.getEntriesByType("navigation")[0]?.type === "navigate") gates(logo);

// The language link leads to the same page, with the same product, filters or build.
const keepLang = (lang) => { try { localStorage.setItem("ezpc-lang", lang); } catch { /* The address holds the language. */ } };
const lang = $("#lang");
lang.addEventListener("click", () => {
  keepLang(lang.lang);
  lang.href = `${new URL(lang.href).pathname}${location.search}`;
});
// Offered once, and only when the browser asks for the other language. Nothing switches by itself.
let chosen = LANG;
try { chosen = localStorage.getItem("ezpc-lang"); } catch { /* No offer without storage: it would return on every page. */ }
const wanted = (navigator.languages ?? [navigator.language]).map((code) => code.slice(0, 2)).find((code) => ["he", "iw", "en"].includes(code));
if (!chosen && wanted && (wanted === "iw" ? "he" : wanted) !== LANG) {
  const target = lang.lang;
  // These strings are written in the other language, for the person who reads it.
  const bar = h("section", { class: "lang-offer", "aria-label": t("lang.switch"), lang: target, dir: target === "he" ? "rtl" : "ltr" },
    h("p", {}, t("lang.offer")), h("a", { class: "button primary", href: `${new URL(lang.href).pathname}${location.search}`, onclick: () => keepLang(target) }, t("lang.offer.yes")), button(t("lang.offer.no"), () => { keepLang(LANG); bar.remove(); }));
  document.body.append(bar);
}

// A plain step to another page of the site changes softly (js/theme.js).
addEventListener("click", (event) => {
  const way = event.target.closest?.("a[href]");
  if (!way || event.defaultPrevented || event.button || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || way.target || way.origin !== location.origin || way.pathname === location.pathname) return;
  globalThis.soften?.(true);
});
addEventListener("pageshow", (event) => { if (event.persisted) globalThis.soften?.(false); });

initMenu();
initGraphics();

const paintCounts = () => {
  for (const name of ["compare", "saved"]) {
    const count = readList(name).length;
    for (const badge of document.querySelectorAll(`[data-count="${name}"]`)) {
      badge.textContent = count || "";
      badge.hidden = !count;
    }
  }
};
onListChange(paintCounts);
paintCounts();
initSuggest();

const PAGES = { home: "home", category: "category", product: "product", compare: "compare", saved: "saved", builder: "builder", recommend: "recommend", upgrade: "upgrade", search: "search", assistant: "assistant", moved: "moved", contact: "contact" };
const page = PAGES[document.body.dataset.page];
if (page) {
  const root = $("#app");
  const start = async () => {
    try {
      const { default: run } = await import(`./pages/${page}.js`);
      await run(root, document.body.dataset);
      root.removeAttribute("aria-busy");
    } catch (error) {
      console.error(error);
      // A file that did not arrive is no sign of old scripts. It also happens when the visitor leaves before the page is
      // ready, and loading again would then bring them back. theme.js can itself be an older file, without this function.
      const connection = error.connection || /dynamically imported module|Importing a module script failed/.test(error.message);
      if (!connection && await globalThis.freshScripts?.()) return;
      root.removeAttribute("aria-busy");
      failure(root, async () => { if (!await globalThis.freshScripts?.(true)) location.reload(); });
    }
  };
  start();
}
removeEventListener("error", globalThis.onScriptFailure);
