// The page works without this script: categories, tools and guides are plain links. The script adds what depends on the time.
import { CATEGORIES } from "../categories.js";
import { h } from "../dom.js";
import { formatMoney, formatNumber, formatWhen, path, plural, t } from "../i18n.js";
import { bestOffer, rankOffers } from "../pricing.js";
import { loadHome } from "../store.js";
import { art } from "../art.js";
import { card, ltr, productUrl, storeName } from "../ui.js";

export default async function home() {
  const hall = document.querySelector("#hall");
  if (hall) import("../hall/index.js").then(({ initHall }) => initHall(hall)).catch(() => {}); // The picture and its links stay.
  for (const form of document.querySelectorAll("form[data-plan]")) form.addEventListener("submit", (event) => {
    event.preventDefault();
    location.href = path(`/recommend/?${new URLSearchParams([...new FormData(form)].filter(([, value]) => value))}`);
  });
  // One video at a time.
  const videos = [...document.querySelectorAll(".video video")];
  for (const video of videos) video.addEventListener("play", () => { for (const other of videos) if (other !== video) other.pause(); });
  for (const link of document.querySelectorAll(".tile")) link.addEventListener("click", () => { globalThis.entering = true; });
  // A phone shows the first categories. The rest open in place, and the keyboard goes on from the first new one.
  const more = document.querySelector("#more-tiles");
  more?.addEventListener("click", () => {
    const list = more.previousElementSibling;
    const first = [...list.children].find((item) => getComputedStyle(item).display === "none");
    list.classList.add("all");
    more.hidden = true;
    first?.querySelector("a").focus({ preventScroll: true });
  });
  const rail = document.querySelector("#picks");
  for (const move of document.querySelectorAll("[data-move]")) move.addEventListener("click", () => rail.scrollBy({ left: Number(move.dataset.move) * (document.dir === "rtl" ? -1 : 1) * rail.clientWidth * 0.8, behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth" }));
  const facts = document.querySelector("#facts");
  if (!facts) return;
  const { newest, categories, retailers, rules, picks, across, shops = [] } = await loadHome();
  const fresh = newest && Date.now() - Date.parse(newest) < rules.freshnessHours * 3_600_000;
  const total = Object.values(categories).reduce((sum, category) => sum + category.products, 0);
  const versions = Object.values(categories).reduce((sum, category) => sum + category.versions, 0);
  const selling = shops.map((id) => retailers.find((retailer) => retailer.id === id)).filter((retailer) => retailer?.enabled);
  const stores = selling.length;
  if (fresh && stores > 1) {
    document.querySelector("#shops").replaceChildren(...selling.map((retailer) => h("li", {}, h("bdi", {}, storeName(retailer)))));
    document.querySelector("#shops-block").hidden = false;
  }
  facts.replaceChildren(...(fresh ? [plural("home.facts.products", versions, { models: formatNumber(total) }), plural("home.facts.stores", stores), t("home.facts.checked", { time: formatWhen(newest) })] : [t("home.facts.stale")]).map((text) => h("li", {}, text)));

  const shown = picks.filter((product) => bestOffer(product, rules));
  const order = Object.keys(CATEGORIES);
  if (shown.length) {
    document.querySelector("#picks").replaceChildren(...shown.sort((a, b) => order.indexOf(a.category) - order.indexOf(b.category)).map((product) => card(product, rules)));
    document.querySelector("#picks-block").hidden = false;
  }
  const rows = across.map((product) => ({ product, offers: rankOffers(product.offers, rules).filter(({ offer }, index, rows) => offer.price.state === "fresh" && rows.findIndex((row) => row.offer.retailerId === offer.retailerId) === index) })).filter(({ offers }) => offers.length > 1).slice(0, 6);
  if (!rows.length) return;
  document.querySelector("#across").replaceChildren(...rows.map(({ product, offers }) => {
    const amounts = offers.map(({ offer }) => offer.price.price);
    const gap = Math.max(...amounts) - Math.min(...amounts);
    return h("li", {},
      h("div", { class: "slot-art" }, art(product)),
      h("h3", {}, ltr(product.title, "a", { href: productUrl(product.id, product.category) })),
      h("ul", {}, ...offers.slice(0, 3).map(({ offer }, index) => h("li", { class: index ? null : "first" }, h("span", {}, h("bdi", {}, storeName(offer.retailer)), offer.record.importer && h("small", {}, t(`importer.${offer.record.importer}`))), h("strong", {}, formatMoney(offer.price.price, offer.price.currency))))),
      h("p", { class: "gap" }, gap ? `${t("home.across.gap")}: ${formatMoney(gap, "ILS")}` : t("home.across.same"), " ", h("a", { href: `${productUrl(product.id, product.category)}#offers`, "aria-label": `${t("card.prices", { count: offers.length })}: ${product.name}` }, t("card.prices", { count: offers.length }))));
  }));
  document.querySelector("#across-block").hidden = false;
}
