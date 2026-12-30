import { emptyBuild, encode, loadBuild } from "../build-state.js";
import { BUILD_SLOTS, CATEGORIES } from "../categories.js";
import { nextActions } from "../compat.js";
import { h } from "../dom.js";
import { formatSpec } from "../format.js";
import { formatMoney, plural, t } from "../i18n.js";
import { bestOffer } from "../pricing.js";
import { recommendBuild, recommendLaptops, recommendPhones } from "../recommend.js";
import { loadCategories, loadFeatures } from "../store.js";
import { cleanRequest, missingInfo, RESOLUTIONS, TYPES, understand, USES } from "../understand.js";
import { announce, button, card, catName, field, link, ltr, priceBlock, productUrl, select, value } from "../ui.js";

const one = (slot) => t(`cat.${slot}.one`);
const named = (prefix, keys) => keys.map((key) => [key, t(`${prefix}.${key}`)]);

// The optional server only fills in the form. Its answer is checked like any other input.
async function askServer(text) {
  const response = await fetch("/api/understand", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ text }), signal: AbortSignal.timeout(20_000) });
  if (!response.ok) throw new Error(`understand: ${response.status}`);
  return cleanRequest((await response.json()).request);
}

export default async function recommend(root) {
  const features = await loadFeatures();
  const params = new URLSearchParams(location.search);
  let request = cleanRequest({ ...Object.fromEntries(params), current: {} });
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
      (type === "pc" || type === "laptop") && choice("use", named("recommend.use", USES)),
      type === "pc" && use === "gaming" && choice("resolution", named("recommend.resolution", RESOLUTIONS)),
      type === "phone" && choice("os", [["iOS", t("nav.iphone")], ["Android", "Android"]]),
      type === "laptop" && choice("os", [["macOS", "macOS"], ["Windows 11", "Windows 11"]]),
      type === "phone" && choice("priority", named("recommend.priority", ["camera", "battery", "small", "large"])),
      type && type !== "upgrade" && field(t("recommend.budget"), h("input", { id: "r-budget", type: "number", inputmode: "numeric", min: "100", max: "999999", step: "50", value: request.budget ?? "", onchange: (event) => { request = { ...request, budget: Number(event.target.value) || null }; } })),
      type === "pc" && preference("cpuBrand", [["AMD", "AMD"], ["Intel", "Intel"]], t("recommend.brand.cpu")),
      type === "pc" && use !== "office" && use !== "study" && preference("gpuBrand", [["NVIDIA", "NVIDIA"], ["AMD", "AMD"]], t("recommend.brand.gpu")),
      type === "pc" && preference("size", [["small", t("recommend.size.small")]], t("recommend.size")),
      h("button", { type: "submit", class: "button primary" }, t("recommend.submit")),
    ].filter(Boolean));
    if (focus) document.querySelector(focus)?.focus();
  }

  const priceOf = (rules) => (product) => bestOffer(product, rules)?.cost.ils ?? null;
  const budgetNote = (state, known) => state !== "none" && h("p", { class: state === "within" ? "good" : "notice" }, t(`recommend.budget.${state}`, { amount: formatMoney(state === "over" ? known : request.budget, "ILS") }));

  async function showBuild() {
    const { products, byId, rules } = await loadCategories(BUILD_SLOTS);
    const saved = loadBuild();
    const owned = Object.fromEntries(saved.owned.map((slot) => [slot, byId.get(saved.parts[slot])]).filter(([, product]) => product));
    const answer = recommendBuild(request, { products, owned, preferences: extra, priceOf: priceOf(rules) });
    if (!answer.ok) return [h("p", { class: "notice" }, t(answer.reason === "conflict" ? "recommend.conflict" : "recommend.none"))];
    const build = { ...emptyBuild(), parts: Object.fromEntries(Object.entries(answer.parts).map(([slot, product]) => [slot, product.id])), owned: Object.keys(owned), budget: request.budget };
    const actions = nextActions(answer.compatibility);
    return [
      h("h2", {}, t("recommend.build")),
      h("p", {}, t("recommend.level"), " ", answer.lowered && t("recommend.lowered")),
      budgetNote(answer.budget, answer.known),
      Object.keys(owned).length > 0 && h("p", {}, t("recommend.owned.text", { list: Object.keys(owned).map(one).join(", ") })),
      h("ul", { class: "slots compact" }, ...BUILD_SLOTS.filter((slot) => answer.parts[slot]).map((slot) => h("li", { class: "slot" }, h("div", { class: "slot-main" }, h("h3", {}, one(slot)), ltr(answer.parts[slot].name, "a", { href: productUrl(answer.parts[slot].id) })), h("div", { class: "slot-share" }, answer.shares?.[slot] ? h("span", {}, `${t("recommend.share")}: ${formatMoney(answer.shares[slot], "ILS")}`) : priceBlock(answer.parts[slot], rules))))),
      answer.shares && h("p", { class: "muted" }, t("recommend.share.note")),
      h("div", { class: `verdict verdict-${answer.compatibility.status}` }, h("strong", {}, t(`builder.verdict.${answer.compatibility.status}`)), h("p", {}, plural("builder.verdict.not-verified.text", answer.compatibility.checks.filter((check) => ["missing", "unverified"].includes(check.status)).length))),
      actions.length > 0 && h("ol", { class: "actions" }, ...actions.map((action) => h("li", {}, action.text))),
      link(t("recommend.open"), `/builder/?${encode(build)}`, { class: "button primary" }),
      Object.keys(saved.parts).length > 0 && h("p", { class: "muted" }, t("recommend.replaces")),
    ];
  }
  async function showDevices(category, engine) {
    const { products, rules } = await loadCategories([category]);
    const answer = engine(request, { products, priceOf: priceOf(rules) });
    if (!answer.ok) return [h("p", { class: "notice" }, t(answer.reason === "os" ? "recommend.os.needed" : "recommend.none"))];
    return [
      h("h2", {}, t("recommend.picks")), h("p", {}, t("recommend.picks.note")), budgetNote(answer.budget, 0),
      h("div", { class: "grid" }, ...answer.picks.map(({ product, reasons }) => card(product, rules, { extra: h("ul", { class: "reasons" }, ...reasons.map((key) => h("li", {}, `${t(`spec.${key}`)}: `, value(formatSpec(key, product.specs[key].value))))) }))),
      link(t("recommend.all", { category: catName(category) }), CATEGORIES[category].path),
    ];
  }
  async function submit() {
    if (request.type === "upgrade") { location.href = `/upgrade/?${new URLSearchParams(Object.entries({ part: request.upgrade, cpu: request.current.cpu, gpu: request.current.gpu }).filter(([, value]) => value))}`; return; }
    const missing = missingInfo(request).filter((key) => ["type", "use", "resolution"].includes(key));
    if (missing.length) {
      output.replaceChildren(h("p", { class: "notice" }, t("recommend.missing", { list: missing.map((key) => t(`recommend.${key}`)).join(", ") })));
      document.querySelector(`#r-${missing[0]}`)?.focus();
      return;
    }
    const query = new URLSearchParams(Object.entries({ type: request.type, use: request.use, resolution: request.resolution, os: request.os, priority: request.priority, budget: request.budget, ...extra }).filter(([, value]) => value));
    history.replaceState(null, "", `?${query}`);
    const content = request.type === "pc" ? await showBuild() : request.type === "phone" ? await showDevices("phone", recommendPhones) : await showDevices("laptop", recommendLaptops);
    output.replaceChildren(...content.filter(Boolean));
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
  root.replaceChildren(h("div", { class: "recommend" }, h("div", {}, h("div", { class: "panel" }, h("div", { class: "field" }, h("label", { for: "need" }, t("recommend.text")), text, h("small", { id: "need-help" }, t("recommend.example"), h("br"), t(features.assistant ? "recommend.ai" : "recommend.rules"))), button(t("recommend.parse"), parse), note), form), output));
  paintForm();
  if (request.type && request.type !== "upgrade" && !missingInfo(request).some((key) => ["use", "resolution"].includes(key))) await submit();
}
