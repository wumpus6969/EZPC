import { art } from "../art.js";
import { h } from "../dom.js";
import { formatSpec } from "../format.js";
import { t } from "../i18n.js";
import { bestOffer } from "../pricing.js";
import { COMPARE_LIMIT, readList, writeList } from "../saved.js";
import { loadByIds } from "../store.js";
import { button, buyLink, catName, copyLink, emptyState, link, ltr, priceBlock, productUrl, value } from "../ui.js";

export default async function compare(root) {
  const shared = new URLSearchParams(location.search).get("ids");
  let ids = (shared ? shared.split(",") : readList("compare")).slice(0, COMPARE_LIMIT);
  let onlyDifferent = false;
  const { found, rules } = ids.length ? await loadByIds(ids) : { found: [], rules: {} };
  const paint = () => {
    const all = found.filter((product) => ids.includes(product.id));
    const category = all[0]?.category;
    const items = all.filter((product) => product.category === category);
    if (!items.length) {
      root.replaceChildren(emptyState(t("compare.empty.title"), t("compare.empty.text"), link(t("nav.components"), "/components/"), link(catName("phone"), "/phones/")));
      return;
    }
    history.replaceState(history.state, "", `?ids=${items.map((product) => product.id).join(",")}`);
    const remove = (product) => { ids = ids.filter((id) => id !== product.id); if (!shared) writeList("compare", ids); if (!ids.length) history.replaceState(history.state, "", location.pathname); paint(); };
    const keys = [...new Set(items.flatMap((product) => Object.keys(product.specs)))];
    const rows = keys.map((key) => {
      const texts = items.map((product) => (product.specs[key] ? formatSpec(key, product.specs[key].value) : null));
      return { key, texts, different: new Set(texts.filter((text) => text !== null)).size > 1 };
    }).filter((row) => !onlyDifferent || row.different);
    root.replaceChildren(...[
      all.length > items.length && h("p", { class: "notice" }, t("compare.mixed", { category: catName(category) })),
      items.length === 1 && h("p", { class: "notice" }, t("compare.one")),
      h("div", { class: "row" }, h("div", { class: "check" }, h("input", { type: "checkbox", id: "diff", checked: onlyDifferent, onchange: (event) => { onlyDifferent = event.target.checked; paint(); document.querySelector("#diff").focus(); } }), h("label", { for: "diff" }, t("compare.diffOnly"))), button(t("compare.share"), () => copyLink(location.href)), button(t("compare.clear"), () => { writeList("compare", []); ids = []; history.replaceState(history.state, "", location.pathname); paint(); })),
      h("div", { class: "scroll", tabindex: "0", role: "group", "aria-label": t("compare.table") }, h("table", { class: "table compare" },
        h("caption", { class: "sr" }, t("compare.table")),
        h("thead", {}, h("tr", {}, h("th", { scope: "col" }, t("product.spec")), ...items.map((product) => h("th", { scope: "col" }, h("div", { class: "card-art" }, art(product), h("span", { class: "art-mark" }, t("card.art"))), ltr(product.name, "a", { href: productUrl(product.id, product.category) }), button(t("compare.removeShort"), () => remove(product), { class: "chip", "aria-label": t("compare.remove", { name: product.name }) }))))),
        h("tbody", {}, h("tr", {}, h("th", { scope: "row" }, t("compare.price")), ...items.map((product) => h("td", {}, priceBlock(product, rules), bestOffer(product, rules) && buyLink(bestOffer(product, rules).offer, product.name, { class: "text-link" })))),
          ...rows.map(({ key, texts, different }) => h("tr", { class: different && items.length > 1 ? "differs" : null }, h("th", { scope: "row" }, t(`spec.${key}`), different && items.length > 1 && h("span", { class: "tag" }, t("compare.differs"))), ...texts.map((text) => h("td", {}, text === null ? h("span", { class: "muted" }, t("compare.unknown")) : value(text)))))))),
    ].filter(Boolean));
  };
  paint();
}
