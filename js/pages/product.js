import { BUILD_SLOTS, CATEGORIES } from "../categories.js";
import { loadBuild } from "../build-state.js";
import { h } from "../dom.js";
import { formatSpec } from "../format.js";
import { formatDate, formatDateTime, formatMoney, t } from "../i18n.js";
import { previousPrice, rankOffers } from "../pricing.js";
import { loadByIds, loadHistory } from "../store.js";
import { addToBuild, button, catName, compareButton, link, ltr, priceBlock, productUrl, saveButton, sourceCell, trust, value } from "../ui.js";

function offerRow({ offer, cost }, history, rules) {
  const { record, retailer } = offer;
  const facts = record ? [
    [t("offer.condition"), t(`condition.${record.condition}`)],
    [t("offer.warranty"), record.warranty ?? t("offer.unknown")],
    ...(record.variant ? [[t("offer.color"), record.variant]] : []),
  ] : [];
  const before = record && previousPrice(record, history);
  const fresh = offer.price.state === "fresh";
  const amount = offer.price.state === "none" ? h("span", {}, t("price.none")) : h("span", { class: fresh ? "amount" : "amount seen" }, h("strong", {}, formatMoney(offer.price.price, offer.price.currency)), h("small", {}, fresh ? t("price.asOf", { time: formatDateTime(offer.price.fetchedAt) }) : t("price.seen", { date: formatDate(offer.price.fetchedAt) })));
  return h("li", { class: "offer" },
    h("div", { class: "offer-head" }, h("h3", {}, retailer.name), amount),
    fresh && h("p", {}, t(`stock.${offer.price.availability}`)),
    before && h("p", {}, t("price.was", { amount: formatMoney(before.price, before.currency), date: formatDate(before.at) })),
    facts.length > 0 && h("dl", { class: "sheet" }, ...facts.map(([name, text]) => h("div", {}, h("dt", {}, name), h("dd", {}, value(text))))),
    fresh && h("details", {}, h("summary", {}, t("cost.details")), h("dl", { class: "sheet" }, ...cost.lines.map((line) => h("div", {}, h("dt", {}, t(line.key)), h("dd", {}, line.status === "unknown" ? t("cost.unknown") : `${formatMoney(line.amount, cost.currency)}${line.status === "estimated" ? ` (${t("cost.estimated")})` : ""}`))), h("div", { class: "total" }, h("dt", {}, t("cost.total")), h("dd", {}, cost.ils === null ? formatMoney(cost.subtotal, cost.currency) : formatMoney(cost.ils, "ILS")))), cost.converted && cost.ils !== null && h("p", { class: "muted" }, t("price.converted", { date: formatDate(rules.exchangeRates.asOf) }))),
    retailer.region !== "IL" && h("p", { class: "muted" }, t("product.offers.abroad")),
    link(t("product.offers.link", { store: retailer.name }), offer.url, { rel: "noopener noreferrer external" }));
}

export default async function product(root) {
  const id = new URLSearchParams(location.search).get("id") ?? "";
  const [{ found: [item], products, rules, byId }, history] = await Promise.all([loadByIds([id]), loadHistory()]);
  if (!item) {
    document.title = `${t("product.missing.title")} | EZPC`;
    document.head.append(h("meta", { name: "robots", content: "noindex" }));
    root.replaceChildren(h("h1", {}, t("product.missing.title")), h("p", {}, t("product.missing.text")), h("p", { class: "row" }, link(t("nav.components"), "/components/"), link(t("nav.home"), "/")));
    return;
  }
  document.title = `${item.name} | EZPC`;
  document.head.append(h("link", { rel: "canonical", href: `https://ezpc.co.il${productUrl(item.id)}` }));
  const definition = CATEGORIES[item.category];
  document.querySelector("#crumbs").append(h("li", {}, h("a", { href: definition.path }, catName(item.category))), h("li", { "aria-current": "page" }, ltr(item.name)));
  const variants = products.filter((other) => other.modelId === item.modelId);
  const offers = rankOffers(item.offers, rules);
  const [known, links] = [offers.filter(({ offer }) => offer.price.state !== "none"), offers.filter(({ offer }) => offer.price.state === "none")];
  const priced = new Set(item.offers.filter((offer) => offer.price.state !== "none").map((offer) => offer.retailerId)).size;
  const buildable = BUILD_SLOTS.includes(item.category);
  const current = buildable ? byId.get(loadBuild().parts[item.category]) : null;
  const specs = Object.entries(item.specs);
  const note = item.multiConfig ? t("product.multi") : item.category === "phone" && item.manufacturer === "Apple" ? t("product.region") : item.category === "phone" && item.manufacturer === "Google" ? t("product.regionPixel") : null;
  const points = item.offers.flatMap((offer) => (history.offers[offer.id] ?? []).map((point) => ({ ...point, store: offer.retailer.name }))).sort((a, b) => Date.parse(b.at) - Date.parse(a.at));

  root.replaceChildren(h("div", { class: "product" },
    h("header", { class: "product-head" },
      h("p", { class: "card-top" }, h("span", { class: "maker" }, ltr(item.manufacturer)), trust(item)),
      h("h1", {}, ltr(item.name)),
      item.lifecycle === "discontinued" && h("p", { class: "notice" }, t("product.lifecycle.discontinued")),
      note && h("p", { class: "notice" }, note),
      variants.length > 1 && h("nav", { class: "variants", "aria-label": t("product.variants") }, ...variants.map((other) => h("a", { class: "chip", href: productUrl(other.id), "aria-current": other.id === item.id ? "page" : null }, h("bdi", {}, other.label ?? other.name)))),
      h("div", { class: "row" },
        buildable && button(t("product.add"), () => addToBuild(item), { class: "button primary" }), saveButton(item), compareButton(item)),
      current && current.id !== item.id && h("p", { class: "muted" }, t("product.replace", { name: current.name }))),
    h("section", { class: "product-offers", "aria-labelledby": "offers-title" },
      h("h2", { id: "offers-title" }, t("product.offers")),
      priceBlock(item, rules, { long: true }),
      priced === 1 && h("p", { class: "muted" }, t("product.offers.one")),
      !offers.length && h("p", {}, t("product.offers.none")),
      known.length > 0 && h("ul", { class: "offers" }, ...known.map((row) => offerRow(row, history, rules))),
      links.length > 0 && h("p", {}, t("product.offers.links")),
      links.length > 0 && h("ul", { class: "offer-links" }, ...links.map(({ offer }) => h("li", {}, link(offer.variant ? `${offer.retailer.name}, ${offer.variant}` : offer.retailer.name, offer.url, { rel: "noopener noreferrer external", "aria-label": `${offer.retailer.name}${offer.variant ? `, ${offer.variant}` : ""}: ${t("product.offers.link", { store: offer.retailer.name })}` })))),
      links.some(({ offer }) => offer.retailer.region !== "IL") && h("p", { class: "muted" }, t("product.offers.abroad")),
      offers.length > 0 && h("p", { class: "muted" }, t("product.offers.note")),
      h("h3", {}, t("product.history")),
      points.length > 1 ? h("ul", { class: "plain" }, ...points.map((point) => h("li", {}, `${formatDate(point.at)}: ${formatMoney(point.price, point.currency)}, ${point.store}`))) : h("p", { class: "muted" }, t("product.history.none"))),
    h("section", { class: "product-specs" },
      h("h2", { id: "specs-title" }, t("product.specs")),
      h("div", { class: "scroll", tabindex: "0", role: "region", "aria-labelledby": "specs-title" }, h("table", { class: "table" },
        h("thead", {}, h("tr", {}, h("th", { scope: "col" }, t("product.spec")), h("th", { scope: "col" }, t("product.value")), h("th", { scope: "col" }, t("product.source")))),
        h("tbody", {},
          item.mpn && h("tr", {}, h("th", { scope: "row" }, t("product.mpn")), h("td", {}, ltr(item.mpn)), h("td", {}, item.mpnSource ? h("a", { href: item.mpnSource, rel: "noopener external" }, new URL(item.mpnSource).hostname.replace(/^www\./, "")) : h("span", { class: "muted" }, t("product.source.none")))),
          item.gtin && h("tr", {}, h("th", { scope: "row" }, "GTIN"), h("td", {}, ltr(item.gtin)), h("td", {}, "")),
          ...specs.map(([key, spec]) => h("tr", {}, h("th", { scope: "row" }, t(`spec.${key}`)), h("td", {}, value(formatSpec(key, spec.value))), h("td", {}, sourceCell(spec))))))),
      item.url && h("p", {}, h("a", { href: item.url, rel: "noopener external" }, t("product.maker"))))));
}
