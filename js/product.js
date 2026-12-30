import { loadStore } from "./data.js";
import { h } from "./dom.js";
import { categoryIcon, costBreakdown, initChrome, offerPriceText, showLoadError } from "./ui.js";
import { safeHttpsUrl } from "./urls.js";

const LABELS = {
  socket: "Socket", family: "Family", tdpW: "Listed power (W)", powerW: "Listed power (W)", memoryType: "Memory type", chipset: "Chipset", formFactor: "Form factor",
  capacityGb: "Capacity (GB)", modules: "Modules", speedMts: "Speed (MT/s)", vramGb: "Video memory (GB)", wattageW: "Rating (W)", atxSpec: "ATX specification",
  motherboardFormFactors: "Motherboard sizes listed", placement: "Placement", interface: "Interface", m2Size: "M.2 size", capacityTb: "Capacity (TB)",
};

function notFound(target) {
  document.title = "Product not found | EZPC";
  target.replaceChildren(
    h("div", { class: "empty-state" }, h("h1", {}, "Product not found"), h("p", {}, "This address does not match a product in the EZPC catalog."), h("a", { class: "button primary", href: "index.html#catalog" }, "Browse the catalog")),
  );
}

function specTable(product) {
  const rows = Object.entries(product.specs);
  if (!rows.length) return h("p", {}, "No structured specifications are recorded for this product.");
  return h(
    "table",
    { class: "spec-table" },
    h("caption", {}, "Specifications"),
    h("thead", {}, h("tr", {}, h("th", { scope: "col" }, "Item"), h("th", { scope: "col" }, "Value"), h("th", { scope: "col" }, "Status"))),
    h("tbody", {}, rows.map(([key, spec]) => h("tr", {}, h("th", { scope: "row" }, LABELS[key] ?? key), h("td", {}, [spec.value].flat().join(", ")), h("td", {}, spec.verifiedOn ? `Checked ${spec.verifiedOn}` : "Not verified")))),
  );
}

function render(target, product, rules) {
  document.title = `${product.name} | EZPC`;
  const official = safeHttpsUrl(product.manufacturerUrl ?? "");
  target.replaceChildren(
    h("a", { class: "back-link", href: "index.html#catalog" }, "Back to catalog"),
    h(
      "div",
      { class: "product-detail-grid" },
      h("div", { class: "product-media" }, categoryIcon(product.category), h("p", { class: "media-note" }, "Category drawing. Product photos are not shown until usage rights are confirmed.")),
      h(
        "article",
        { class: "product-info-panel" },
        h("p", { class: "eyebrow" }, product.category),
        h("h1", {}, product.name),
        h("p", { class: "hero-copy" }, product.summary),
        product.description && h("section", { class: "product-overview" }, h("h2", { class: "eyebrow" }, "General information"), h("p", {}, product.description), h("p", { class: "fine-print" }, "Written by EZPC in June 2026 and not checked against the manufacturer.")),
        official && h("p", {}, h("a", { class: "text-link", href: official, target: "_blank", rel: "noopener noreferrer external" }, `Manufacturer page (${new URL(official).hostname}, opens in a new tab)`)),
      ),
    ),
    h("section", { class: "retailer-table-wrap" }, specTable(product)),
    h(
      "section",
      { class: "retailer-table-wrap" },
      h("h2", {}, "Retailer pages"),
      h("p", {}, "The retailer sells the product, sets the price and handles delivery and warranty. EZPC does not sell products."),
      product.offers.length
        ? h("ul", { class: "retailer-table" }, product.offers.map((offer) => h("li", {}, h("a", { class: "retailer-row", href: offer.url, target: "_blank", rel: "noopener noreferrer external" }, h("span", {}, offer.retailer.name), h("strong", {}, offerPriceText(offer)), h("em", {}, `${offer.variant ? `${offer.variant}. ` : ""}${offer.retailer.region === "IL" ? "Israeli retailer" : "Ships from abroad; import costs may apply"}${offer.retailer.marketplace ? ". Marketplace: check who the seller is" : ""}. Opens in a new tab.`)), costBreakdown(offer, rules))))
        : h("p", {}, "EZPC has no confirmed retailer link for this exact model."),
    ),
  );
}

initChrome();
const target = document.getElementById("productDetail");
try {
  const { byId, rules } = await loadStore();
  const product = byId.get(new URLSearchParams(location.search).get("id"));
  if (product) render(target, product, rules);
  else notFound(target);
} catch (error) {
  console.error(error);
  showLoadError(target);
}
document.documentElement.dataset.ready = "true";
