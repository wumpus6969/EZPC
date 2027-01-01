// The page works without this script: categories, tools and guides are plain links. The script adds what depends on the time.
import { CATEGORIES } from "../categories.js";
import { h } from "../dom.js";
import { onChange, quick } from "../graphics.js";
import { formatMoney, formatNumber, formatWhen, plural, t } from "../i18n.js";
import { bestOffer, rankOffers, samePack, sellerOf } from "../pricing.js";
import { loadHome } from "../store.js";
import { art, stamp } from "../art.js";
import { card, ltr, productUrl, storeName } from "../ui.js";

export default async function home() {
  const hall = document.querySelector("#hall");
  if (hall) import("../hall/index.js").then(({ initHall }) => initHall(hall)).catch(() => {}); // The picture and its links stay.
  // One video at a time.
  const videos = [...document.querySelectorAll(".video video")];
  for (const video of videos) video.addEventListener("play", () => { for (const other of videos) if (other !== video) other.pause(); });
  const rail = document.querySelector("#picks");
  for (const move of document.querySelectorAll("[data-move]")) move.addEventListener("click", () => rail.scrollBy({ left: Number(move.dataset.move) * (document.dir === "rtl" ? -1 : 1) * rail.clientWidth * 0.8, behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth" }));
  const facts = document.querySelector("#facts");
  if (!facts) return;
  const { newest, categories, retailers, rules, picks, across, low = {}, tour = [], shops = [] } = await loadHome().catch((error) => { initRooms(); throw error; });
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
  initRooms();
  if (fresh) for (const place of document.querySelectorAll("[data-low]")) if (low[place.dataset.low]) place.textContent = t("home.rooms.low", { amount: formatMoney(low[place.dataset.low], "ILS") });
  const section = document.querySelector("#tour");
  if (section) import("../home-tour.js").then(({ initTour }) => initTour(section, { tour, rules })).catch((error) => console.warn(error));
  const order = Object.keys(CATEGORIES);
  if (shown.length) {
    document.querySelector("#picks").replaceChildren(...shown.sort((a, b) => order.indexOf(a.category) - order.indexOf(b.category)).map((product) => card(product, rules)));
    document.querySelector("#picks-block").hidden = false;
  }
  // Only offers that can be compared: this model, new, in shops here, checked in the last day, one from each shop.
  const same = (product) => { const list = rankOffers(product.offers, rules).filter(({ offer }) => offer.price.state === "fresh" && offer.retailer.region === "IL" && !["used", "refurbished"].includes(offer.record.condition)).sort((a, b) => a.offer.price.price - b.offer.price.price); return list.filter((row, index) => samePack(product, list[0], row) && list.findIndex((other) => sellerOf(other.offer.retailer) === sellerOf(row.offer.retailer)) === index); };
  const rows = across.map((product) => { const offers = same(product), least = offers[0]?.offer.price.price, most = offers.at(-1)?.offer.price.price; return { product, offers, least, most, gap: most - least }; }).filter(({ offers, gap, least, most }) => offers.length > 2 && gap > 0 && most / least < 1.5).sort((a, b) => b.gap / b.most - a.gap / a.most).slice(0, 6);
  if (!rows.length) return;
  const widest = Math.max(...rows.map(({ gap, least }) => gap / least));
  const importer = ({ offer }) => (["official", "parallel"].includes(offer.record.importer) ? h("small", {}, t(`importer.${offer.record.importer}`)) : null);
  document.querySelector("#across").replaceChildren(...rows.map(({ product, offers, least, most, gap }) => {
    const beam = h("div", { class: "beam" }, h("i", { "aria-hidden": "true" }), h("span", {}, formatMoney(least, "ILS"), importer(offers[0])), h("span", {}, formatMoney(most, "ILS"), importer(offers.at(-1))));
    beam.style.setProperty("--w", (0.34 + 0.66 * (gap / least / widest)).toFixed(3)); // The length of the light is the size of the gap.
    return h("li", {}, h("a", { class: "gap", href: `${productUrl(product.id, product.category)}#offers` }, h("span", { class: "gap-art" }, art(product)),
      h("span", { class: "gap-name" }, h("strong", {}, ltr(product.title)), h("small", {}, `${t(`cat.${product.category}.one`)}, ${t("home.across.stores", { count: offers.length })}`)), beam,
      h("span", { class: "save" }, h("small", {}, t("home.across.save")), h("strong", {}, formatMoney(gap, "ILS")), h("small", {}, t("home.across.share", { share: Math.round((gap / most) * 100) })))));
  }));
  document.querySelector("#across-block").hidden = false;
}

// The products on the wall turn as the page moves, down and back up, and under the pointer. Each is a sheet of 12 pictures
// that loads shortly before it is seen. Without it the plain picture stays.
function initRooms() {
  const rooms = [...document.querySelectorAll("[data-room]")];
  if (!rooms.length) return;
  const LAST = 11;
  const seen = new Set();
  const frame = (room, k) => { const at = Math.max(0, Math.min(LAST, Math.round(k))); if (room.at === at) return; room.at = at; room.spin.style.backgroundPosition = `${((at % 4) / 3) * 100}% ${(Math.floor(at / 4) / 2) * 100}%`; };
  const wake = (room) => {
    if (room.spin || quick() || navigator.connection?.saveData) return;
    const sheet = new Image();
    sheet.onload = () => { room.spin = h("span", { class: "spin", "aria-hidden": "true" }); room.spin.style.backgroundImage = `url("${sheet.src}")`; frame(room, 7); room.querySelector(".room-art").append(room.spin); room.classList.add("turns"); };
    sheet.src = stamp(`/assets/spin/${room.dataset.room}.webp`);
  };
  const near = new IntersectionObserver((entries) => { for (const { target, isIntersecting } of entries) { if (isIntersecting) { seen.add(target); wake(target); } else seen.delete(target); } }, { rootMargin: "300px 0px" });
  for (const room of rooms) {
    near.observe(room);
    room.addEventListener("pointermove", (event) => {
      if (event.pointerType !== "mouse" || quick()) return;
      const { left, top, width, height } = room.getBoundingClientRect(), x = (event.clientX - left) / width, y = (event.clientY - top) / height;
      if (room.spin) frame(room, x * LAST);
      for (const [name, value] of [["--x", `${x * 100}%`], ["--y", `${y * 100}%`], ["--px", `${(x - 0.5) * 14}px`], ["--py", `${(y - 0.5) * 10}px`]]) room.style.setProperty(name, value);
    });
  }
  let asleep = 0;
  addEventListener("scroll", () => {
    if (quick()) return;
    asleep ||= requestAnimationFrame(() => { asleep = 0; for (const room of seen) if (room.spin && !room.matches(":hover")) { const { top, height } = room.getBoundingClientRect(); frame(room, (1 - (top + height / 2) / innerHeight) * LAST); } });
  }, { passive: true });
  onChange(() => { for (const room of rooms) { if (quick()) { room.spin?.remove(); room.spin = null; room.at = null; room.classList.remove("turns"); } else if (seen.has(room)) wake(room); } });
}
