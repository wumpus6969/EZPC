import { buildCost, decode, emptyBuild, encode, loadBuild, saveBuild } from "../build-state.js";
import { BUILD_SLOTS, CATEGORIES } from "../categories.js";
import { checkBuild, nextActions } from "../compat.js";
import { h } from "../dom.js";
import { formatMoney, plural, t } from "../i18n.js";
import { bestOffer } from "../pricing.js";
import { search } from "../search.js";
import { verifiedShare } from "../store-core.js";
import { loadCategories } from "../store.js";
import { announce, button, copyLink, icon, ltr, priceBlock, productUrl, specRows } from "../ui.js";

const PICKER_LIMIT = 40;
const one = (slot) => t(`cat.${slot}.one`);

export default async function builder(root) {
  const { products, byId, rules } = await loadCategories(BUILD_SLOTS);
  for (const product of products) product.text = `${product.manufacturer} ${product.name} ${product.mpn ?? ""}`;
  const priceOf = (product) => bestOffer(product, rules)?.cost.ils ?? null;
  const params = new URLSearchParams(location.search);
  const shared = decode(params);
  const mine = loadBuild();
  let build = shared ?? mine;
  const parts = () => Object.fromEntries(BUILD_SLOTS.map((slot) => [slot, byId.get(build.parts[slot])]).filter(([, product]) => product));
  if (Object.values(build.parts).some((id) => !byId.has(id))) {
    build.parts = Object.fromEntries(Object.entries(build.parts).filter(([, id]) => byId.has(id)));
    announce(t("builder.unknownPart"));
  }

  const slots = h("ul", { class: "slots" });
  const result = h("section", { class: "result", "aria-labelledby": "result-title" });
  const store = () => { if (!saveBuild(build)) history.replaceState(null, "", `?${encode(build)}`); };
  const update = (focus) => {
    if (location.search) history.replaceState(null, "", location.pathname);
    store();
    paint();
    if (focus) document.querySelector(focus)?.focus();
  };

  const dialog = h("dialog", { class: "picker", "aria-labelledby": "picker-title" });
  dialog.addEventListener("click", (event) => { if (event.target === dialog) dialog.close(); });
  function openPicker(slot) {
    const others = parts();
    delete others[slot];
    // Conflicts are worked out against the parts already chosen.
    const base = new Set(checkBuild(others).checks.filter((check) => check.status === "incompatible").map((check) => check.id));
    const options = products.filter((product) => product.category === slot).map((product) => ({ product, conflict: checkBuild({ ...others, [slot]: product }).checks.find((check) => check.status === "incompatible" && !base.has(check.id)) ?? null })).sort((a, b) => (a.conflict ? 1 : 0) - (b.conflict ? 1 : 0) || verifiedShare(b.product).verified - verifiedShare(a.product).verified);
    let query = "";
    let fitting = true;
    const list = h("ul", { class: "picker-list" });
    const status = h("p", { class: "muted", role: "status" });
    const paintList = () => {
      const allowed = query ? new Set(search(options.map(({ product }) => product), query)) : null;
      const shown = options.filter(({ product, conflict }) => (!fitting || !conflict) && (!allowed || allowed.has(product)));
      status.textContent = !shown.length ? t("picker.none") : shown.length > PICKER_LIMIT ? t("picker.more", { shown: PICKER_LIMIT, count: shown.length }) : plural("filter.count", shown.length);
      list.replaceChildren(...shown.slice(0, PICKER_LIMIT).map(({ product, conflict }) => h("li", {}, h("button", { type: "button", class: "pick", onclick: () => { build.parts[slot] = product.id; delete build.prices[slot]; dialog.close(); update(`#change-${slot}`); } }, h("strong", {}, ltr(product.name)), h("span", { class: "pick-specs" }, ...CATEGORIES[slot].key.filter((key) => product.specs[key]).slice(0, 3).map((key) => specRows(product, [key])[0].lastChild.firstChild)), h("span", { class: conflict ? "bad" : "muted" }, conflict ? t("picker.conflict", { reason: conflict.message }) : t("picker.ok"))))));
    };
    dialog.replaceChildren(
      h("div", { class: "picker-head" }, h("h2", { id: "picker-title" }, t("picker.title", { part: one(slot) })), button(t("picker.close"), () => dialog.close())),
      h("div", { class: "field" }, h("label", { for: "picker-q" }, t("picker.search", { part: one(slot) })), h("input", { id: "picker-q", type: "search", autocomplete: "off", oninput: (event) => { query = event.target.value; paintList(); } })),
      h("div", { class: "check" }, h("input", { type: "checkbox", id: "picker-fit", checked: true, onchange: (event) => { fitting = event.target.checked; paintList(); } }), h("label", { for: "picker-fit" }, t("picker.fit"))),
      status, list);
    paintList();
    dialog.showModal();
    document.querySelector("#picker-q").focus();
  }

  const paintSlots = () => slots.replaceChildren(...BUILD_SLOTS.map((slot) => {
    const product = byId.get(build.parts[slot]);
    const owned = build.owned.includes(slot);
    const priced = product && priceOf(product) !== null;
    return h("li", { class: product ? "slot filled" : "slot" }, icon(CATEGORIES[slot].icon, { width: 32, height: 32 }),
      h("div", { class: "slot-main" }, h("h3", {}, one(slot)), product ? ltr(product.name, "a", { href: productUrl(product.id) }) : slot === "gpu" ? h("p", { class: "muted" }, t("builder.optional")) : null),
      h("div", { class: "slot-actions" },
        product ? [button(t("builder.change"), () => openPicker(slot), { id: `change-${slot}`, "aria-label": t("builder.change.label", { part: one(slot) }) }), button(t("builder.remove"), () => { delete build.parts[slot]; delete build.prices[slot]; build.owned = build.owned.filter((item) => item !== slot); update(`#change-${slot}`); }, { "aria-label": t("builder.remove.label", { part: one(slot) }) })] : button(t("builder.choose", { part: one(slot) }), () => openPicker(slot), { id: `change-${slot}`, class: "button primary" })),
      product && h("div", { class: "slot-extra" },
        h("div", { class: "check" }, h("input", { type: "checkbox", id: `own-${slot}`, checked: owned, "aria-label": t("builder.owned.label", { part: one(slot) }), onchange: (event) => { build.owned = event.target.checked ? [...build.owned, slot] : build.owned.filter((item) => item !== slot); update(`#own-${slot}`); } }), h("label", { for: `own-${slot}` }, t("builder.owned"))),
        !owned && (priced ? priceBlock(product, rules) : h("div", { class: "field inline" }, h("label", { for: `price-${slot}` }, t("builder.price")), h("input", { id: `price-${slot}`, type: "number", inputmode: "numeric", min: "1", max: "999999", value: build.prices[slot] ?? "", "aria-label": t("builder.price.label", { part: one(slot) }), onchange: (event) => { const value = Number(event.target.value); if (value > 0 && value < 1_000_000) build.prices[slot] = value; else delete build.prices[slot]; store(); paintResult(); } })))));
  }));

  function paintResult() {
    const chosen = parts();
    if (!Object.keys(chosen).length) {
      result.replaceChildren(h("h2", { id: "result-title" }, t("builder.result")), h("p", {}, t("builder.empty")), h("p", {}, h("a", { href: "/recommend/" }, t("builder.recommend"))));
      return;
    }
    const check = checkBuild(chosen);
    const open = check.checks.filter((item) => ["missing", "unverified"].includes(item.status)).length;
    const cost = buildCost(build, chosen, priceOf);
    const text = check.status === "not-verified" ? plural("builder.verdict.not-verified.text", open) : check.status === "incomplete" ? t("builder.verdict.incomplete.text") : t(`builder.verdict.${check.status}.text`);
    const actions = nextActions(check);
    const details = result.querySelector("details")?.open;
    result.replaceChildren(
      h("h2", { id: "result-title", class: "sr" }, t("builder.result")),
      h("div", { class: `verdict verdict-${check.status}`, role: "status" }, h("strong", {}, t(`builder.verdict.${check.status}`)), h("p", {}, text)),
      ...(actions.length ? [h("h3", {}, t("builder.actions")), h("ol", { class: "actions" }, ...actions.map((action) => h("li", {}, action.text)))] : []),
      h("dl", { class: "sheet cost" }, h("div", { class: "total" }, h("dt", {}, t("builder.cost")), h("dd", {}, formatMoney(cost.known, "ILS")))),
      ...[cost.lines.some((line) => line.source === "typed") && h("p", { class: "muted" }, t("builder.cost.typed")),
        cost.missing.length > 0 && h("p", { class: "muted" }, t("builder.cost.missing", { list: cost.missing.map(one).join(", ") }))].filter(Boolean),
      h("div", { class: "field inline" }, h("label", { for: "budget" }, t("builder.budget")), h("input", { id: "budget", type: "number", inputmode: "numeric", min: "1", max: "999999", value: build.budget ?? "", onchange: (event) => { const value = Number(event.target.value); build.budget = value > 0 && value < 1_000_000 ? value : null; store(); paintResult(); document.querySelector("#budget").focus(); } })),
      ...(build.budget ? [h("p", { class: cost.overBudget ? "bad" : "muted" }, cost.overBudget ? t("builder.cost.over", { amount: formatMoney(cost.known - build.budget, "ILS") }) : t(cost.missing.length ? "builder.cost.left" : "builder.cost.leftAll", { amount: formatMoney(build.budget - cost.known, "ILS") }))] : []),
      ...(check.checks.length ? [h("details", { open: details }, h("summary", {}, t("builder.details", { count: check.checks.length })), h("ul", { class: "checks" }, ...check.checks.map((item) => h("li", {}, h("span", { class: `state state-${item.status}` }, t(`status.${item.status}`)), h("div", {}, h("strong", {}, item.label), h("p", {}, item.message))))), h("h4", {}, t("builder.notChecked")), h("p", { class: "muted" }, t("builder.notChecked.text")))] : []),
      h("div", { class: "row" }, button(t("builder.share"), () => copyLink(`${location.origin}${location.pathname}?${encode(build, { prices: false })}`)), button(t("builder.clear"), () => { const before = build; build = emptyBuild(); update("#change-cpu"); announce(t("builder.cleared"), button(t("builder.undo"), () => { build = before; update("#change-cpu"); })); })),
      h("p", { class: "muted" }, t("builder.share.note")));
  }
  const paint = () => { paintSlots(); paintResult(); };
  const notice = shared && Object.keys(mine.parts).length && encode(mine).toString() !== encode(shared).toString() ? h("p", { class: "notice" }, `${t("builder.loaded")}. `, button(t("builder.keepMine"), () => { build = mine; notice.remove(); update("#change-cpu"); }, { class: "chip" })) : null;
  root.replaceChildren(...(notice ? [notice] : []), h("div", { class: "builder" }, h("section", { "aria-labelledby": "parts-title" }, h("h2", { id: "parts-title", class: "sr" }, t("builder.parts")), slots), result), dialog);
  paint();
}
