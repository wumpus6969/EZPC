import { BUILD_SLOTS, CATEGORIES } from "../categories.js";
import { art } from "../art.js";
import { loadBuild } from "../build-state.js";
import { checkBuild } from "../compat.js";
import { h } from "../dom.js";
import { formatSpec } from "../format.js";
import { formatDate, formatMoney, formatWhen, path, t } from "../i18n.js";
import { bestOffer, previousPrice, rankOffers } from "../pricing.js";
import { loadByIds } from "../store.js";
import { groupKey, groupVersions, specValue } from "../store-core.js";
import { addToBuild, button, buyLink, card, catName, compareButton, copyLink, link, ltr, priceBlock, productUrl, saveButton, sourceCell, specLine, storeName, value } from "../ui.js";

const VERSIONS = 24;

function warranty(record) {
  const months = record.warranty?.months ? t("offer.months", { count: record.warranty.months }) : null;
  const text = record.warranty?.text;
  return months || text ? h("span", {}, months, months && text ? ". " : null, text && h("bdi", { lang: /[א-ת]/.test(text) ? "he" : "en" }, text)) : t("offer.unknown");
}

// One shop. The same facts in the same order for each, so that rows can be compared.
function offerRow({ offer, cost }, item, rules, lowest) {
  const { record, retailer, price } = offer;
  const fresh = price.state === "fresh";
  const shipping = cost.lines.find((line) => line.key === "cost.shipping");
  const before = previousPrice(record, { offers: { [offer.id]: record.history } });
  const fact = (name, ...content) => h("div", {}, h("dt", {}, name), h("dd", {}, ...content));
  const version = record.variant ? formatSpec("color", record.variant) : null;
  return h("li", { class: lowest ? "offer lowest" : "offer" },
    h("div", { class: "offer-store" }, h("h3", {}, h("bdi", {}, storeName(retailer))), lowest && h("p", { class: "good" }, t("offer.lowest")), record.importer && h("p", {}, t(`importer.${record.importer}`)), version && h("p", { class: "muted" }, t("offer.version", { name: version })), retailer.region !== "IL" && h("p", { class: "muted" }, t("product.offers.abroad"))),
    h("dl", { class: "offer-facts" },
      fact(t("offer.price"), h("strong", { class: fresh ? null : "seen" }, formatMoney(price.price, price.currency))),
      fact(t("offer.shipping"), shipping.status === "unknown" ? t("cost.unknown") : shipping.amount === 0 ? t("offer.free") : formatMoney(shipping.amount, cost.currency)),
      fact(t("offer.total"), cost.complete && cost.ils !== null ? formatMoney(cost.ils, "ILS") : t("cost.unknown")),
      fact(t("offer.stock"), t(`stock.${price.availability}`)),
      fact(t("offer.condition"), t(`condition.${record.condition}`)),
      fact(t("offer.warranty"), warranty(record)),
      fact(t("offer.checked"), fresh ? formatWhen(price.fetchedAt) : t("price.seen", { date: formatDate(price.fetchedAt) }))),
    buyLink(offer, item.name),
    (before || cost.converted) && h("div", { class: "offer-more" },
      before && h("p", {}, t("price.was", { amount: formatMoney(before.price, before.currency), date: formatDate(before.at) })),
      cost.converted && h("details", {}, h("summary", {}, t("cost.details")), h("dl", { class: "sheet" }, ...cost.lines.map((line) => h("div", {}, h("dt", {}, t(line.key)), h("dd", {}, line.status === "unknown" ? t("cost.unknown") : `${formatMoney(line.amount, cost.currency)}${line.status === "estimated" ? ` (${t("cost.estimated")})` : ""}`))), h("div", { class: "total" }, h("dt", {}, t("cost.total")), h("dd", {}, formatMoney(cost.ils ?? cost.subtotal, cost.ils === null ? cost.currency : "ILS")))), cost.ils !== null && h("p", { class: "muted" }, t("price.converted", { date: formatDate(rules.exchangeRates.asOf) })))));
}

// Similar facts first, then a similar price. Never a paid position.
function alternatives(item, products, rules) {
  const own = bestOffer(item, rules)?.price;
  const keys = CATEGORIES[item.category].key.filter((key) => key !== "color" && item.specs[key]);
  if (!own || !keys.length) return [];
  const priceOf = (product) => bestOffer(product, rules)?.price ?? null;
  const same = (product) => keys.filter((key) => JSON.stringify(specValue(product, key)) === JSON.stringify(specValue(item, key))).length;
  const rows = groupVersions(products.filter((product) => groupKey(product) !== groupKey(item) && product.modelId !== item.modelId && priceOf(product) !== null), priceOf).map((product) => ({ product, same: same(product), gap: Math.abs(priceOf(product) - own) / own })).filter((row) => row.same > 0 && row.gap < 0.4);
  return rows.sort((a, b) => b.same - a.same || a.gap - b.gap).slice(0, 4).map((row) => row.product);
}

async function buildCheck(item) {
  const build = loadBuild();
  const ids = BUILD_SLOTS.filter((slot) => slot !== item.category && build.parts[slot]).map((slot) => build.parts[slot]);
  if (!ids.length) return h("p", {}, t("product.check.none"));
  const { found } = await loadByIds(ids);
  const others = Object.fromEntries(found.map((part) => [part.category, part]));
  const known = new Set(checkBuild(others).checks.filter((check) => check.status === "incompatible").map((check) => check.id));
  const conflict = checkBuild({ ...others, [item.category]: item }).checks.find((check) => check.status === "incompatible" && !known.has(check.id));
  return conflict ? h("p", { class: "bad" }, t("product.check.bad", { reason: conflict.message })) : h("p", {}, t("product.check.ok", { count: found.length }));
}

export default async function product(root, data) {
  const params = new URLSearchParams(location.search);
  const id = params.get("id") ?? "";
  const { found: [item], products, rules, byId } = await loadByIds([id], params.get("in"));
  if (!item) {
    document.title = `${t("product.missing.title")} | EZPC`;
    document.head.append(h("meta", { name: "robots", content: "noindex" }));
    root.replaceChildren(h("h1", {}, t("product.missing.title")), h("p", {}, t("product.missing.text")), h("p", { class: "row" }, link(t("nav.components"), "/components/"), link(t("nav.home"), "/")));
    return;
  }
  document.title = `${item.name} | EZPC`;
  document.head.append(h("link", { rel: "canonical", href: `https://ezpc.co.il${productUrl(item.id)}` }));
  const definition = CATEGORIES[item.category];
  document.querySelector("#crumbs").append(h("li", {}, h("a", { href: path(definition.path) }, catName(item.category))), h("li", { "aria-current": "page" }, ltr(item.name)));
  const priceOf = (other) => bestOffer(other, rules)?.price ?? null;
  const versions = products.filter((other) => other.modelId === item.modelId).sort((a, b) => (a.id === item.id ? -1 : b.id === item.id ? 1 : (priceOf(a) ?? Infinity) - (priceOf(b) ?? Infinity)));
  const best = bestOffer(item, rules);
  const offers = rankOffers(item.offers, rules);
  const known = offers.filter(({ offer }) => offer.price.state !== "none");
  const links = offers.filter(({ offer }) => offer.price.state === "none");
  const stores = new Set(known.filter(({ offer }) => offer.price.state === "fresh").map(({ offer }) => offer.retailerId)).size;
  const buildable = BUILD_SLOTS.includes(item.category);
  const current = buildable ? byId.get(loadBuild().parts[item.category]) : null;
  const specs = Object.entries(item.specs);
  const byMaker = item.manufacturer === "Apple" || item.manufacturer === "Google";
  const note = item.multiConfig ? t("product.multi") : item.category === "phone" && byMaker && specs.some(([, spec]) => spec.by === "maker") ? t(item.manufacturer === "Apple" ? "product.region" : "product.regionPixel") : null;
  const points = item.offers.flatMap((offer) => (offer.record?.history ?? []).map((point) => ({ ...point, store: storeName(offer.retailer) }))).sort((a, b) => Date.parse(b.at) - Date.parse(a.at));
  const similar = alternatives(item, products, rules);
  const guide = JSON.parse(data.guides ?? "{}")[item.category];
  const check = h("div", {}, h("p", { class: "muted" }, t("loading")));

  root.replaceChildren(...[
    h("div", { class: "product" },
      h("figure", { class: `product-art art-${item.category}` }, art(item), h("figcaption", {}, t("product.art"))),
      h("header", { class: "product-head" },
        h("p", { class: "maker" }, ltr(item.manufacturer)),
        h("h1", {}, ltr(item.name)),
        specLine(item, 4),
        item.lifecycle === "discontinued" && h("p", { class: "notice" }, t("product.lifecycle.discontinued")),
        note && h("p", { class: "muted" }, note),
        h("div", { class: "buy-box" }, priceBlock(item, rules, { long: true }), best && buyLink(best.offer, item.name)),
        h("div", { class: "row" }, buildable && button(t("product.add"), () => addToBuild(item)), saveButton(item, { text: true }), compareButton(item, { text: true }), button(t("product.share"), () => copyLink(location.href))),
        current && current.id !== item.id && h("p", { class: "muted" }, t("product.replace", { name: current.name })),
        versions.length > 1 && h("nav", { class: "versions", "aria-labelledby": "versions-title" }, h("h2", { id: "versions-title" }, t("product.variants")), h("ul", {}, ...versions.slice(0, VERSIONS).map((other) => h("li", {}, h("a", { href: productUrl(other.id, other.category), "aria-current": other.id === item.id ? "page" : null }, h("bdi", {}, other.label ?? other.name), h("span", {}, priceOf(other) === null ? t("price.none") : formatMoney(priceOf(other), "ILS"))))))))),
    h("section", { class: "band", "aria-labelledby": "offers-title" },
      h("h2", { id: "offers-title" }, t("product.offers")),
      stores === 1 && h("p", { class: "muted" }, t("product.offers.one")),
      !offers.length && h("p", {}, t("product.offers.none")),
      known.length > 0 && h("ul", { class: "offers" }, ...known.map((row, index) => offerRow(row, item, rules, index === 0 && best?.comparable === true))),
      links.length > 0 && h("p", {}, t("product.offers.links")),
      links.length > 0 && h("ul", { class: "offer-links" }, ...links.map(({ offer }) => h("li", {}, link(storeName(offer.retailer), offer.url, { rel: "noopener noreferrer external", "aria-label": t("product.offers.link", { store: storeName(offer.retailer) }) })))),
      offers.length > 0 && h("p", { class: "muted" }, t("product.offers.note")),
      points.length > 1 && h("details", {}, h("summary", {}, t("product.history")), h("ul", { class: "plain" }, ...points.map((point) => h("li", {}, `${formatDate(point.at)}: ${formatMoney(point.price, point.currency)}, `, h("bdi", {}, point.store)))))),
    h("div", { class: "product-more" },
      h("section", { "aria-labelledby": "specs-title" },
        h("h2", { id: "specs-title" }, t("product.specs")),
        !specs.length && h("p", { class: "muted" }, t("product.specs.none")),
        h("div", { class: "scroll", tabindex: "0", role: "group", "aria-labelledby": "specs-title" }, h("table", { class: "table specs" },
          h("thead", { class: "sr" }, h("tr", {}, h("th", { scope: "col" }, t("product.spec")), h("th", { scope: "col" }, t("product.value")), h("th", { scope: "col" }, t("product.source")))),
          h("tbody", {},
            item.mpn && h("tr", {}, h("th", { scope: "row" }, t("product.mpn")), h("td", {}, ltr(item.mpn)), h("td", {}, item.mpnSource && h("a", { href: item.mpnSource, rel: "noopener external" }, new URL(item.mpnSource).hostname.replace(/^www\./, "")))),
            item.gtin && h("tr", {}, h("th", { scope: "row" }, "GTIN"), h("td", {}, ltr(item.gtin)), h("td", {})),
            ...specs.map(([key, spec]) => h("tr", {}, h("th", { scope: "row" }, t(`spec.${key}`)), h("td", {}, value(formatSpec(key, spec.value))), h("td", {}, sourceCell(spec))))))),
        specs.some(([, spec]) => spec.by === "store") && h("p", { class: "muted" }, t("product.specs.store")),
        item.url && h("p", {}, h("a", { href: item.url, rel: "noopener external" }, t("product.maker")))),
      h("aside", {},
        buildable && h("section", { class: "side", "aria-labelledby": "check-title" }, h("h2", { id: "check-title" }, t("product.check")), check, h("p", {}, h("a", { href: path("/builder/") }, t("product.goBuild")))),
        guide && h("section", { class: "side" }, h("h2", {}, t("product.guide")), h("p", {}, h("a", { href: path(`/guides/${guide[0]}/`) }, guide[1])), h("p", { class: "muted" }, guide[2])))),
    similar.length > 0 && h("section", { class: "band", "aria-labelledby": "similar-title" }, h("h2", { id: "similar-title" }, t("product.alternatives")), h("p", { class: "muted" }, t("product.alternatives.note")), h("div", { class: "grid" }, ...similar.map((other) => card(other, rules)))),
  ].filter(Boolean));
  if (buildable) check.replaceChildren(await buildCheck(item).catch(() => h("p", {}, t("product.check.none"))));
}
