import { h } from "./dom.js";
import { formatMoney, previousPrice, totalCost } from "./pricing.js";

const ICONS = { CPU: "cpu", GPU: "gpu", Motherboard: "motherboard", Memory: "memory", Storage: "storage", PSU: "psu", Case: "case", Laptop: "laptop", Monitor: "monitor" };

export const productUrl = (product) => `product.html?id=${encodeURIComponent(product.id)}`;

// Category drawing, not a product photo. Decorative: the name is always next to it.
export function categoryIcon(category, className) {
  return h("img", { class: className, src: `assets/icons/${ICONS[category] ?? "cpu"}.svg`, alt: "", width: 64, height: 64, loading: "lazy" });
}

export const formatDate = (iso) => new Intl.DateTimeFormat("en-GB", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Jerusalem" }).format(new Date(iso));

export function offerPriceText(offer) {
  const { state, price, currency, fetchedAt, availability } = offer.price;
  if (state === "none") return "See price at retailer";
  if (availability === "out-of-stock") return `Out of stock when checked, ${formatDate(fetchedAt)}`;
  const amount = formatMoney(price, currency);
  return state === "fresh" ? `${amount}, checked ${formatDate(fetchedAt)}` : `Last known price ${amount}, ${formatDate(fetchedAt)}. May have changed.`;
}

export function offerLink(offer, product, className = "seller-link") {
  return h(
    "a",
    { class: className, href: offer.url, target: "_blank", rel: "noopener noreferrer external" },
    h("span", {}, offer.retailer.name, offer.variant && ` (${offer.variant})`, h("span", { class: "visually-hidden" }, ` page for ${product.name}, opens in a new tab`)),
    h("strong", {}, offerPriceText(offer)),
  );
}

export function costBreakdown(offer, rules) {
  if (offer.price.state !== "fresh") return null;
  const total = totalCost(offer.record, offer.retailer, rules);
  const previous = previousPrice(offer.record);
  return h(
    "div",
    { class: "cost-breakdown" },
    previous && h("p", {}, `Earlier price at ${offer.retailer.name}: ${formatMoney(previous.price, previous.currency)}, seen ${formatDate(previous.observedAt)}.`),
    h("dl", {}, total.lines.map((line) => h("div", {}, h("dt", {}, line.label), h("dd", {}, line.amount === null ? "Unknown" : `${formatMoney(line.amount, total.currency)}${line.status === "estimated" ? " (estimate)" : ""}`)))),
    h("p", {}, `${total.complete ? (total.estimated ? "Estimated total" : "Total") : "Incomplete total, excluding the unknown costs above"}: ${formatMoney(total.subtotal, total.currency)}`),
  );
}

export function initChrome() {
  const root = document.documentElement;
  const toggle = document.querySelector("[data-theme-toggle]");
  const apply = (theme) => {
    root.dataset.theme = theme;
    document.body.dataset.theme = theme;
    if (toggle) {
      toggle.dataset.activeTheme = theme;
      toggle.setAttribute("aria-pressed", String(theme === "dark"));
    }
  };
  apply(root.dataset.theme === "dark" ? "dark" : "light");
  toggle?.addEventListener("click", () => {
    const next = root.dataset.theme === "dark" ? "light" : "dark";
    apply(next);
    try {
      localStorage.setItem("ezpc-theme", next);
    } catch {
      // The choice still applies to this page.
    }
  });
}

export function showLoadError(target) {
  target.replaceChildren(
    h("div", { class: "empty-state", role: "alert" }, h("strong", {}, "The catalog could not be loaded"), h("span", {}, "Check your connection and reload the page. No parts are shown because current data is unavailable.")),
  );
}
