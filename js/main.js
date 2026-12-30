// Starts the parts every page shares, then the page's own script.
import { onListChange, readList } from "./saved.js";
import { initSuggest } from "./suggest.js";
import { $, failure } from "./ui.js";

const theme = $("#theme");
const paintTheme = () => theme.setAttribute("aria-pressed", String(document.documentElement.dataset.theme === "dark"));
theme.addEventListener("click", () => {
  const next = document.documentElement.dataset.theme === "dark" ? "light" : "dark";
  document.documentElement.dataset.theme = next;
  try { localStorage.setItem("ezpc-theme", next); } catch { /* The choice lasts for this page only. */ }
  paintTheme();
});
paintTheme();

const menu = $("#menu");
menu.addEventListener("keydown", (event) => {
  if (event.key !== "Escape" || !menu.open) return;
  menu.open = false;
  $("summary", menu).focus();
});
document.addEventListener("click", (event) => { if (menu.open && !menu.contains(event.target)) menu.open = false; });

const paintCounts = () => {
  for (const name of ["compare", "saved"]) {
    const count = readList(name).length;
    const badge = $(`#count-${name}`);
    badge.textContent = count || "";
    badge.hidden = !count;
  }
};
onListChange(paintCounts);
paintCounts();
initSuggest();

const PAGES = { home: "home", category: "category", product: "product", compare: "compare", saved: "saved", builder: "builder", recommend: "recommend", upgrade: "upgrade", search: "search", moved: "moved" };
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
      root.removeAttribute("aria-busy");
      failure(root, () => location.reload());
    }
  };
  start();
}
