import { h } from "../dom.js";
import { t } from "../i18n.js";
import { readList, writeList } from "../saved.js";
import { loadByIds } from "../store.js";
import { button, card, emptyState, link } from "../ui.js";

export default async function saved(root) {
  const ids = readList("saved");
  const { found, rules } = ids.length ? await loadByIds(ids) : { found: [], rules: {} };
  const empty = () => root.replaceChildren(emptyState(t("saved.empty.title"), t("saved.empty.text"), link(t("saved.browse"), "/components/")));
  if (!found.length) return empty();
  root.replaceChildren(h("p", { class: "row" }, button(t("saved.clear"), () => { writeList("saved", []); empty(); })), h("div", { class: "grid" }, ...found.map((product) => card(product, rules, { heading: "h2" }))));
}
