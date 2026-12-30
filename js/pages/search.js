import { h } from "../dom.js";
import { plural, t } from "../i18n.js";
import { indexEntries, search as find } from "../search.js";
import { loadByIds, loadIndex } from "../store.js";
import { card, catName, emptyState, link } from "../ui.js";

const LIMIT = 48;
export default async function search(root) {
  const query = (new URLSearchParams(location.search).get("q") ?? "").trim().slice(0, 80);
  document.querySelector("#q").value = query;
  if (!query) return root.replaceChildren(h("p", {}, t("search.start")));
  document.title = `${query} | EZPC`;
  const results = find(indexEntries(await loadIndex()), query);
  if (!results.length) return root.replaceChildren(emptyState(t("search.empty.title"), t("search.empty.text"), link(t("nav.components"), "/components/"), link(catName("phone"), "/phones/"), link(catName("monitor"), "/monitors/")));
  const { found, rules } = await loadByIds(results.slice(0, LIMIT).map((entry) => entry.id));
  root.replaceChildren(h("p", { class: "count", role: "status" }, `${plural("filter.count", results.length)} · `, h("bdi", {}, query)), h("div", { class: "grid" }, ...found.map((product) => card(product, rules, { heading: "h2" }))));
}
