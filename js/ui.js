// Shared interface pieces.
import { BUILD_SLOTS, CATEGORIES } from "./categories.js";
import { loadBuild, saveBuild } from "./build-state.js";
import { art, toNode } from "./art.js";
import { h } from "./dom.js";
import { formatSpec } from "./format.js";
import { formatDate, formatMoney, formatWhen, has, LANG, path, plural, t } from "./i18n.js";
import { bestOffer, seenOffer } from "./pricing.js";
import { COMPARE_LIMIT, readList, toggle } from "./saved.js";
import { fly, pop } from "./motion.js";
import { isVerified } from "./store-core.js";
import { outLink } from "./urls.js";

export const $ = (selector, root = document) => root.querySelector(selector);
export const ltr = (text, tag = "span", props = {}) => h(tag, { dir: "ltr", lang: "en", ...props }, text);
// A Hebrew value that starts with a Latin word still reads from the right.
export const value = (text) => h("bdi", { dir: /[א-ת]/.test(text) ? "rtl" : null }, text);
// The category lets the page load one file less. The address works without it.
export const productUrl = (id, category) => path(`/product/?id=${encodeURIComponent(id)}${category ? `&in=${category}` : ""}`);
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
// A link inside the site. Pass the address without the language part.
export const link = (label, href, props = {}) => h("a", { href: href.startsWith("/") ? path(href) : href, class: "button", ...props }, label);

export const storeName = (retailer) => (LANG === "en" ? retailer.nameEn ?? retailer.name : retailer.name);
const SIGNS = {
  save: ["path", { d: "M6.5 4h11v16l-5.5-4-5.5 4z" }],
  compare: ["path", { d: "M4 4h6v16H4zM14 4h6v16h-6z" }],
  add: ["path", { d: "M12 5v14M5 12h14" }],
  out: ["path", { d: "M9 5h10v10M19 5 6 18" }],
};
export const sign = (name) => toNode(["svg", { viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", "stroke-width": 2, "stroke-linecap": "round", "stroke-linejoin": "round", "aria-hidden": "true", focusable: "false", class: "sign" }, SIGNS[name]]);

const shippingText = ({ cost }) => {
  const line = cost.lines.find((item) => item.key === "cost.shipping");
  return line.status === "unknown" ? t("price.shipping.unknown") : line.amount === 0 ? t("price.shipping.free") : t("price.plus", { amount: formatMoney(line.amount, cost.currency) });
};

// What is known about the price, in one short block. Never an amount without a date and a store.
export function priceBlock(product, rules, { long = false } = {}) {
  const best = bestOffer(product, rules, { abroad: true });
  if (best) {
    const { offer, cost } = best;
    return h("div", { class: "price" },
      best.retailers > 1 && h("span", { class: best.comparable ? "badge good" : "badge" }, t(best.comparable ? "price.lowest" : "price.stores", { count: best.retailers })),
      h("strong", {}, formatMoney(best.price, "ILS")),
      h("span", {}, best.landed ? shippingText(best) : t("price.abroad")),
      cost.converted && h("span", {}, t("price.original", { amount: formatMoney(offer.price.price, offer.price.currency) })),
      h("span", { class: "when" }, h("bdi", {}, storeName(offer.retailer)), `, ${t("price.asOf", { time: formatWhen(offer.price.fetchedAt) })}`),
      offer.record.importer && h("span", { class: `tag tag-${offer.record.importer}` }, t(`importer.${offer.record.importer}`)));
  }
  const seen = seenOffer(product);
  if (seen) return h("div", { class: "price seen" }, h("strong", {}, formatMoney(seen.price.price, seen.price.currency)), h("span", { class: "when" }, h("bdi", {}, storeName(seen.retailer)), `, ${t("price.seen", { date: formatDate(seen.price.fetchedAt) })}`), long && h("span", {}, t("price.seen.note", { hours: rules.freshnessHours ?? 24 })));
  return h("div", { class: "price none" }, h("span", {}, t("price.none")));
}

// A paid link says so next to the button, and search engines are told as well.
export function buyLink(offer, name, { short = false, ...props } = {}) {
  const { href, sponsored } = outLink(offer);
  const store = storeName(offer.retailer);
  return h("a", { href, class: "button primary buy", rel: `noopener noreferrer external${sponsored ? " sponsored" : ""}`, "aria-label": `${short ? `${t("offer.go")}: ${store}, ${name}` : t("card.buy.label", { store, name })}${sponsored ? `. ${t("offer.sponsored")}` : ""}`, ...props }, h("span", {}, t(short ? "offer.go" : "card.buy", { store })), sponsored && h("small", {}, t("offer.sponsored")), sign("out"));
}

function listButton(name, product, words, { text = false } = {}) {
  const node = h("button", { type: "button", class: text ? "button toggle" : "icon-button toggle" }, sign(name === "saved" ? "save" : "compare"));
  const caption = h("span", { class: text ? null : "sr" });
  node.append(caption);
  const paint = () => {
    const on = readList(name).includes(product.id);
    node.setAttribute("aria-pressed", String(on));
    caption.textContent = t(on ? words.on : words.off);
    node.title = caption.textContent;
    node.setAttribute("aria-label", t(words.label, { text: caption.textContent, name: product.name }));
  };
  node.addEventListener("click", () => {
    const result = toggle(name, product.id);
    const message = { added: words.added, removed: words.removed, full: "list.full", blocked: "list.blocked" }[result];
    announce(t(message, { name: product.name, limit: COMPARE_LIMIT }));
    paint();
    pop(node.querySelector("svg"));
    if (result === "added") fly((node.closest(".card") ?? document.querySelector(".product"))?.querySelector(".art"), name);
  });
  paint();
  return node;
}
export const saveButton = (product, options) => listButton("saved", product, { label: "card.save.label", on: "card.saved", off: "card.save", added: "list.saved", removed: "list.unsaved" }, options);
export const compareButton = (product, options) => listButton("compare", product, { label: "card.compare.label", on: "card.comparing", off: "card.compare", added: "list.compared", removed: "list.uncompared" }, options);

export function addToBuild(product) {
  const build = loadBuild();
  build.parts[product.category] = product.id;
  build.owned = build.owned.filter((slot) => slot !== product.category);
  delete build.prices[product.category];
  const stored = saveBuild(build);
  announce(stored ? t("product.added") : t("list.blocked"), h("a", { href: path(stored ? "/builder/" : `/builder/?${new URLSearchParams({ [product.category]: product.id })}`) }, t("product.goBuild")));
}
export const addButton = (product) => BUILD_SLOTS.includes(product.category) && h("button", { type: "button", class: "icon-button", title: t("card.add"), "aria-label": t("card.add.label", { name: product.name }), onclick: (event) => { addToBuild(product); pop(event.currentTarget.querySelector("svg")); fly(event.currentTarget.closest(".card")?.querySelector(".art"), "builder"); } }, sign("add"));

// Two or three facts in one line: enough to tell similar models apart.
export function specLine(product, limit = 3, tag = "p") {
  const keys = CATEGORIES[product.category].key.filter((key) => product.specs[key] && !(product.label && String(formatSpec(key, product.specs[key].value)) === product.label)).slice(0, limit);
  return h(tag, { class: "facts" }, ...keys.map((key) => h("span", { "data-fact": key }, h("span", { class: "sr" }, `${t(`spec.${key}`)}: `), value(has(`fact.${key}`) ? t(`fact.${key}`, { value: product.specs[key].value }) : formatSpec(key, product.specs[key].value)))));
}

export function card(product, rules, { heading = "h3", extra } = {}) {
  const best = bestOffer(product, rules);
  return h("article", { class: "card" },
    h("div", { class: `card-art art-${product.category}` }, art(product), h("span", { class: "art-mark" }, t("card.art"))),
    h("div", { class: "card-marks" }, saveButton(product), compareButton(product)),
    h("div", { class: "card-body" },
      h(heading, { class: "card-title" }, ltr(product.title, "a", { href: productUrl(product.id, product.category) })),
      specLine(product),
      product.versions > 1 && h("p", { class: "facts" }, plural("card.versions", product.versions - 1)),
      extra),
    priceBlock(product, rules),
    h("div", { class: "card-actions" }, best && best.retailers < 2 ? buyLink(best.offer, product.name, { class: "button strong buy" }) : h("a", { class: best ? "button primary" : "button", href: `${productUrl(product.id, product.category)}${best ? "#offers" : ""}`, "aria-label": `${best ? t("card.prices", { count: best.retailers }) : t("card.view")}: ${product.name}` }, best ? t("card.prices", { count: best.retailers }) : t("card.view")), addButton(product)));
}

export function sourceCell(spec) {
  if (!spec.source) return h("span", { class: "muted" }, t("product.source.none"));
  const key = isVerified(spec) ? "product.source.link" : spec.by === "database" ? "product.source.database" : "product.source.store";
  return h("a", { href: spec.source, rel: "noopener external" }, t(key, { date: formatDate(spec.verifiedOn) }));
}

export function field(label, control, help) {
  const id = control.id || (control.id = `f-${Math.random().toString(36).slice(2, 8)}`);
  return h("div", { class: "field" }, h("label", { for: id }, label), control, help && h("small", {}, help));
}
export const select = (options, value, props = {}) => {
  const node = h("select", props, ...options.map(([key, label]) => h("option", { value: key, selected: String(key) === String(value ?? "") }, label)));
  return node;
};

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
