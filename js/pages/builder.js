import { buildCost, decode, emptyBuild, encode, loadBuild, saveBuild } from "../build-state.js";
import { BUILD_SLOTS, filtersOf } from "../categories.js";
import { checkBuild, nextActions } from "../compat.js";
import { h } from "../dom.js";
import { cleared, filterChips, filterGroups, valueLabel, withLimit, withValue } from "../filter-panel.js";
import { apply, facets, inStock, readState } from "../filters.js";
import { formatMoney, path, plural, t } from "../i18n.js";
import { art } from "../art.js";
import { play, run } from "../motion.js";
import { bestOffer } from "../pricing.js";
import { search } from "../search.js";
import { loadCategories } from "../store.js";
import { announce, button, buyLink, copyLink, field, ltr, priceBlock, productUrl, specLine } from "../ui.js";

const PICKER_LIMIT = 40;
// The parts that each check is about, to mark them in the drawing.
const ABOUT = { cpu: ["cpu", "motherboard"], memory: ["memory", "motherboard"], board: ["motherboard", "case"], gpu: ["gpu", "case"], cooler: ["cooler"], psu: ["psu"], storage: ["storage"], display: ["cpu"] };
const one = (slot) => t(`cat.${slot}.one`);
const STATES = ["incompatible", "missing", "unverified", "compatible"]; // The most serious one speaks for the part.
const aboutPart = (slot, checks) => checks.filter((check) => ABOUT[check.id.split("-")[0]]?.includes(slot));
const stateOf = (slot, checks) => STATES.find((state) => aboutPart(slot, checks).some((check) => check.status === state)) ?? null;

export default async function builder(root) {
  let { products, byId, rules, retailers } = await loadCategories(BUILD_SLOTS);
  let everything = false;
  const prices = new Map();
  const priceOf = (product) => {
    if (!prices.has(product.id)) prices.set(product.id, bestOffer(product, rules)?.price ?? null);
    return prices.get(product.id);
  };
  // Models that no shop offers now are loaded only when they are needed: an owned part, or an older link.
  const loadAll = async () => {
    if (everything) return;
    ({ products, byId, rules } = await loadCategories(BUILD_SLOTS, { all: true }));
    everything = true;
    prices.clear();
  };
  const params = new URLSearchParams(location.search);
  const shared = decode(params);
  const mine = loadBuild();
  let build = shared ?? mine;
  const parts = () => Object.fromEntries(BUILD_SLOTS.map((slot) => [slot, byId.get(build.parts[slot])]).filter(([, product]) => product));
  const unknown = () => Object.values(build.parts).some((id) => !byId.has(id));
  if (unknown()) await loadAll();
  if (unknown()) {
    build.parts = Object.fromEntries(Object.entries(build.parts).filter(([, id]) => byId.has(id)));
    announce(t("builder.unknownPart"));
  }

  const slots = h("ul", { class: "slots" });
  const steps = h("div", { class: "steps" });
  let shown = null; // What the page showed last, so that only what changed moves.
  const result = h("section", { class: "result", "aria-labelledby": "result-title" });
  const store = () => { if (!saveBuild(build)) history.replaceState(history.state, "", `?${encode(build)}`); };
  const update = (focus) => {
    if (location.search) history.replaceState(history.state, "", location.pathname);
    store();
    paint();
    if (focus) document.querySelector(focus)?.focus();
  };

  const dialog = h("dialog", { class: "picker", "aria-labelledby": "picker-title" });
  dialog.addEventListener("click", (event) => { if (event.target === dialog) dialog.close(); });
  function openPicker(slot, { max = null } = {}) {
    const others = parts();
    delete others[slot];
    // Conflicts are worked out against the parts already chosen.
    const base = new Set(checkBuild(others).checks.filter((check) => check.status === "incompatible").map((check) => check.id));
    const listOptions = () => products.filter((product) => product.category === slot).map((product) => {
      product.text ??= `${product.manufacturer} ${product.name} ${product.mpn ?? ""}`;
      return { product, conflict: checkBuild({ ...others, [slot]: product }).checks.find((check) => check.status === "incompatible" && !base.has(check.id)) ?? null };
    }).sort((a, b) => (a.conflict ? 1 : 0) - (b.conflict ? 1 : 0) || (priceOf(a.product) ?? Infinity) - (priceOf(b.product) ?? Infinity) || a.product.name.localeCompare(b.product.name));
    let options = listOptions();
    let query = "";
    let fitting = true;
    let all = false;
    const definition = filtersOf(slot);
    const label = valueLabel(retailers);
    let state = { ...readState(new URLSearchParams(), definition), ...(max && { max }) };
    const list = h("ul", { class: "picker-list" });
    const status = h("p", { class: "muted", role: "status", tabindex: "-1" });
    const active = h("ul", { class: "active-filters", "aria-label": t("filter.active") });
    const groups = h("div", { class: "filters" });
    const from = document.activeElement?.closest?.(".scene") ? `#scene-${slot}` : `#change-${slot}`;
    const choose = (product) => { build.parts[slot] = product.id; delete build.prices[slot]; dialog.close(); update(from); };
    const row = ({ product, conflict }) => {
      const price = priceOf(product);
      return h("li", {}, h("button", { type: "button", class: "pick", onclick: () => choose(product) },
        h("span", { class: "slot-art" }, art(product)),
        h("span", { class: "pick-text" }, h("strong", {}, ltr(product.name)), specLine(product, 3, "span"), conflict && h("span", { class: "bad" }, t("picker.conflict", { reason: conflict.message }))),
        h("span", { class: "pick-price" }, price === null ? h("span", { class: "muted" }, t("price.none")) : h("strong", {}, formatMoney(price, "ILS")))));
    };
    const commit = (patch) => {
      state = { ...state, ...patch };
      for (const key of ["min", "max"]) if (!state[key]) price[key].value = "";
      paintList();
      main.scrollTop = 0;
    };
    const onValue = (key, value, on) => commit(withValue(state, key, value, on));
    const onLimit = (key, limit) => commit(withLimit(state, key, limit));
    const clear = () => commit(cleared(state));
    // The price fields are made once: the list follows while an amount is typed.
    const priceInput = (key) => h("input", { type: "number", inputmode: "numeric", min: "1", max: "999999", id: `picker-${key}`, "aria-label": t(`filter.price.${key}`), placeholder: t(`filter.price.${key}`), oninput: (event) => { const amount = Math.round(Number(event.target.value)); state = { ...state, [key]: amount > 0 && amount < 1_000_000 ? amount : null }; paintList(); } });
    const price = { min: priceInput("min"), max: priceInput("max") };
    if (max) price.max.value = max;

    // Rebuilding the groups must not lose the keyboard position or the place in a long list.
    const paintGroups = (pool) => {
      const focused = groups.contains(document.activeElement) ? document.activeElement.id : null;
      const before = new Map([...groups.querySelectorAll("details")].map((item) => [item.dataset.key, { open: item.open, top: item.querySelector("fieldset").scrollTop }]));
      const known = options.map(({ product }) => product);
      // What a shop is called and who made the part come after the facts of the part itself.
      const rows = facets(pool, state, definition, null, priceOf, known).sort((a, b) => ["brand", "store"].indexOf(a.key) - ["brand", "store"].indexOf(b.key))
        .map((group) => (group.options ? { ...group, options: group.options.filter(({ value, count }) => count || state.values[group.key].includes(value)) } : group))
        .filter((group) => !group.options || group.options.length > 1 || state.values[group.key].length);
      groups.replaceChildren(...filterGroups(rows, state, { prefix: "picker-", label, isOpen: (key, index, used) => before.get(key)?.open ?? (index < 2 || used), onValue, onLimit }),
        ...(pool.some((product) => !inStock(product)) || state.stock ? [check("picker-stock", t("filter.stock"), state.stock, (event) => commit({ stock: event.target.checked }))] : []));
      for (const item of groups.querySelectorAll("details")) item.querySelector("fieldset").scrollTop = before.get(item.dataset.key)?.top ?? 0;
      if (focused) document.getElementById(focused)?.focus({ preventScroll: true });
    };
    const paintList = () => {
      const allowed = query ? new Set(search(options.map(({ product }) => product), query)) : null;
      const pool = options.filter(({ product, conflict }) => (!fitting || !conflict) && (all || priceOf(product) !== null) && (!allowed || allowed.has(product)));
      const matching = new Set(apply(pool.map(({ product }) => product), state, definition, { priceOf }));
      const shown = pool.filter(({ product }) => matching.has(product));
      paintGroups(pool.map(({ product }) => product));
      const chips = filterChips(state, definition, { label, focus: () => status.focus({ preventScroll: true }), onValue, onLimit, commit });
      active.hidden = !chips.length;
      active.replaceChildren(...chips, h("li", {}, h("button", { type: "button", class: "chip", id: "picker-clear", onclick: () => { clear(); status.focus({ preventScroll: true }); } }, t("filter.clear"))));
      opener.textContent = chips.length ? `${t("filter.title")} (${chips.length})` : t("filter.title");
      done.textContent = t("filter.done.count", { results: plural("filter.count", shown.length) });
      status.textContent = !shown.length ? t(chips.length ? "filter.none.title" : "picker.none") : `${shown.length > PICKER_LIMIT ? t("picker.more", { shown: PICKER_LIMIT, count: shown.length }) : `${plural("filter.count", shown.length)},`} ${t("picker.sort")}`;
      list.replaceChildren(...shown.slice(0, PICKER_LIMIT).map(row));
    };
    const check = (id, label, checked, onchange) => h("div", { class: "check" }, h("input", { type: "checkbox", id, checked, onchange }), h("label", { for: id }, label));
    const fold = (open) => { side.classList.toggle("open", open); opener.setAttribute("aria-expanded", String(open)); };
    const opener = button(t("filter.title"), () => fold(!side.classList.contains("open")), { class: "button filter-open", id: "picker-filter", "aria-expanded": "false", "aria-controls": "picker-side" });
    const done = button(t("filter.done"), () => { fold(false); status.scrollIntoView({ block: "nearest" }); status.focus({ preventScroll: true }); }, { id: "picker-done", class: "button primary" });
    const side = h("form", { class: "picker-side", id: "picker-side", "aria-label": t("filter.title"), onsubmit: (event) => event.preventDefault() },
      h("fieldset", { class: "price-range" }, h("legend", {}, t("filter.price")), price.min, price.max), groups, done);
    const main = h("div", { class: "picker-main" },
      check("picker-fit", t("picker.fit"), true, (event) => { fitting = event.target.checked; paintList(); }),
      check("picker-all", t("picker.all"), false, async (event) => { all = event.target.checked; if (all && !everything) { await loadAll(); options = listOptions(); } paintList(); }),
      active, status, list);
    dialog.replaceChildren(
      h("div", { class: "picker-head" }, h("h2", { id: "picker-title" }, t("picker.title", { part: one(slot) })), button(t("picker.close"), () => dialog.close())),
      field(t("picker.search", { part: one(slot) }), h("input", { id: "picker-q", type: "search", autocomplete: "off", oninput: (event) => { query = event.target.value; paintList(); } })),
      opener, h("div", { class: "picker-body" }, side, main));
    paintList();
    dialog.showModal();
    document.querySelector("#picker-q").focus();
  }

  // Says for one part what the check found about it. Opened, it gives the reasons.
  const open = new Set();
  const fit = (slot, checks) => {
    const state = stateOf(slot, checks);
    return state && h("details", { class: "fit", open: open.has(slot), ontoggle: (event) => { if (event.target.open) open.add(slot); else open.delete(slot); } },
      h("summary", { class: `state state-${state}`, "aria-label": `${t(`status.${state}`)}: ${one(slot)}` }, t(`status.${state}`)),
      h("p", { class: "muted" }, t(`builder.about.${slot}`)),
      h("ul", {}, ...aboutPart(slot, checks).map((check) => h("li", {}, h("strong", {}, `${check.label}: `), check.message))));
  };
  // How far the build is: one mark for each part, in the color of what the check says about it.
  const paintSteps = (chosen, check) => {
    const count = Object.keys(chosen).length;
    const whole = count > 0 && check.status !== "incomplete";
    steps.replaceChildren(
      h("p", {}, h("strong", {}, t(whole ? "builder.steps.done" : "builder.steps", { count, total: BUILD_SLOTS.length }))),
      h("div", { class: whole && check.status !== "incompatible" ? "steps-bar whole" : "steps-bar", "aria-hidden": "true" }, ...BUILD_SLOTS.map((slot) => h("i", { class: chosen[slot] ? `on is-${stateOf(slot, check.checks) ?? "chosen"}` : null }))));
  };

  const paintSlots = (checks) => slots.replaceChildren(...BUILD_SLOTS.map((slot) => {
    const product = byId.get(build.parts[slot]);
    const owned = build.owned.includes(slot);
    const priced = product && priceOf(product) !== null;
    return h("li", { class: product ? "slot filled" : "slot" }, h("div", { class: "slot-art" }, art(product ?? { category: slot, specs: {}, name: "" })),
      h("div", { class: "slot-main" }, h("h3", {}, one(slot)), product ? [ltr(product.name, "a", { href: productUrl(product.id, product.category) }), specLine(product), fit(slot, checks)] : h("p", { class: "muted" }, t(`builder.about.${slot}`), slot === "gpu" && ` ${t("builder.optional")}`)),
      h("div", { class: "slot-actions" },
        product ? [button(t("builder.change"), () => openPicker(slot), { id: `change-${slot}`, "aria-label": t("builder.change.label", { part: one(slot) }) }), button(t("builder.remove"), () => { delete build.parts[slot]; delete build.prices[slot]; build.owned = build.owned.filter((item) => item !== slot); update(`#change-${slot}`); }, { "aria-label": t("builder.remove.label", { part: one(slot) }) })] : button(t("builder.choose", { part: one(slot) }), () => openPicker(slot), { id: `change-${slot}`, class: "button primary" })),
      product && h("div", { class: "slot-extra" },
        h("div", { class: "check" }, h("input", { type: "checkbox", id: `own-${slot}`, checked: owned, "aria-label": t("builder.owned.label", { part: one(slot) }), onchange: (event) => { build.owned = event.target.checked ? [...build.owned, slot] : build.owned.filter((item) => item !== slot); update(`#own-${slot}`); } }), h("label", { for: `own-${slot}` }, t("builder.owned"))),
        !owned && (priced ? [priceBlock(product, rules), buyLink(bestOffer(product, rules).offer, product.name, { class: "text-link" })] : h("div", { class: "field inline" }, h("label", { for: `price-${slot}` }, t("builder.price")), h("input", { id: `price-${slot}`, type: "number", inputmode: "numeric", min: "1", max: "999999", value: build.prices[slot] ?? "", "aria-label": t("builder.price.label", { part: one(slot) }), onchange: (event) => { const value = Number(event.target.value); if (value > 0 && value < 1_000_000) build.prices[slot] = value; else delete build.prices[slot]; store(); paintResult(); } })))));
  }));

  function paintResult() {
    const chosen = parts();
    if (!Object.keys(chosen).length) {
      shown = { ...shown, sum: null, widths: null };
      result.replaceChildren(h("h2", { id: "result-title" }, t("builder.result")), h("p", {}, t("builder.empty")), h("p", {}, h("a", { href: path("/recommend/") }, t("builder.start"))));
      return;
    }
    const check = checkBuild(chosen);
    const open = check.checks.filter((item) => ["missing", "unverified"].includes(item.status)).length;
    const cost = buildCost(build, chosen, priceOf);
    const text = check.status === "not-verified" ? plural("builder.verdict.not-verified.text", open) : check.status === "incomplete" ? t("builder.verdict.incomplete.text") : t(`builder.verdict.${check.status}.text`);
    const actions = nextActions(check);
    const details = result.querySelector("details")?.open;
    const sum = h("strong", {});
    const before = shown;
    const priced = cost.lines.filter((line) => line.amount > 0).sort((a, b) => b.amount - a.amount);
    const most = priced.length > 1 ? priced[0] : null;
    const lighter = cost.overBudget ? saving(chosen, check, priced, cost.known - build.budget) : null;
    // The budget, filled by the parts in their order. The sentence under it says the same, so the bar itself is decoration.
    const widths = Object.fromEntries(cost.lines.map((line) => [line.slot, `${((line.amount ?? 0) / Math.max(build.budget ?? 1, cost.known)) * 100}%`]));
    const bar = h("div", { class: cost.overBudget ? "meter over" : "meter", "aria-hidden": "true" }, ...BUILD_SLOTS.filter((slot) => slot in widths).map((slot) => { const part = h("i", {}); part.style.width = widths[slot]; return part; }));
    result.replaceChildren(
      h("h2", { id: "result-title", class: "sr" }, t("builder.result")),
      h("div", { class: `verdict verdict-${check.status}`, role: "status" }, h("strong", {}, t(`builder.verdict.${check.status}`)), h("p", {}, text)),
      ...(actions.length ? [h("h3", {}, t("builder.actions")), h("ol", { class: "actions" }, ...actions.map((action) => h("li", {}, action.text)))] : []),
      h("p", { class: "sum" }, h("span", {}, t(cost.missing.length ? "builder.cost" : "builder.total")), sum, h("span", { class: "muted" }, t("builder.shipping"))),
      ...[cost.lines.some((line) => line.source === "typed") && h("p", { class: "muted" }, t("builder.cost.typed")),
        cost.missing.length > 0 && h("p", { class: "muted" }, t("builder.cost.missing", { list: cost.missing.map(one).join(", ") }))].filter(Boolean),
      h("div", { class: "field inline" }, h("label", { for: "budget" }, t("builder.budget")), h("input", { id: "budget", type: "number", inputmode: "numeric", min: "1", max: "999999", value: build.budget ?? "", onchange: (event) => { const value = Number(event.target.value); build.budget = value > 0 && value < 1_000_000 ? value : null; store(); paintResult(); document.querySelector("#budget").focus(); } })),
      ...(build.budget ? [bar, h("p", { class: cost.overBudget ? "bad" : "muted" }, cost.overBudget ? t("builder.cost.over", { amount: formatMoney(cost.known - build.budget, "ILS") }) : t(cost.missing.length ? "builder.cost.left" : "builder.cost.leftAll", { amount: formatMoney(build.budget - cost.known, "ILS") })), ...(lighter ? [h("p", {}, button(t("builder.cost.swap", { part: one(lighter.slot), amount: formatMoney(lighter.max, "ILS") }), () => openPicker(lighter.slot, { max: lighter.max }), { id: "swap", class: "chip" }))] : [])] : []),
      most && h("p", { class: "muted" }, t("builder.cost.most", { part: one(most.slot), share: Math.round((most.amount / cost.known) * 100) })),
      ...(check.checks.length ? [h("details", { open: details }, h("summary", {}, t("builder.details", { count: check.checks.length })), h("ul", { class: "checks" }, ...check.checks.map((item) => h("li", {}, h("span", { class: `state state-${item.status}` }, t(`status.${item.status}`)), h("div", {}, h("strong", {}, item.label), h("p", {}, item.message))))), h("h4", {}, t("builder.notChecked")), h("p", { class: "muted" }, t("builder.notChecked.text")))] : []),
      h("div", { class: "row" }, button(t("builder.share"), () => copyLink(`${location.origin}${location.pathname}?${encode(build, { prices: false })}`)), button(t("builder.clear"), () => { const before = build; build = emptyBuild(); update("#change-cpu"); announce(t("builder.cleared"), button(t("builder.undo"), () => { build = before; update("#change-cpu"); })); })),
      h("p", { class: "muted" }, t("builder.share.note")));
    run(sum, before?.sum ?? null, cost.known, (amount) => formatMoney(amount, "ILS"));
    if (build.budget && before?.widths) [...bar.children].forEach((part, index) => { const slot = BUILD_SLOTS.filter((name) => name in widths)[index]; play(part, [{ width: before.widths[slot] ?? "0%" }, { width: widths[slot] }], { duration: 420 }); });
    if (before?.status && before.status !== check.status) play(result.querySelector(".verdict"), [{ opacity: 0.4, transform: "scale(.97)" }, { opacity: 1, transform: "none" }], { duration: 280 });
    shown = { ...shown, sum: cost.known, widths: build.budget ? widths : null, status: check.status };
  }
  // Over the budget: the most expensive part that has a fitting model cheap enough to bring the build back into it.
  function saving(chosen, check, priced, over) {
    const clashes = (result) => result.checks.filter((item) => item.status === "incompatible").length;
    const now = clashes(check);
    for (const { slot, source, amount } of priced) {
      const max = Math.floor(amount - over);
      if (source !== "offer" || max < 1) continue;
      const models = products.filter((product) => product.category === slot && priceOf(product) !== null && priceOf(product) <= max).sort((a, b) => priceOf(b) - priceOf(a)).slice(0, 60);
      if (models.some((product) => clashes(checkBuild({ ...chosen, [slot]: product })) <= now)) return { slot, max };
    }
    return null;
  }
  const closeLater = () => history.replaceState({ ...history.state, scene: undefined }, "");
  // The 3D view is an extra. Its code is fetched only when it is opened, and the page works in full without it.
  let scene = null;
  let failed = false;
  const stage = h("div", { class: "scene", hidden: true });
  const opener = button(t("scene.open"), async () => {
    if (scene) { scene.stop(); scene = null; stage.replaceChildren(); stage.hidden = true; opener.textContent = t("scene.open"); opener.setAttribute("aria-expanded", "false"); return; }
    opener.disabled = true;
    stage.hidden = false;
    stage.replaceChildren(h("p", { class: "muted", role: "status" }, t("scene.loading")));
    let able = true;
    try {
      const [{ mountScene, supported }, { choreograph }] = await Promise.all([import("../scene/view.js"), import("../build-motion.js")]);
      able = supported();
      if (!able) throw new Error("WebGL 2 is off or missing in this browser");
      const reason = (slot) => checkBuild(parts()).checks.find((check) => check.status === "incompatible" && ABOUT[check.id.split("-")[0]]?.includes(slot))?.message ?? null;
      const motion = choreograph(stage, { reason });
      const made = mountScene(stage, { built: motion.built, price: (slot) => { const part = parts()[slot]; return part ? priceOf(part) ?? build.prices[slot] ?? null : null; }, reason, change: openPicker });
      made.update(parts());
      scene = { update: made.update, finish: motion.finish, stop() { motion.stop(); made.stop(); } };
      opener.textContent = t("scene.close");
      opener.setAttribute("aria-expanded", "true");
    } catch (error) {
      console[able ? "error" : "warn"]("3D view:", error);
      // After a release the browser can hold old script files next to new ones. Get new files, load the page again once, and open the view there.
      if (able) {
        history.replaceState({ ...history.state, scene: true }, "");
        if (await globalThis.freshScripts?.(failed)) return;
        closeLater();
        failed = true;
      }
      stage.replaceChildren(h("p", { class: "notice", role: "alert" }, t(able ? "load.error" : "scene.failed")));
    }
    opener.disabled = false;
  }, { class: "button primary", "aria-expanded": "false" });
  stage.addEventListener("scene-lost", () => { scene?.stop(); scene = null; stage.replaceChildren(h("p", { class: "notice" }, t("scene.failed"))); opener.textContent = t("scene.open"); opener.setAttribute("aria-expanded", "false"); });
  const viewer = h("section", { class: "panel scene-panel", "aria-labelledby": "scene-title" }, h("div", { class: "scene-head" }, h("div", {}, h("h2", { id: "scene-title" }, t("scene.title")), h("p", { class: "muted" }, t("scene.lead"))), opener), stage);
  const paint = () => {
    const chosen = parts();
    const check = checkBuild(chosen);
    const before = shown?.parts;
    paintSteps(chosen, check);
    paintSlots(check.checks);
    paintResult();
    scene?.update(chosen);
    shown = { ...shown, parts: Object.fromEntries(Object.entries(chosen).map(([slot, product]) => [slot, product.id])) };
    if (!before) return;
    BUILD_SLOTS.forEach((slot, index) => {
      if (!chosen[slot] || before[slot] === chosen[slot].id) return;
      const row = slots.children[index];
      play(row.querySelector(".art"), [{ transform: "translateY(-14px) scale(1.12)", opacity: 0.2 }, { transform: "none", opacity: 1 }], { duration: 380 });
      play(row, [{ backgroundColor: "color-mix(in srgb, var(--go) 20%, transparent)" }, { backgroundColor: "transparent" }], { duration: 700 });
      play(steps.querySelectorAll("i")[index], [{ transform: "scaleX(0)" }, { transform: "none" }], { duration: 380 });
    });
    // The last part is in and nothing conflicts.
    const whole = (ids, status) => Object.keys(ids).length > 0 && !["incomplete", "incompatible"].includes(status);
    if (whole(chosen, check.status) && !done) scene?.finish();
    done = whole(chosen, check.status);
  };
  let done = false;
  const notice = shared && Object.keys(mine.parts).length && encode(mine).toString() !== encode(shared).toString() ? h("p", { class: "notice" }, `${t("builder.loaded")}. `, button(t("builder.keepMine"), () => { build = mine; notice.remove(); update("#change-cpu"); }, { class: "chip" })) : null;
  root.replaceChildren(...(notice ? [notice] : []), h("div", { class: "builder" }, viewer, h("section", { "aria-labelledby": "parts-title" }, h("h2", { id: "parts-title", class: "sr" }, t("builder.parts")), steps, slots), result), dialog);
  paint();
  done = !["incomplete", "incompatible"].includes(checkBuild(parts()).status) && Object.keys(build.parts).length > 0;
  if (history.state?.scene) { closeLater(); opener.click(); }
}
