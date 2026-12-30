// The page works without this script: categories, tools and guides are plain links. The script adds what depends on the time.
import { CATEGORIES } from "../categories.js";
import { h } from "../dom.js";
import { formatMoney, formatWhen, path, plural, t } from "../i18n.js";
import { bestOffer, rankOffers } from "../pricing.js";
import { loadHome } from "../store.js";
import { card, ltr, productUrl, storeName } from "../ui.js";

export default async function home() {
  for (const form of document.querySelectorAll("form[data-plan]")) form.addEventListener("submit", (event) => {
    event.preventDefault();
    location.href = path(`/recommend/?${new URLSearchParams([...new FormData(form)].filter(([, value]) => value))}`);
  });
  const facts = document.querySelector("#facts");
  if (!facts) return;
  const { newest, categories, retailers, rules, picks, across } = await loadHome();
  const fresh = newest && Date.now() - Date.parse(newest) < rules.freshnessHours * 3_600_000;
  const total = Object.values(categories).reduce((sum, category) => sum + category.products, 0);
  const stores = retailers.filter((retailer) => retailer.enabled).length;
  facts.replaceChildren(...(fresh ? [plural("home.facts.products", total), plural("home.facts.stores", stores), t("home.facts.checked", { time: formatWhen(newest) })] : [t("home.facts.stale")]).map((text) => h("li", {}, text)));

  const shown = picks.filter((product) => bestOffer(product, rules));
  const order = Object.keys(CATEGORIES);
  if (shown.length) {
    document.querySelector("#picks").replaceChildren(...shown.sort((a, b) => order.indexOf(a.category) - order.indexOf(b.category)).map((product) => card(product, rules)));
    document.querySelector("#picks-block").hidden = false;
  }
  const rows = across.map((product) => ({ product, offers: rankOffers(product.offers, rules).filter(({ offer }) => offer.price.state === "fresh") })).filter(({ offers }) => new Set(offers.map(({ offer }) => offer.retailerId)).size > 1).slice(0, 4);
  if (!rows.length) return;
  document.querySelector("#across").replaceChildren(...rows.map(({ product, offers }) => {
    const amounts = offers.map(({ offer }) => offer.price.price);
    const gap = Math.max(...amounts) - Math.min(...amounts);
    return h("li", {},
      h("h3", {}, ltr(product.name, "a", { href: productUrl(product.id, product.category) })),
      h("ul", {}, ...offers.slice(0, 3).map(({ offer }) => h("li", {}, h("span", {}, h("bdi", {}, storeName(offer.retailer)), offer.record.importer && h("small", {}, t(`importer.${offer.record.importer}`))), h("strong", {}, formatMoney(offer.price.price, offer.price.currency))))),
      h("p", { class: "gap" }, gap ? `${t("home.across.gap")}: ${formatMoney(gap, "ILS")}` : t("home.across.same")));
  }));
  document.querySelector("#across-block").hidden = false;
}
