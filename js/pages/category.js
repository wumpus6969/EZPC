import { filtersOf, VIEWS } from "../categories.js";
import { h } from "../dom.js";
import { cleared, filterChips, filterGroups, valueLabel, withLimit, withValue } from "../filter-panel.js";
import { inStock, apply, facets, PAGE_SIZE, readState, sortProducts, writeState } from "../filters.js";
import { formatDateTime, plural, t } from "../i18n.js";
import { settle } from "../motion.js";
import { bestOffer, seenOffer } from "../pricing.js";
import { search } from "../search.js";
import { loadCategories } from "../store.js";
import { groupVersions, specValue, verifiedShare } from "../store-core.js";
import { button, card, emptyState, field, link, select } from "../ui.js";

export default async function category(root, { category: name, view }) {
  const definition = filtersOf(name);
  const fixed = VIEWS[view]?.fixed ?? {};
  const { products: loaded, rules, retailers } = await loadCategories([name]);
  const inView = loaded.filter((product) => Object.entries(fixed).every(([key, value]) => specValue(product, key) === value));
  const priceOf = (product) => bestOffer(product, rules)?.price ?? null;
  const share = (product) => { const { verified, total } = verifiedShare(product); return total ? verified / total : 0; };
  // Suggested order: products more shops sell, then those with more known facts.
  const weight = (product) => (bestOffer(product, rules)?.retailers ?? 0) * 100 + Object.keys(product.specs).length;
  const current = inView.filter((product) => priceOf(product) !== null).sort((a, b) => weight(b) - weight(a));
  const old = current.length ? [] : inView.filter((product) => seenOffer(product));
  const newest = Math.max(0, ...inView.flatMap((product) => product.offers.map((offer) => Date.parse(offer.price.fetchedAt) || 0)));
  for (const product of inView) product.text = `${product.manufacturer} ${product.name} ${product.mpn ?? ""} ${product.gtin ?? ""}`;
  const find = (list, query) => search(list, query);
  let state = readState(new URLSearchParams(location.search), definition);
  const pool = () => (state.seen && !current.length ? old : current);

  const status = h("p", { class: "count", role: "status", tabindex: "-1" });
  const active = h("ul", { class: "active-filters", "aria-label": t("filter.active") });
  const grid = h("div", { class: "grid" });
  const pager = h("nav", { class: "pager", "aria-label": t("page.nav") });
  const panel = h("form", { class: "filters", id: "filters", onsubmit: (event) => event.preventDefault() });
  const fold = (open) => { panel.classList.toggle("open", open); opener.setAttribute("aria-expanded", String(open)); };
  const opener = button(t("filter.title"), () => fold(!panel.classList.contains("open")), { class: "button filter-open", "aria-expanded": "false", "aria-controls": "filters" });
  const sorter = h("div", { class: "field inline sorter" });

  const commit = (patch, { keepPage = false, replace = false } = {}) => {
    state = { ...state, ...patch, page: keepPage ? patch.page ?? state.page : 1 };
    const query = writeState(state).toString();
    history[replace ? "replaceState" : "pushState"](null, "", query ? `?${query}` : location.pathname);
    paint();
    settle(grid);
  };
  const onValue = (key, value, on) => commit(withValue(state, key, value, on));
  const onLimit = (key, limit) => commit(withLimit(state, key, limit));
  const clear = () => commit(cleared(state));
  const label = valueLabel(retailers);

  // Rebuilding the panel must not lose the keyboard position.
  function paintFilters() {
    const focused = root.contains(document.activeElement) ? document.activeElement.id : null;
    const open = new Set([...panel.querySelectorAll("details[open]")].map((item) => item.dataset.key));
    const first = !panel.childElementCount;
    const groups = filterGroups(facets(pool(), state, definition, find, priceOf), state, { label, isOpen: (key, index, used) => (first ? index < 2 || used : open.has(key)), onValue, onLimit });
    const price = (key) => h("input", { type: "number", inputmode: "numeric", min: "1", max: "999999", id: `price-${key}`, value: state[key] ?? "", "aria-label": t(`filter.price.${key}`), placeholder: t(`filter.price.${key}`), onchange: (event) => { const amount = Math.round(Number(event.target.value)); commit({ [key]: amount > 0 && amount < 1_000_000 ? amount : null }); } });
    panel.replaceChildren(
      h("h2", { class: "sr" }, t("filter.title")),
      field(t("filter.search"), h("input", { type: "search", id: "filter-q", value: state.q, autocomplete: "off", oninput: (event) => commit({ q: event.target.value }, { replace: true }) })),
      ...(current.length ? [h("fieldset", { class: "price-range" }, h("legend", {}, t("filter.price")), price("min"), price("max"))] : []),
      ...groups,
      ...(pool().some((product) => !inStock(product)) ? [h("div", { class: "check" }, h("input", { type: "checkbox", id: "flag-stock", checked: state.stock, onchange: (event) => commit({ stock: event.target.checked }) }), h("label", { for: "flag-stock" }, t("filter.stock")))] : []),
      ...(pool().some((product) => share(product) > 0) ? [h("div", { class: "check" }, h("input", { type: "checkbox", id: "flag-verified", checked: state.verified, onchange: (event) => commit({ verified: event.target.checked }) }), h("label", { for: "flag-verified" }, t("filter.verified")))] : []),
      h("div", { class: "filter-end" }, button(t("filter.clear"), clear, { id: "clear-filters" }), button(t("filter.done"), () => { fold(false); status.scrollIntoView(); status.focus({ preventScroll: true }); }, { id: "filter-done", class: "button primary" })));
    sorter.replaceChildren(h("label", { for: "sort" }, t("sort.label")), select([["", t("sort.default")], ...(current.length ? [["price-asc", t("sort.price-asc")], ["price-desc", t("sort.price-desc")]] : []), ...(definition.sort ? [["spec", t("sort.spec", { label: t(`spec.${definition.sort}`) })]] : []), ["name", t("sort.name")]], state.sort, { id: "sort", onchange: (event) => commit({ sort: event.target.value }) }));
    if (focused) document.getElementById(focused)?.focus();
  }

  function paintActive() {
    const chips = filterChips(state, definition, { label, focus: () => status.focus({ preventScroll: true }), onValue, onLimit, commit });
    opener.textContent = chips.length ? `${t("filter.title")} (${chips.length})` : t("filter.title");
    active.hidden = !chips.length;
    active.replaceChildren(...chips);
  }

  function paintResults() {
    if (!pool().length) {
      status.textContent = "";
      pager.hidden = true;
      const waiting = old.length > 0;
      grid.replaceChildren(waiting
        ? emptyState(t("stale.title"), t("stale.text", { time: formatDateTime(newest) }), button(t("stale.show"), () => commit({ seen: true })))
        : emptyState(t("filter.none.title"), t("search.empty.text"), link(t("nav.home"), "/")));
      return;
    }
    const found = apply(pool(), state, definition, { searchFn: find, priceOf });
    const grouped = sortProducts(groupVersions(found, priceOf), state.sort, definition, priceOf);
    const pages = Math.max(1, Math.ceil(grouped.length / PAGE_SIZE));
    const page = Math.min(state.page, pages);
    status.textContent = plural("filter.count", grouped.length);
    const done = panel.querySelector("#filter-done");
    if (done) done.textContent = t("filter.done.count", { results: status.textContent });
    grid.replaceChildren(...(grouped.length ? grouped.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE).map((product) => card(product, rules, { heading: "h2" })) : [emptyState(t("filter.none.title"), t("filter.none.text"), button(t("filter.clear"), clear))]));
    const go = (target) => (event) => { event.preventDefault(); commit({ page: target }, { keepPage: true }); status.scrollIntoView(); status.focus({ preventScroll: true }); };
    const href = (target) => `?${writeState({ ...state, page: target })}`;
    pager.hidden = pages < 2;
    pager.replaceChildren(...[page > 1 && link(t("page.previous"), href(page - 1), { rel: "prev", onclick: go(page - 1) }), h("span", {}, t("page.status", { page, pages })), page < pages && link(t("page.next"), href(page + 1), { rel: "next", onclick: go(page + 1) })].filter(Boolean));
  }
  const note = h("p", { class: "notice" }, t("stale.shown"));
  const paint = () => { note.hidden = !(state.seen && !current.length && old.length); paintFilters(); paintActive(); paintResults(); };
  addEventListener("popstate", () => { state = readState(new URLSearchParams(location.search), definition); panel.replaceChildren(); paint(); });
  root.replaceChildren(h("div", { class: "catalog" }, h("div", { class: "catalog-side" }, opener, panel), h("div", { class: "catalog-main" }, note, h("div", { class: "catalog-bar" }, status, sorter), active, grid, pager)));
  paint();
}
