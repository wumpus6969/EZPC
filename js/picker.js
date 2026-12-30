import { h } from "./dom.js";
import { categoryIcon } from "./ui.js";

// Button that opens a searchable listbox (ARIA combobox pattern).
export function createPicker({ category, products, onChange }) {
  const listId = `list-${category}`;
  const labelId = `label-${category}`;
  let active = 0;
  let value = null;

  const media = h("span", { class: "picker-trigger-media" }, categoryIcon(category, "picker-thumb"));
  const text = h("strong", { id: `value-${category}` }, `Choose ${category}`);
  const trigger = h(
    "button",
    { class: "picker-trigger", type: "button", id: `trigger-${category}`, "aria-haspopup": "listbox", "aria-expanded": "false", "aria-labelledby": `${labelId} value-${category}` },
    media,
    h("span", { class: "picker-trigger-copy" }, text),
    h("span", { class: "picker-caret", "aria-hidden": "true" }),
  );
  const option = (id, title, detail) =>
    h("div", { class: "picker-option", role: "option", id: `option-${category}-${id || "none"}`, "aria-selected": "false", "data-value": id }, h("span", { class: "picker-option-copy" }, h("strong", {}, title), h("span", {}, detail)));
  const options = [option("", `No ${category}`, "Clear this choice"), ...products.map((product) => option(product.id, product.name, product.summary))];
  const list = h("div", { role: "listbox", id: listId, "aria-label": `${category} options`, class: "picker-list" }, options);
  const search = h("input", {
    type: "text", role: "combobox", autocomplete: "off", spellcheck: "false", placeholder: `Search ${category}`,
    "aria-label": `Search ${category}`, "aria-expanded": "true", "aria-controls": listId, "aria-autocomplete": "list",
  });
  const status = h("p", { class: "picker-empty-results", role: "status" });
  const menu = h("div", { class: "picker-menu", hidden: true }, h("div", { class: "picker-search" }, search), list, status);
  const root = h("div", { class: "part-picker" }, trigger, menu);

  const visible = () => options.filter((item) => !item.hidden);
  const setActive = (index) => {
    const items = visible();
    active = Math.max(0, Math.min(index, items.length - 1));
    options.forEach((item) => item.classList.toggle("is-active", item === items[active]));
    search.setAttribute("aria-activedescendant", items[active].id);
    items[active].scrollIntoView({ block: "nearest" });
  };
  const filter = () => {
    const query = search.value.trim().toLowerCase();
    options.forEach((item, index) => {
      item.hidden = index > 0 && !item.textContent.toLowerCase().includes(query);
    });
    const count = visible().length - 1;
    status.textContent = query ? (count ? `${count} result${count === 1 ? "" : "s"}` : "No matching parts") : "";
    setActive(query && count ? 1 : 0);
  };
  const close = (refocus) => {
    if (menu.hidden) return;
    menu.hidden = true;
    root.classList.remove("is-open");
    root.closest(".slot")?.classList.remove("picker-active");
    trigger.setAttribute("aria-expanded", "false");
    if (refocus) trigger.focus();
  };
  const open = () => {
    menu.hidden = false;
    root.classList.add("is-open");
    root.closest(".slot")?.classList.add("picker-active");
    trigger.setAttribute("aria-expanded", "true");
    search.value = "";
    filter();
    setActive(Math.max(0, options.findIndex((item) => item.dataset.value === (value ?? ""))));
    search.focus();
  };
  const choose = (item) => {
    value = item.dataset.value || null;
    options.forEach((other) => other.setAttribute("aria-selected", String(value !== null && other === item)));
    text.textContent = value ? item.querySelector("strong").textContent : `Choose ${category}`;
    close(true);
    onChange(value);
  };

  // Keep focus in the search field so a click on the open trigger closes it once.
  trigger.addEventListener("mousedown", (event) => menu.hidden || event.preventDefault());
  trigger.addEventListener("click", () => (menu.hidden ? open() : close(true)));
  trigger.addEventListener("keydown", (event) => {
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      open();
    }
  });
  search.addEventListener("input", filter);
  search.addEventListener("keydown", (event) => {
    const moves = { ArrowDown: active + 1, ArrowUp: active - 1, PageDown: active + 8, PageUp: active - 8 };
    if (event.key in moves) {
      event.preventDefault();
      setActive(moves[event.key]);
    } else if (event.key === "Enter") {
      event.preventDefault();
      choose(visible()[active]);
    } else if (event.key === "Escape") {
      event.preventDefault();
      close(true);
    }
  });
  list.addEventListener("mousedown", (event) => event.preventDefault());
  list.addEventListener("click", (event) => {
    const item = event.target.closest(".picker-option");
    if (item) choose(item);
  });
  root.addEventListener("focusout", (event) => {
    if (!root.contains(event.relatedTarget)) close(false);
  });
  return { root, labelId };
}
