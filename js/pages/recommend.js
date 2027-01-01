import { assistNote, assistPanel } from "../assist.js";
import { art } from "../art.js";
import { emptyBuild, encode, loadBuild } from "../build-state.js";
import { BUILD_SLOTS, CATEGORIES } from "../categories.js";
import { nextActions } from "../compat.js";
import { h } from "../dom.js";
import { formatSpec } from "../format.js";
import { formatMoney, path, plural, t } from "../i18n.js";
import { settle } from "../motion.js";
import { bestOffer } from "../pricing.js";
import { recommendBuild, recommendLaptops, recommendMonitors, recommendPhones, recommendTablets } from "../recommend.js";
import { loadCategories, loadFeatures } from "../store.js";
import { cleanRequest, missingInfo, RESOLUTIONS, TYPES, understand, USES } from "../understand.js";
import { announce, button, buyLink, card, catName, field, link, ltr, priceBlock, productUrl, select, value } from "../ui.js";

const ENGINES = { phone: recommendPhones, laptop: recommendLaptops, tablet: recommendTablets, monitor: recommendMonitors };
const one = (slot) => t(`cat.${slot}.one`);
const named = (prefix, keys) => keys.map((key) => [key, t(`${prefix}.${key}`)]);

// The optional server only fills in the form. Its answer is checked like any other input.
async function askServer(text) {
  const response = await fetch(`${(await loadFeatures()).api}/api/understand`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ text }), signal: AbortSignal.timeout(20_000) });
  if (!response.ok) throw new Error(`understand: ${response.status}`);
  return cleanRequest((await response.json()).request);
}

export default async function recommend(root) {
  let features = {}; // The page does not wait for the assistant's server.
  const params = new URLSearchParams(location.search);
  let request = cleanRequest({ ...Object.fromEntries(params), current: {} });
  let assist = [];
  let extra = { cpuBrand: params.get("cpuBrand"), gpuBrand: params.get("gpuBrand"), size: params.get("size") };
  const text = h("textarea", { id: "need", rows: "2", maxlength: "500", "aria-describedby": "need-help" });
  const form = h("form", { class: "panel" });
  const output = h("section", { class: "answer", "aria-live": "polite", tabindex: "-1" });
  const set = (key) => (event) => { request = { ...request, [key]: event.target.value || null }; paintForm(`#r-${key}`); };
  const choice = (key, options, label = t(`recommend.${key}`)) => field(label, select([["", key === "type" || key === "use" ? "—" : t("recommend.any")], ...options], request[key], { id: `r-${key}`, onchange: set(key) }));
  const preference = (key, options, label) => field(label, select([["", t("recommend.any")], ...options], extra[key], { id: `r-${key}`, onchange: (event) => { extra = { ...extra, [key]: event.target.value || null }; } }));

  function paintForm(focus) {
    const { type, use } = request;
    form.replaceChildren(...[
      choice("type", named("recommend.type", TYPES)),
      ["pc", "laptop", "monitor"].includes(type) && choice("use", named("recommend.use", USES)),
      ((type === "pc" && use === "gaming") || type === "monitor") && choice("resolution", named("recommend.resolution", RESOLUTIONS)),
      type === "phone" && choice("os", [["iOS", t("nav.iphone")], ["Android", "Android"]]),
      type === "laptop" && choice("os", [["macOS", "macOS"], ["Windows 11", "Windows 11"]]),
      type === "tablet" && choice("os", [["iPadOS", "iPad"], ["Android", "Android"]]),
      type === "tablet" && choice("priority", named("recommend.priority", ["small", "large"])),
      type === "phone" && choice("priority", named("recommend.priority", ["camera", "battery", "small", "large"])),
      type && type !== "upgrade" && field(t("recommend.budget"), h("input", { id: "r-budget", type: "number", inputmode: "numeric", min: "100", max: "999999", step: "50", value: request.budget ?? "", onchange: (event) => { request = { ...request, budget: Number(event.target.value) || null }; } })),
      type === "pc" && preference("cpuBrand", [["AMD", "AMD"], ["Intel", "Intel"]], t("recommend.brand.cpu")),
      type === "pc" && use !== "office" && use !== "study" && preference("gpuBrand", [["NVIDIA", "NVIDIA"], ["AMD", "AMD"]], t("recommend.brand.gpu")),
      type === "pc" && preference("size", [["small", t("recommend.size.small")]], t("recommend.size")),
      h("button", { type: "submit", class: "button primary" }, t("recommend.submit")),
    ].filter(Boolean));
    if (focus) document.querySelector(focus)?.focus();
  }

  const priceOf = (rules) => { const known = new Map(); return (product) => { if (!known.has(product.id)) known.set(product.id, bestOffer(product, rules)?.price ?? null); return known.get(product.id); }; };
  const money = (amount) => formatMoney(amount, "ILS");

  async function showBuild() {
    const saved = loadBuild();
    // A part the visitor already owns may be a model that no shop sells now.
    const { products, byId, rules } = await loadCategories(BUILD_SLOTS, { all: saved.owned.length > 0 });
    const owned = Object.fromEntries(saved.owned.map((slot) => [slot, byId.get(saved.parts[slot])]).filter(([, product]) => product));
    const answer = recommendBuild(request, { products, owned, preferences: extra, priceOf: priceOf(rules) });
    if (!answer.ok) return [h("p", { class: "notice" }, t(answer.reason === "conflict" ? "recommend.conflict" : "recommend.none"))];
    const build = (row) => encode({ ...emptyBuild(), parts: Object.fromEntries(Object.entries(row.parts).filter(([, product]) => product).map(([slot, product]) => [slot, product.id])), owned: Object.keys(owned), budget: request.budget });
    const actions = nextActions(answer.compatibility);
    const option = (row, key) => row && h("div", { class: "option" }, h("span", { class: "muted" }, t(`recommend.alternative.${key}`)), h("strong", {}, ltr(row.label)), h("span", {}, money(row.total)), h("a", { href: path(`/builder/?${build(row)}`), "aria-label": `${t("recommend.alternative.open")}: ${row.label}` }, t("recommend.alternative.open")));
    const trade = ({ key, share, amount, slots: free, name, next }) => t(`recommend.trade.${key}`, { share, amount: key === "lower" ? money(amount) : amount, slots: free, name, next });
    assist = [...Object.values(answer.parts)].filter(Boolean).map((product) => product.id);
    return [
      h("div", { class: "result static" },
        h("h2", {}, t("recommend.build")),
        h("p", { class: "sum" }, h("span", {}, t("recommend.total")), h("strong", {}, money(answer.known)), h("span", { class: "muted" }, t("builder.shipping"))),
        request.budget && h("p", { class: answer.budget === "over" ? "bad" : "good" }, t(`recommend.budget.${answer.budget}`, { known: money(answer.known), left: money(request.budget - answer.known) })),
        h("p", { class: "row" }, link(t("recommend.open"), `/builder/?${build(answer)}`, { class: "button primary" })),
        Object.keys(saved.parts).length > 0 && h("p", { class: "muted" }, t("recommend.replaces"))),
      Object.keys(owned).length > 0 && h("p", {}, t("recommend.owned.text", { list: Object.keys(owned).map(one).join(", ") })),
      h("ul", { class: "slots" }, ...BUILD_SLOTS.filter((slot) => answer.parts[slot]).map((slot) => {
        const product = answer.parts[slot];
        const best = owned[slot] ? null : bestOffer(product, rules);
        return h("li", { class: "slot filled" }, h("div", { class: "slot-art" }, art(product)), h("div", { class: "slot-main" }, h("h3", {}, one(slot)), ltr(product.name, "a", { href: productUrl(product.id, product.category) }), best && buyLink(best.offer, product.name, { class: "text-link" })), h("div", { class: "slot-price" }, best ? priceBlock(product, rules) : h("span", { class: "muted" }, t("builder.owned"))));
      })),
      h("section", {}, h("h3", {}, t("recommend.tradeoffs")), h("ul", { class: "trade" }, ...answer.tradeoffs.map((item) => h("li", {}, trade(item)))), h("p", { class: "muted" }, t("recommend.level"))),
      (answer.cheaper || answer.stronger) && h("section", {}, h("h3", {}, t("recommend.alternatives")), h("div", { class: "options" }, option(answer.cheaper, "cheaper"), option(answer.stronger, "stronger"))),
      h("div", { class: `verdict verdict-${answer.compatibility.status}` }, h("strong", {}, t(`builder.verdict.${answer.compatibility.status}`)), h("p", {}, plural("builder.verdict.not-verified.text", answer.compatibility.checks.filter((check) => ["missing", "unverified"].includes(check.status)).length)), actions.length > 0 && h("ol", { class: "actions" }, ...actions.map((action) => h("li", {}, action.text)))),
    ];
  }
  async function showDevices(category, engine) {
    const { products, rules } = await loadCategories([category]);
    const answer = engine(request, { products, priceOf: priceOf(rules) });
    if (!answer.ok) return [h("p", { class: "notice" }, t(answer.reason === "os" ? "recommend.os.needed" : "recommend.none"))];
    assist = answer.picks.map(({ product }) => product.id);
    return [
      h("h2", {}, t("recommend.picks")), h("p", {}, t(category === "monitor" ? "recommend.monitor.note" : request.priority ? "recommend.picks.note" : "recommend.picks.price")),
      h("div", { class: "grid" }, ...answer.picks.map(({ product, reasons }) => card(product, rules, { extra: h("ul", { class: "reasons" }, ...reasons.map((key) => h("li", {}, `${t(`spec.${key}`)}: `, value(formatSpec(key, product.specs[key].value))))) }))),
      link(t("recommend.all", { category: catName(category) }), CATEGORIES[category].path),
    ];
  }
  async function submit() {
    if (request.type === "upgrade") { location.href = path(`/upgrade/?${new URLSearchParams(Object.entries({ part: request.upgrade, cpu: request.current.cpu, gpu: request.current.gpu }).filter(([, value]) => value))}`); return; }
    const missing = missingInfo(request).filter((key) => ["type", "use", "resolution"].includes(key));
    if (missing.length) {
      output.replaceChildren(h("p", { class: "notice" }, t("recommend.missing", { list: missing.map((key) => t(`recommend.${key}`)).join(", ") })));
      document.querySelector(`#r-${missing[0]}`)?.focus();
      return;
    }
    const query = new URLSearchParams(Object.entries({ type: request.type, use: request.use, resolution: request.resolution, os: request.os, priority: request.priority, budget: request.budget, ...extra }).filter(([, value]) => value));
    history.replaceState(history.state, "", `?${query}`);
    assist = [];
    const content = request.type === "pc" ? await showBuild() : await showDevices(request.type, ENGINES[request.type]);
    const again = output.childElementCount > 0;
    output.replaceChildren(...[...content, features.assistant && assist.length && assistPanel(assist)].filter(Boolean));
    if (again || document.activeElement !== document.body) settle(output);
  }
  form.addEventListener("submit", async (event) => { event.preventDefault(); await submit(); output.focus({ preventScroll: true }); output.scrollIntoView({ block: "start" }); });
  const parse = async () => {
    if (!text.value.trim()) return text.focus();
    let result = null;
    if (features.assistant) result = await askServer(text.value).catch(() => { announce(t("recommend.ai.fallback")); return null; });
    request = result ?? understand(text.value);
    paintForm();
    note.textContent = request.type ? t("recommend.understood") : t("recommend.notUnderstood");
    output.replaceChildren();
    const next = missingInfo(request).map((key) => document.querySelector(`#r-${key}`)).find(Boolean);
    (next ?? form.querySelector("button")).focus();
  };
  const note = h("p", { role: "status", class: "status" });
  const source = h("span", {}, t("recommend.rules"));
  const need = h("div", { class: "field" }, h("label", { for: "need" }, t("recommend.text")), text, h("small", { id: "need-help" }, t("recommend.example"), h("br"), source));
  loadFeatures().then((state) => { features = state; if (state.assistant) { source.textContent = t("recommend.ai"); need.append(assistNote("need-note")); text.setAttribute("aria-describedby", "need-help need-note"); if (assist.length && output.childElementCount && !output.querySelector(".assist")) output.append(assistPanel(assist)); } });
  root.replaceChildren(h("div", { class: "recommend" }, h("div", {}, h("div", { class: "panel" }, need, button(t("recommend.parse"), parse), note), form), output));
  paintForm();
  if (request.type && request.type !== "upgrade" && !missingInfo(request).some((key) => ["use", "resolution"].includes(key))) {
    output.classList.add("waiting"); // Keeps the place of the answer, so nothing below it jumps.
    try { await submit(); } finally { output.classList.remove("waiting"); }
  }
}
