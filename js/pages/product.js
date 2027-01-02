import { BUILD_SLOTS, CATEGORIES } from "../categories.js";
import { art } from "../art.js";
import { loadBuild } from "../build-state.js";
import { checkBuild } from "../compat.js";
import { h } from "../dom.js";
import { formatSpec } from "../format.js";
import { formatDate, formatMoney, formatWhen, path, t } from "../i18n.js";
import { bestOffer, previousPrice, rankOffers, samePack, sellerOf } from "../pricing.js";
import { loadByIds } from "../store.js";
import { groupKey, groupVersions, specValue } from "../store-core.js";
import { outLink } from "../urls.js";
import { addToBuild, button, buyLink, card, catName, compareButton, copyLink, link, ltr, priceBlock, productUrl, saveButton, select, sourceCell, storeName, value } from "../ui.js";

const VERSIONS = 24;
// The wording that the Associates programme requires next to its prices and texts.
const AMAZON_PRICES = "Product prices and availability are accurate as of the date/time indicated and are subject to change. Any price and availability information displayed on Amazon.com at the time of purchase will apply to the purchase of this product.";
const AMAZON_CONTENT = "CERTAIN CONTENT THAT APPEARS ON THIS SITE COMES FROM AMAZON. THIS CONTENT IS PROVIDED ‘AS IS’ AND IS SUBJECT TO CHANGE OR REMOVAL AT ANY TIME.";

function warranty(record) {
  const months = record.warranty?.months ? t("offer.months", { count: record.warranty.months }) : null;
  const text = record.warranty?.text;
  return months || text ? h("span", {}, months, months && text ? ". " : null, text && h("bdi", { lang: /[א-ת]/.test(text) ? "he" : "en" }, text)) : t("offer.unknown");
}

// Stock is as old as the price it came with: what a store said days ago is not "in stock" today.
const stockNow = (price) => (price.state === "fresh" ? price.availability : "unknown");

// One shop. The same facts in the same order for each, so that rows can be compared.
function offerRow({ offer, cost, itemIls }, item, rules, { lowest, best }) {
  const { record, retailer, price } = offer;
  const fresh = price.state === "fresh";
  const shipping = cost.lines.find((line) => line.key === "cost.shipping");
  const before = previousPrice(record, { offers: { [offer.id]: record.history } });
  const fact = (name, key, ...content) => h("div", { class: `cell-${key}` }, h("dt", {}, name), h("dd", {}, ...content));
  const version = record.variant ? formatSpec("color", record.variant) : null;
  const gap = best && fresh && !lowest && itemIls !== null && samePack(item, { offer }, best) ? Math.round(itemIls - best.price) : 0;
  const total = cost.complete && cost.ils !== null && Math.round(cost.ils) !== Math.round(itemIls);
  return h("li", { class: lowest ? "offer lowest" : "offer" },
    h("div", { class: "offer-store" }, h("h3", {}, h("bdi", {}, storeName(retailer))), (record.importer || retailer.region === "IL") && h("p", { class: `tag tag-${record.importer ?? "unknown"}` }, t(`importer.${record.importer ?? "unknown"}`)), ["refurbished", "used"].includes(record.condition) && h("p", { class: "tag tag-used" }, t(`condition.${record.condition}`)), record.condition !== "new" && !["refurbished", "used"].includes(record.condition) && h("p", { class: "muted" }, `${t("offer.condition")}: ${t("condition.unknown")}`), version && h("p", { class: "muted" }, t("offer.version", { name: version })), record.seller && h("p", { class: "muted" }, `${t("offer.seller")}: `, h("bdi", {}, record.seller)),
      retailer.region !== "IL" && h("p", { class: "muted" }, t(record.shipsToIsrael === true ? "product.offers.abroad" : record.shipsToIsrael === false ? "offer.noDelivery" : "offer.askDelivery")),
      record.usedFrom && h("p", { class: "muted" }, t("offer.usedFrom", { amount: formatMoney(record.usedFrom.amount, record.usedFrom.currency) }))),
    h("dl", { class: "offer-facts" },
      fact(t("offer.price"), "price", h("strong", { class: fresh ? null : "seen" }, formatMoney(price.price, price.currency)), lowest ? h("small", { class: "good" }, t("offer.lowest")) : gap > 0 ? h("small", {}, t("offer.gap", { amount: formatMoney(gap, "ILS") })) : null, retailer.source?.cardFee ? h("small", {}, t("offer.card")) : null),
      fact(t("offer.shipping"), "shipping", shipping.status === "unknown" ? t("cost.unknown") : shipping.amount === 0 ? t("offer.free") : formatMoney(shipping.amount, cost.currency), total && h("small", {}, `${t("offer.total")} ${formatMoney(cost.ils, "ILS")}`)),
      fact(t("offer.stock"), "stock", h("span", { class: `stock stock-${stockNow(price)}` }, t(`stock.${stockNow(price) === "unknown" && fresh && retailer.feed?.stockOnRequest ? "ask" : stockNow(price)}`))),
      fact(t("offer.warranty"), "warranty", warranty(record)),
      fact(t("offer.checked"), "checked", fresh ? formatWhen(price.fetchedAt) : t("price.seen", { date: formatDate(price.fetchedAt) }))),
    buyLink(offer, item.name, { short: true, ...(fresh ? {} : { class: "button strong buy" }) }),
    (before || cost.converted) && h("div", { class: "offer-more" },
      before && h("p", {}, t("price.was", { amount: formatMoney(before.price, before.currency), date: formatDate(before.at) })),
      cost.converted && h("details", {}, h("summary", {}, t("cost.details")), h("dl", { class: "sheet" }, ...cost.lines.map((line) => h("div", {}, h("dt", {}, t(line.key)), h("dd", {}, line.status === "unknown" ? t("cost.unknown") : `${formatMoney(line.amount, cost.currency)}${line.status === "estimated" ? ` (${t("cost.estimated")})` : ""}`))), h("div", { class: "total" }, h("dt", {}, t("cost.total")), h("dd", {}, formatMoney(cost.ils ?? cost.subtotal, cost.ils === null ? cost.currency : "ILS")))), cost.ils !== null && h("p", { class: "muted" }, t("price.converted", { date: formatDate(rules.exchangeRates.asOf) })))));
}

// The comparison. With three shops or more it can be sorted, and narrowed by facts that differ between the shops.
function offerTable(rows, item, rules, best) {
  const list = h("ul", { class: "offers" });
  const count = h("p", { class: "muted", role: "status" });
  const state = { sort: "price", only: new Set() };
  const orders = {
    price: () => 0, // The rows arrive in this order.
    warranty: (a, b) => (b.offer.record.warranty?.months ?? 0) - (a.offer.record.warranty?.months ?? 0),
    checked: (a, b) => Date.parse(b.offer.price.fetchedAt) - Date.parse(a.offer.price.fetchedAt),
  };
  const tests = {
    official: (row) => row.offer.record.importer === "official",
    stock: (row) => stockNow(row.offer.price) === "in-stock",
    shipping: (row) => row.cost.lines.find((line) => line.key === "cost.shipping").status !== "unknown",
  };
  const paint = () => {
    const shown = rows.filter((row) => [...state.only].every((key) => tests[key](row))).sort(orders[state.sort]);
    list.replaceChildren(...shown.map((row) => offerRow(row, item, rules, { lowest: best?.comparable === true && row.offer === best.offer, best: best?.comparable ? best : null })));
    count.textContent = shown.length === rows.length ? "" : t("offers.shown", { shown: shown.length, total: rows.length });
  };
  const useful = Object.keys(tests).filter((key) => { const fits = rows.filter(tests[key]).length; return fits > 0 && fits < rows.length; });
  const tools = rows.length > 2 && h("div", { class: "offer-tools" },
    h("div", { class: "field inline" }, h("label", { for: "offer-sort" }, t("sort.label")), select(Object.keys(orders).map((key) => [key, t(`offers.sort.${key}`)]), "price", { id: "offer-sort", onchange: (event) => { state.sort = event.target.value; paint(); } })),
    ...useful.map((key) => { const node = button(t(`offers.only.${key}`), () => { const on = !state.only.delete(key); if (on) state.only.add(key); node.setAttribute("aria-pressed", String(on)); paint(); }, { class: "chip toggle", "aria-pressed": "false" }); return node; }), count);
  paint();
  const head = h("div", { class: "offer-head", "aria-hidden": "true" }, ...["store", "price", "shipping", "stock", "warranty", "checked"].map((key) => h("span", {}, t(`offer.${key}`))), h("span", {}));
  return h("div", {}, tools, h("div", { class: "offer-box" }, head, list));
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
    root.replaceChildren(h("div", { class: "empty" }, h("h1", {}, t("product.missing.title")), h("p", {}, t("product.missing.text")), h("p", { class: "row" }, link(t("nav.components"), "/components/"), link(t("nav.home"), "/"))));
    return;
  }
  document.title = `${item.name} | EZPC`;
  document.head.append(h("link", { rel: "canonical", href: `https://ezpc.co.il${productUrl(item.id)}` }));
  const definition = CATEGORIES[item.category];
  document.querySelector("#crumbs").append(h("li", {}, h("a", { href: path(definition.path) }, catName(item.category))), h("li", { "aria-current": "page" }, ltr(item.title)));
  const priceOf = (other) => bestOffer(other, rules)?.price ?? null;
  const versions = products.filter((other) => other.modelId === item.modelId).sort((a, b) => (a.id === item.id ? -1 : b.id === item.id ? 1 : (priceOf(a) ?? Infinity) - (priceOf(b) ?? Infinity)));
  const best = bestOffer(item, rules, { abroad: true });
  const offers = rankOffers(item.offers, rules);
  const known = offers.filter(({ offer }) => offer.price.state !== "none");
  const links = offers.filter(({ offer }) => offer.price.state === "none");
  const stores = new Set(known.filter(({ offer }) => offer.price.state === "fresh" && offer.price.availability !== "out-of-stock").map(({ offer }) => sellerOf(offer.retailer))).size;
  const shown = new Map(known.map(({ offer }) => [offer.retailer.id, offer.retailer]));
  const alike = [...shown.values()].filter((retailer) => [...shown.values()].some((other) => other !== retailer && sellerOf(other) === sellerOf(retailer))).map(storeName);
  const silent = [...new Set(known.filter(({ offer }) => offer.record.condition === "unknown").map(({ offer }) => storeName(offer.retailer)))];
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
      h("figure", { class: `product-art art-${item.category}` }, Object.assign(art(item), { loading: "eager" }), h("figcaption", {}, t("product.art"))),
      h("header", { class: "product-head" },
        h("p", { class: "maker" }, ltr(item.manufacturer)),
        h("h1", {}, ltr(item.title)),
        item.mpn && h("p", { class: "muted" }, `${t("product.mpn")}: `, ltr(item.mpn)),
        h("dl", { class: "key-facts" }, ...definition.key.filter((key) => item.specs[key]).slice(0, 4).map((key) => h("div", {}, h("dt", {}, t(`spec.${key}`)), h("dd", {}, value(formatSpec(key, item.specs[key].value)))))),
        item.lifecycle === "discontinued" && h("p", { class: "notice" }, t("product.lifecycle.discontinued")),
        note && h("p", { class: "muted" }, note),
        h("div", { class: "buy-box", id: "buy-box" }, priceBlock(item, rules, { long: true }), best && h("div", { class: "buy-side" }, buyLink(best.offer, item.name), stores > 1 && h("a", { href: "#offers", class: "all-offers" }, t("product.offers.all", { count: stores })))),
        stores > 1 && best?.highest > best?.price && h("p", { class: "spread" }, t("product.spread", { low: formatMoney(best.price, "ILS"), high: formatMoney(best.highest, "ILS") })),
        h("div", { class: "row" }, buildable && button(t("product.add"), () => addToBuild(item)), saveButton(item, { text: true }), compareButton(item, { text: true }), data.assistant && link(t("assistant.link"), `/assistant/?ids=${item.id}`), button(t("product.share"), () => copyLink(location.href))),
        current && current.id !== item.id && h("p", { class: "muted" }, t("product.replace", { name: current.name })),
        versions.length > 1 && h("nav", { class: "versions", "aria-labelledby": "versions-title" }, h("h2", { id: "versions-title" }, t("product.variants")), h("ul", {}, ...versions.slice(0, VERSIONS).map((other) => h("li", {}, h("a", { href: productUrl(other.id, other.category), "aria-current": other.id === item.id ? "page" : null }, h("bdi", {}, other.label ?? other.name), h("span", {}, priceOf(other) === null ? t("price.none") : formatMoney(priceOf(other), "ILS"))))))))),
    h("section", { class: "band", id: "offers", "aria-labelledby": "offers-title" },
      h("h2", { id: "offers-title" }, stores > 1 ? t("product.offers.count", { count: stores }) : t("product.offers")),
      stores === 1 && h("p", { class: "notice" }, t("product.offers.one")),
      stores > 1 && !best?.totals && h("p", { class: "muted" }, t("product.offers.before")),
      !offers.length && h("p", {}, t("product.offers.none")),
      known.length > 0 && offerTable(known, item, rules, best),
      links.length > 0 && h("p", {}, t("product.offers.links")),
      links.length > 0 && h("ul", { class: "offer-links" }, ...links.map(({ offer }) => h("li", {}, link(storeName(offer.retailer), offer.url, { rel: "noopener noreferrer external", "aria-label": t("product.offers.link", { store: storeName(offer.retailer) }) })))),
      item.category === "cpu" && known.some(({ offer }) => offer.record.variant === "Tray") && h("p", { class: "muted" }, t("offers.tray")),
      alike.length > 0 && h("p", { class: "muted" }, t("offers.same", { stores: alike.join(", ") })),
      silent.length > 0 && h("p", { class: "muted" }, t("offers.condition", { stores: silent.join(", ") })),
      offers.length > 0 && h("p", { class: "muted" }, t("product.offers.note"), " ", t(offers.some(({ offer }) => outLink(offer).sponsored) ? "offers.paid" : "offers.unpaid")),
      known.some(({ offer }) => offer.retailer.region !== "IL") && h("p", { class: "muted" }, t("offers.abroad")),
      known.some(({ offer }) => offer.retailerId === "amazon") && h("div", { class: "muted", lang: "en", dir: "ltr" }, h("p", {}, AMAZON_PRICES), h("p", {}, AMAZON_CONTENT)),
      points.length > 1 && h("details", {}, h("summary", {}, t("product.history")), h("ul", { class: "plain" }, ...points.map((point) => h("li", {}, `${formatDate(point.at)}: ${formatMoney(point.price, point.currency)}, `, h("bdi", {}, point.store)))))),
    h("div", { class: "product-more" },
      h("section", { "aria-labelledby": "specs-title" },
        h("h2", { id: "specs-title" }, t("product.specs")),
        !specs.length && h("p", { class: "muted" }, t("product.specs.none")),
        h("dl", { class: "spec-list" },
          ...specs.map(([key, spec]) => h("div", {}, h("dt", {}, t(`spec.${key}`)), h("dd", {}, value(formatSpec(key, spec.value)), spec.by !== "store" && sourceCell(spec)))),
          item.mpn && h("div", {}, h("dt", {}, t("product.mpn")), h("dd", {}, ltr(item.mpn), item.mpnSource && !item.offers.some((offer) => offer.url === item.mpnSource) && h("a", { href: item.mpnSource, rel: "noopener external" }, new URL(item.mpnSource).hostname.replace(/^www\./, "")))),
          item.gtin && h("div", {}, h("dt", {}, "GTIN"), h("dd", {}, ltr(item.gtin)))),
        specs.some(([, spec]) => spec.by === "store") && h("p", { class: "muted" }, t("product.specs.store")),
        item.url && h("p", {}, h("a", { href: item.url, rel: "noopener external" }, t("product.maker")))),
      h("aside", {},
        buildable && h("section", { class: "side", "aria-labelledby": "check-title" }, h("h2", { id: "check-title" }, t("product.check")), check, h("p", {}, h("a", { href: path("/builder/") }, t("product.goBuild")))),
        guide && h("section", { class: "side" }, h("h2", {}, t("product.guide")), h("p", {}, h("a", { href: path(`/guides/${guide[0]}/`) }, guide[1])), h("p", { class: "muted" }, guide[2])))),
    similar.length > 0 && h("section", { class: "band", "aria-labelledby": "similar-title" }, h("h2", { id: "similar-title" }, t("product.alternatives")), h("p", { class: "muted" }, t("product.alternatives.note")), h("div", { class: "grid" }, ...similar.map((other) => card(other, rules)))),
  ].filter(Boolean));
  // On a phone the price and the store stay in reach while reading. The strip takes the place of the bottom bar.
  if (best) {
    const strip = h("div", { class: "buy-strip", hidden: true }, h("p", {}, h("strong", {}, formatMoney(best.price, "ILS")), h("bdi", {}, storeName(best.offer.retailer))), buyLink(best.offer, item.name, { short: true }));
    root.append(strip);
    // Everything below the screen counts as seen, so a jump straight past the box is noticed too.
    new IntersectionObserver((entries) => {
      const passed = !entries.at(-1).isIntersecting;
      strip.hidden = !passed;
      document.documentElement.classList.toggle("strip-on", passed);
    }, { rootMargin: "-60px 0px 99999px" }).observe(document.querySelector("#buy-box"));
  }
  // The list is drawn after the page opened, so the browser could not go to it by itself.
  if (location.hash === "#offers") document.querySelector("#offers").scrollIntoView();
  if (buildable) check.replaceChildren(await buildCheck(item).catch(() => h("p", {}, t("product.check.none"))));
}
