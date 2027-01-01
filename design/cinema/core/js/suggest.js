// Search suggestions under the header field: an ARIA combobox. Without it the form still opens /search/.
import { h } from "./dom.js";
import { t } from "./i18n.js";
import { indexEntries, search } from "./search.js";
import { loadIndex } from "./store.js";
import { catName, ltr, productUrl } from "./ui.js";

export function initSuggest() {
  const input = document.querySelector("#q");
  const list = document.querySelector("#suggestions");
  let entries = null;
  let active = -1;
  const load = async () => (entries ??= indexEntries(await loadIndex()));
  const close = () => {
    list.hidden = true;
    active = -1;
    input.setAttribute("aria-expanded", "false");
    input.removeAttribute("aria-activedescendant");
  };
  const mark = (next) => {
    const options = [...list.children];
    if (!options.length) return;
    active = (next + options.length) % options.length;
    options.forEach((option, index) => option.setAttribute("aria-selected", String(index === active)));
    input.setAttribute("aria-activedescendant", options[active].id);
    options[active].scrollIntoView({ block: "nearest" });
  };
  const open = (href) => { location.href = href; };
  input.addEventListener("focus", () => load().catch(() => {}), { once: true });
  input.addEventListener("input", async () => {
    const query = input.value.trim();
    if (query.length < 2) return close();
    try { await load(); } catch { return; }
    if (input.value.trim() !== query) return;
    const found = search(entries, query, 6);
    if (!found.length) return close();
    list.replaceChildren(...found.map((entry, index) => h("li", { id: `s-${index}`, role: "option", "aria-selected": "false", "data-href": productUrl(entry.id, entry.category), onpointerdown: (event) => { event.preventDefault(); open(productUrl(entry.id, entry.category)); } }, ltr(entry.name), h("span", {}, catName(entry.category)))));
    list.hidden = false;
    active = -1;
    input.setAttribute("aria-expanded", "true");
    input.removeAttribute("aria-activedescendant");
  });
  input.addEventListener("keydown", (event) => {
    if (list.hidden) return;
    if (event.key === "ArrowDown") { event.preventDefault(); mark(active + 1); }
    else if (event.key === "ArrowUp") { event.preventDefault(); mark(active < 0 ? -1 : active - 1); }
    else if (event.key === "Escape") { event.preventDefault(); close(); }
    else if (event.key === "Enter" && active >= 0) { event.preventDefault(); open(list.children[active].dataset.href); }
  });
  input.addEventListener("blur", close);
  list.setAttribute("aria-label", t("search.suggestions"));
}
