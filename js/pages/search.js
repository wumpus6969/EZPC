import { h } from "../dom.js";
import { formatNumber, plural, t } from "../i18n.js";
import { bestOffer } from "../pricing.js";
import { indexEntries, search as find } from "../search.js";
import { groupVersions } from "../store-core.js";
import { loadByIds, loadIndex } from "../store.js";
import { card, catName, emptyState, link, ltr, productUrl } from "../ui.js";

const LIMIT = 60;
const SPECS_LIMIT = 30;
export default async function search(root) {
  const query = (new URLSearchParams(location.search).get("q") ?? "").trim().slice(0, 80);
  document.querySelector("#q").value = query;
  if (!query) return root.replaceChildren(h("p", {}, t("search.start")));
  document.title = `${query} | EZPC`;
  const results = find(indexEntries(await loadIndex()), query);
  if (!results.length) return root.replaceChildren(emptyState(t("search.empty.title"), t("search.empty.text"), link(t("nav.components"), "/components/"), link(catName("phone"), "/phones/"), link(catName("monitor"), "/monitors/")));
  const selling = results.filter((entry) => entry.sold);
  const { found, rules } = selling.length ? await loadByIds(selling.slice(0, LIMIT).map((entry) => entry.id)) : { found: [], rules: {} };
  // The index is written once a day, so an offer can have expired since. The page itself decides.
  const priceOf = (product) => bestOffer(product, rules)?.price ?? null;
  const cards = groupVersions(found.filter((product) => priceOf(product) !== null), priceOf);
  const expired = found.filter((product) => priceOf(product) === null);
  const rest = [...expired, ...results.filter((entry) => !entry.sold)];
  root.replaceChildren(...[
    h("p", { class: "count", role: "status" }, `${plural("filter.count", results.length)} · `, h("bdi", {}, query)),
    cards.length > 0 && h("div", { class: "grid" }, ...cards.map((product) => card(product, rules, { heading: "h2" }))),
    rest.length > 0 && h("details", { class: "only-specs", open: !cards.length }, h("summary", {}, t("search.only", { count: formatNumber(rest.length) })), h("p", { class: "muted" }, t("search.only.note")), h("ul", {}, ...rest.slice(0, SPECS_LIMIT).map((entry) => h("li", {}, ltr(entry.name, "a", { href: productUrl(entry.id) }))))),
  ].filter(Boolean));
}
