// Shared interface pieces.
import { BUILD_SLOTS, CATEGORIES } from "./categories.js";
import { loadBuild, saveBuild } from "./build-state.js";
import { h } from "./dom.js";
import { formatSpec } from "./format.js";
import { formatDate, formatDateTime, formatMoney, formatNumber, plural, t } from "./i18n.js";
import { bestOffer, seenOffer } from "./pricing.js";
import { COMPARE_LIMIT, readList, toggle } from "./saved.js";
import { isVerified, verifiedShare } from "./store-core.js";

export const $ = (selector, root = document) => root.querySelector(selector);
export const ltr = (text, tag = "span", props = {}) => h(tag, { dir: "ltr", lang: "en", ...props }, text);
// A Hebrew value that starts with a Latin word still reads from the right.
export const value = (text) => h("bdi", { dir: /[א-ת]/.test(text) ? "rtl" : null }, text);
export const productUrl = (id) => `/product/?id=${encodeURIComponent(id)}`;
export const catName = (category) => t(`cat.${category}`);
export const icon = (name, props = {}) => h("img", { src: `/assets/icons/${name}.svg`, alt: "", width: 40, height: 40, ...props });

let timer;
export function announce(message, action) {
  const box = $("#toast");
  box.replaceChildren(h("span", {}, message), ...(action ? [action] : []));
  box.classList.add("shown");
  clearTimeout(timer);
  timer = setTimeout(() => box.classList.remove("shown"), action ? 12_000 : 5000);
}

export const emptyState = (title, text, ...links) => h("div", { class: "empty" }, h("h2", {}, title), h("p", {}, text), h("p", { class: "row" }, ...links));
export const button = (label, onclick, props = {}) => h("button", { type: "button", class: "button", onclick, ...props }, label);
export const link = (label, href, props = {}) => h("a", { href, class: "button", ...props }, label);

// What is known about the price, in one short block. Never an amount without a date and a store.
export function priceBlock(product, rules, { long = false } = {}) {
  const best = bestOffer(product, rules);
  if (best) {
    const { offer, cost } = best;
    const shipping = cost.lines.find((line) => line.key === "cost.shipping");
    return h("div", { class: "price" },
      h("strong", {}, formatMoney(cost.ils, "ILS")),
      h("span", {}, `${offer.retailer.name} · ${t("price.asOf", { time: formatDateTime(offer.price.fetchedAt) })}`),
      h("span", {}, shipping.status === "unknown" ? t("price.shipping.unknown") : shipping.amount === 0 ? t("price.shipping.free") : null),
      cost.converted && h("span", {}, t("price.original", { amount: formatMoney(cost.subtotal, cost.currency) })),
      best.comparable && h("span", { class: "good" }, t("price.lowest", { count: best.retailers })));
  }
  const seen = seenOffer(product);
  if (seen) {
    return h("div", { class: "price seen" }, h("strong", {}, formatMoney(seen.price.price, seen.price.currency)), h("span", {}, `${seen.retailer.name} · ${t("price.seen", { date: formatDate(seen.price.fetchedAt) })}`), long && h("span", {}, t("price.seen.note", { hours: rules.freshnessHours })));
  }
  return h("div", { class: "price none" }, h("span", {}, t("price.none")), !long && product.offers.length > 0 && h("span", {}, `${t("card.stores")} ${[...new Set(product.offers.map((offer) => offer.retailer.name))].join(", ")}`));
}

export function trust(product) {
  const { verified, total } = verifiedShare(product);
  if (!total) return null;
  const store = !verified && Object.values(product.specs).some((spec) => spec.by === "store");
  const key = total && verified === total ? "verified" : verified ? "partial" : store ? "store" : "unverified";
  return h("span", { class: `trust trust-${key}` }, t(`card.${key}`));
}

function listButton(name, product, words) {
  const node = h("button", { type: "button", class: "chip" });
  const paint = () => {
    const on = readList(name).includes(product.id);
    node.setAttribute("aria-pressed", String(on));
    node.textContent = t(on ? words.on : words.off);
    node.setAttribute("aria-label", t(words.label, { text: node.textContent, name: product.name }));
  };
  node.addEventListener("click", () => {
    const result = toggle(name, product.id);
    const message = { added: words.added, removed: words.removed, full: "list.full", blocked: "list.blocked" }[result];
    announce(t(message, { name: product.name, limit: COMPARE_LIMIT }));
    paint();
  });
  paint();
  return node;
}
export const saveButton = (product) => listButton("saved", product, { label: "card.save.label", on: "card.saved", off: "card.save", added: "list.saved", removed: "list.unsaved" });
export const compareButton = (product) => listButton("compare", product, { label: "card.compare.label", on: "card.comparing", off: "card.compare", added: "list.compared", removed: "list.uncompared" });

export function addToBuild(product) {
  const build = loadBuild();
  build.parts[product.category] = product.id;
  build.owned = build.owned.filter((slot) => slot !== product.category);
  delete build.prices[product.category];
  const stored = saveBuild(build);
  announce(stored ? t("product.added") : t("list.blocked"), h("a", { href: stored ? "/builder/" : `/builder/?${new URLSearchParams({ [product.category]: product.id })}` }, t("product.goBuild")));
}
export const addButton = (product) => BUILD_SLOTS.includes(product.category) && button(t("card.add"), () => addToBuild(product), { class: "chip chip-strong", "aria-label": t("card.add.label", { name: product.name }) });

export function specRows(product, keys) {
  return keys.filter((key) => product.specs[key]).slice(0, 4).map((key) => h("div", {}, h("dt", {}, t(`spec.${key}`)), h("dd", {}, value(formatSpec(key, product.specs[key].value)))));
}

export function card(product, rules, { heading = "h3", extra } = {}) {
  return h("article", { class: "card" },
    h("div", { class: "card-top" }, h("span", { class: "maker" }, ltr(product.manufacturer)), trust(product)),
    h(heading, { class: "card-title" }, ltr(product.name, "a", { href: productUrl(product.id) })),
    h("dl", { class: "sheet" }, ...specRows(product, CATEGORIES[product.category].key)),
    extra,
    priceBlock(product, rules),
    h("div", { class: "card-actions" }, addButton(product), saveButton(product), compareButton(product)));
}

export function sourceCell(spec) {
  if (!spec.source) return h("span", { class: "muted" }, t("product.source.none"));
  return h("a", { href: spec.source, rel: "noopener external" }, t(isVerified(spec) ? "product.source.link" : "product.source.store", { date: formatDate(spec.verifiedOn) }));
}

export function field(label, control, help) {
  const id = control.id || (control.id = `f-${Math.random().toString(36).slice(2, 8)}`);
  return h("div", { class: "field" }, h("label", { for: id }, label), control, help && h("small", {}, help));
}
export const select = (options, value, props = {}) => {
  const node = h("select", props, ...options.map(([key, label]) => h("option", { value: key, selected: String(key) === String(value ?? "") }, label)));
  return node;
};
export const countText = (count) => plural("filter.count", count, { count: formatNumber(count) }).replace("{count}", count);

export async function copyLink(url) {
  try {
    await navigator.clipboard.writeText(url);
    announce(t("share.copied"));
  } catch {
    announce(t("share.failed"));
  }
}

export function failure(root, retry) {
  root.replaceChildren(h("div", { class: "empty", role: "alert" }, h("p", {}, t("load.error")), button(t("load.retry"), retry)));
}
