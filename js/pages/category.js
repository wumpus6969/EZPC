import { CATEGORIES, VIEWS } from "../categories.js";
import { h } from "../dom.js";
import { apply, facets, PAGE_SIZE, readState, sortProducts, writeState } from "../filters.js";
import { formatOne } from "../format.js";
import { plural, t } from "../i18n.js";
import { bestOffer } from "../pricing.js";
import { search } from "../search.js";
import { loadCategories } from "../store.js";
import { specValue, verifiedShare } from "../store-core.js";
import { button, card, emptyState, field, link, select } from "../ui.js";

export default async function category(root, { category: name, view }) {
  const definition = CATEGORIES[name];
  const fixed = VIEWS[view]?.fixed ?? {};
  const { products: all, rules, retailers } = await loadCategories([name]);
  const share = (product) => { const { verified, total } = verifiedShare(product); return total ? verified / total : 0; };
  const products = all.filter((product) => Object.entries(fixed).every(([key, value]) => specValue(product, key) === value)).sort((a, b) => share(b) - share(a));
  const priceOf = (product) => bestOffer(product, rules)?.cost.ils ?? null;
  const anyPrice = products.some((product) => priceOf(product) !== null);
  for (const product of products) Object.assign(product, { text: `${product.manufacturer} ${product.name} ${product.mpn ?? ""} ${product.gtin ?? ""}` });
  const find = (list, query) => search(list, query);
  let state = readState(new URLSearchParams(location.search), definition);

  const status = h("p", { class: "count", role: "status" });
  const grid = h("div", { class: "grid" });
  const pager = h("nav", { class: "pager", "aria-label": t("page.nav") });
  const panel = h("form", { class: "filters", id: "filters", onsubmit: (event) => event.preventDefault() });
  const opener = button(t("filter.show"), () => { const open = panel.classList.toggle("open"); opener.setAttribute("aria-expanded", String(open)); }, { class: "button filter-open", "aria-expanded": "false", "aria-controls": "filters" });

  const commit = (patch, { keepPage = false, replace = false } = {}) => {
    state = { ...state, ...patch, page: keepPage ? patch.page ?? state.page : 1 };
    const query = writeState(state).toString();
    history[replace ? "replaceState" : "pushState"](null, "", query ? `?${query}` : location.pathname);
    paint();
  };
  const choose = (key, value, on) => commit({ values: { ...state.values, [key]: on ? [...state.values[key], value] : state.values[key].filter((item) => item !== value) } });

  const label = (key, value) => (key === "brand" || key === "modelName" ? value : key === "store" ? retailers.find((item) => item.id === value).name : formatOne(key, value === "true" ? true : value === "false" ? false : value));
  const groupName = (key) => (["brand", "store", "modelName"].includes(key) ? t(`filter.${key}`) : t(`spec.${key}`));

  // Rebuilding the panel must not lose the keyboard position.
  function paintFilters() {
    const focused = panel.contains(document.activeElement) ? document.activeElement.id : null;
    const open = new Set([...panel.querySelectorAll("details[open]")].map((item) => item.dataset.key));
    const first = !panel.childElementCount;
    const groups = facets(products, state, definition, find).map((group, index) => {
      if (group.type === "enum") {
        const used = state.values[group.key].length > 0;
        return h("details", { "data-key": group.key, open: first ? index < 2 || used : open.has(group.key) }, h("summary", {}, groupName(group.key)), h("fieldset", {}, h("legend", { class: "sr" }, groupName(group.key)), ...group.options.map(({ value, count }, option) => {
          const id = `c-${group.key}-${option}`;
          const checked = state.values[group.key].includes(value);
          return h("div", { class: "check" }, h("input", { type: "checkbox", id, checked, disabled: !count && !checked, onchange: (event) => choose(group.key, value, event.target.checked) }), h("label", { for: id }, h("bdi", {}, label(group.key, value)), h("span", { class: "muted" }, ` (${count})`)));
        })));
      }
      return field(t(`filter.${group.type}`, { label: groupName(group.key) }), select([["", t("filter.any")], ...group.steps.map((step) => [step, formatOne(group.key, step)])], state.limits[group.key], { id: `r-${group.key}`, onchange: (event) => commit({ limits: { ...state.limits, [group.key]: Number(event.target.value) || null } }) }));
    });
    const flag = (key) => h("div", { class: "check" }, h("input", { type: "checkbox", id: `flag-${key}`, checked: state[key], onchange: (event) => commit({ [key]: event.target.checked }) }), h("label", { for: `flag-${key}` }, t(`filter.${key}`)));
    panel.replaceChildren(
      h("h2", { class: "sr" }, t("filter.title")),
      field(t("filter.search"), h("input", { type: "search", id: "filter-q", value: state.q, autocomplete: "off", oninput: (event) => commit({ q: event.target.value }, { replace: true }) })),
      field(t("sort.label"), select([["", t("sort.default")], ["name", t("sort.name")], ...(definition.sort ? [["spec", t("sort.spec", { label: t(`spec.${definition.sort}`) })]] : []), ...(anyPrice ? [["price-asc", t("sort.price-asc")], ["price-desc", t("sort.price-desc")]] : [])], state.sort, { id: "sort", onchange: (event) => commit({ sort: event.target.value }) })),
      ...(products.some((product) => share(product) > 0) ? [flag("verified")] : []), ...(anyPrice ? [flag("priced")] : []),
      ...groups,
      button(t("filter.clear"), clear, { id: "clear-filters" }));
    if (focused) document.getElementById(focused)?.focus();
  }
  const clear = () => commit({ q: "", sort: "", verified: false, priced: false, values: Object.fromEntries(Object.keys(state.values).map((key) => [key, []])), limits: {} });

  function paintResults() {
    const found = apply(products, state, definition, { searchFn: find });
    const list = state.q && !state.sort ? found : sortProducts(found, state.sort, definition, priceOf);
    const pages = Math.max(1, Math.ceil(list.length / PAGE_SIZE));
    const page = Math.min(state.page, pages);
    status.textContent = plural("filter.count", list.length);
    grid.replaceChildren(...(list.length ? list.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE).map((product) => card(product, rules, { heading: "h2" })) : [emptyState(t("filter.none.title"), t("filter.none.text"), button(t("filter.clear"), clear))]));
    const go = (target) => (event) => { event.preventDefault(); commit({ page: target }, { keepPage: true }); status.scrollIntoView(); status.focus({ preventScroll: true }); };
    const href = (target) => `?${writeState({ ...state, page: target })}`;
    pager.hidden = pages < 2;
    pager.replaceChildren(...[page > 1 && link(t("page.previous"), href(page - 1), { rel: "prev", onclick: go(page - 1) }), h("span", {}, t("page.status", { page, pages })), page < pages && link(t("page.next"), href(page + 1), { rel: "next", onclick: go(page + 1) })].filter(Boolean));
  }
  const paint = () => { paintFilters(); paintResults(); };
  status.tabIndex = -1;
  addEventListener("popstate", () => { state = readState(new URLSearchParams(location.search), definition); panel.replaceChildren(); paint(); });
  root.replaceChildren(h("div", { class: "catalog" }, h("div", { class: "catalog-side" }, opener, panel), h("div", { class: "catalog-main" }, status, grid, pager)));
  paint();
}
