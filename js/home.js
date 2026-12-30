import { applyFilters, filterDefinitions, optionsFor } from "./catalog-filters.js";
import { checkBuild } from "./compat.js";
import { loadStore } from "./data.js";
import { h } from "./dom.js";
import { createPicker } from "./picker.js";
import { formatMoney } from "./pricing.js";
import { categoryIcon, initChrome, offerLink, productUrl, showLoadError } from "./ui.js";

const CATEGORY_TEXT = {
  CPU: "Desktop processors by socket and family.",
  GPU: "Graphics cards by exact model.",
  Motherboard: "AM4, AM5, LGA1700 and LGA1851 boards.",
  Memory: "DDR5 kits by capacity and speed.",
  Storage: "Internal drives and portable SSDs.",
  PSU: "Power supplies by rating.",
  Case: "Cases by listed motherboard size.",
  Laptop: "Gaming, creator and everyday laptops.",
  Monitor: "4K, ultrawide, OLED and high-refresh displays.",
};
const BUILDER = ["CPU", "GPU", "Motherboard", "Memory", "Storage", "PSU", "Case"];
const PAGE = 9;
const $ = (id) => document.getElementById(id);

function specText(product) {
  const { socket, memoryType, formFactor, wattageW, powerW, tdpW } = product.specs;
  return [socket?.value, memoryType?.value, formFactor?.value, wattageW && `${wattageW.value} W`, powerW && `${powerW.value} W listed power`, tdpW && `${tdpW.value} W listed power`].filter(Boolean).join(" · ");
}

function productCard(product) {
  return h(
    "article",
    { class: "product-card" },
    h(
      "div",
      { class: "product-card-head" },
      h("div", { class: "product-image" }, categoryIcon(product.category, "part-thumb")),
      h("div", { class: "product-head-copy" }, h("div", { class: "product-top" }, h("span", { class: "category-pill" }, product.category)), h("h3", {}, h("a", { href: productUrl(product) }, product.name))),
    ),
    h("p", {}, product.summary),
    specText(product) && h("div", { class: "specs" }, specText(product)),
    product.offers.length ? h("div", { class: "seller-row" }, product.offers.map((offer) => offerLink(offer, product))) : h("p", {}, "No confirmed retailer link."),
  );
}

function renderFeatured(products) {
  const picks = BUILDER.slice(0, 6).map((category) => products.find((product) => product.category === category && product.offers.length));
  $("heroMarket").replaceChildren(
    ...picks.filter(Boolean).map((product) => h("a", { class: "hero-part", href: productUrl(product) }, categoryIcon(product.category), h("span", {}, product.category), h("strong", {}, product.name), h("em", {}, "View details"))),
  );
}

function initCatalog(products) {
  const state = { category: "All", sort: "featured", filters: {}, shown: PAGE };
  const categories = [...new Set(products.map((product) => product.category))];
  const categorySelect = $("categoryFilter");
  categorySelect.replaceChildren(...["All", ...categories].map((category) => h("option", { value: category }, category)));

  const render = () => {
    const found = applyFilters(products, state.category, state.filters);
    if (state.sort === "name") found.sort((a, b) => a.name.localeCompare(b.name));
    const visible = found.slice(0, state.shown);
    $("resultCount").textContent = found.length ? `Showing ${visible.length} of ${found.length} parts` : "No matching parts";
    $("productGrid").replaceChildren(...(visible.length ? visible.map(productCard) : [h("div", { class: "empty-state" }, h("strong", {}, "No matching parts"), h("span", {}, "Clear a filter to see more."))]));
    const remaining = found.length - visible.length;
    $("loadMoreWrap").replaceChildren(
      ...(remaining > 0
        ? [h("button", { class: "load-more", type: "button", onclick: () => {
            const first = visible.length;
            state.shown += PAGE;
            render();
            $("productGrid").children[first]?.querySelector("h3 a").focus();
          } }, h("span", { class: "load-more-label" }, `Load ${Math.min(PAGE, remaining)} more`), h("span", { class: "load-more-meta" }, `${remaining} remaining`))]
        : []),
    );
  };
  const renderFilters = (focusKey) => {
    const fields = filterDefinitions(state.category).map((definition) => {
      const options = optionsFor(products, state.category, state.filters, definition);
      const select = h("select", { id: `filter-${definition.key}`, onchange: (event) => {
        state.filters[definition.key] = event.target.value;
        state.shown = PAGE;
        renderFilters(definition.key);
        render();
      } }, h("option", { value: "" }, "Any"), options.map((option) => h("option", { value: option }, option)));
      select.value = state.filters[definition.key] ?? "";
      return h("label", { class: "filter-field" }, h("span", {}, definition.label), select);
    });
    $("filterPanel").replaceChildren(h("div", { class: "filter-grid" }, fields));
    if (focusKey) $(`filter-${focusKey}`)?.focus();
  };
  const setCategory = (category) => {
    Object.assign(state, { category, filters: {}, shown: PAGE });
    categorySelect.value = category;
    renderFilters();
    render();
  };

  categorySelect.addEventListener("change", () => setCategory(categorySelect.value));
  $("sortFilter").addEventListener("change", (event) => {
    state.sort = event.target.value;
    render();
  });
  $("clearFilters").addEventListener("click", () => {
    state.filters = {};
    state.shown = PAGE;
    renderFilters();
    render();
  });
  $("categoryGrid").replaceChildren(
    ...categories.map((category) => {
      const count = products.filter((product) => product.category === category).length;
      return h("a", { class: "category-card", href: "#catalog", onclick: () => setCategory(category) }, h("h3", {}, category), h("p", {}, CATEGORY_TEXT[category] ?? ""), h("strong", {}, `${count} models`));
    }),
  );
  setCategory("All");
}

const STATUS = {
  incompatible: ["warn", "Conflict found. These parts do not work together."],
  incomplete: ["", "Build not complete."],
  "not-verified": ["", "No conflict found, but this build is not fully verified."],
  compatible: ["ok", "All checks passed against manufacturer data."],
};
const CHECK_TEXT = { compatible: "Compatible", incompatible: "Not compatible", unverified: "Not verified", missing: "Missing information" };

function initBuilder(store) {
  const selection = {};
  const update = () => {
    const parts = Object.fromEntries(Object.entries(selection).filter(([, id]) => id).map(([category, id]) => [category, store.byId.get(id)]));
    const chosen = Object.values(parts);
    const result = checkBuild(parts);
    const [style, headline] = STATUS[result.status];
    $("compatibility").className = `compatibility ${style}`.trim();
    $("compatibility").textContent = chosen.length ? `${headline}${result.unselected.length ? ` Still to choose: ${result.unselected.join(", ")}.` : ""}` : "Choose parts to run the checks.";
    const order = ["incompatible", "missing", "unverified", "compatible"];
    $("checkList").replaceChildren(
      ...[...result.checks].sort((a, b) => order.indexOf(a.status) - order.indexOf(b.status)).map((check) => h("li", { class: `check check-${check.status}` }, h("strong", {}, `${CHECK_TEXT[check.status]}: ${check.label}`), h("span", {}, check.message))),
    );

    const fresh = chosen.map((part) => part.offers.filter((offer) => offer.price.state === "fresh" && offer.price.availability === "in-stock"));
    const currencies = [...new Set(fresh.flat().map((offer) => offer.price.currency))];
    const total = $("buildTotal");
    const note = $("buildTotalNote");
    if (!chosen.length) {
      total.textContent = "—";
      note.textContent = "Nothing selected yet.";
    } else if (currencies.length === 1 && fresh.every((offers) => offers.length)) {
      const sum = fresh.reduce((acc, offers) => acc + Math.min(...offers.map((offer) => offer.price.price)), 0);
      total.textContent = formatMoney(sum, currencies[0]);
      note.textContent = "Product prices only. Shipping, VAT and import costs are not included.";
    } else {
      total.textContent = "Not available";
      note.textContent = "EZPC has no current price for every part. See prices at the retailers.";
    }
    $("builderLinks").replaceChildren(...chosen.filter((part) => part.offers.length).map((part) => h("li", {}, h("span", { class: "seller-link-category" }, part.name), part.offers.map((offer) => offerLink(offer, part)))));
  };

  $("builderSlots").replaceChildren(
    ...BUILDER.map((category) => {
      // External drives stay in the catalog but are not build parts.
      const products = store.products.filter((product) => product.category === category && product.specs.placement?.value !== "external");
      const picker = createPicker({ category, products, onChange: (id) => {
        selection[category] = id;
        update();
      } });
      return h("div", { class: "slot" }, h("span", { class: "slot-label", id: picker.labelId }, category === "GPU" ? "GPU (optional)" : category), picker.root);
    }),
  );
  update();
}

initChrome();
try {
  const store = await loadStore();
  renderFeatured(store.products);
  initCatalog(store.products);
  initBuilder(store);
} catch (error) {
  console.error(error);
  showLoadError($("productGrid"));
  $("builderSlots").replaceChildren(h("p", {}, "The builder is unavailable because the catalog could not be loaded."));
}
document.documentElement.dataset.ready = "true";
