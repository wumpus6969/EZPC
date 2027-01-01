// The assistant: questions in free text, answered by the server when it is on. The answer is plain text and ids. The
// cards, prices, shops, tables and builds below it are drawn here from the site's own data and engines, so they show
// what every other page shows, whatever the model wrote.
import { loadBuild } from "./build-state.js";
import { BUILD_SLOTS } from "./categories.js";
import { checkBuild, nextActions } from "./compat.js";
import { h } from "./dom.js";
import { formatSpec } from "./format.js";
import { formatMoney, LANG, path, t } from "./i18n.js";
import { bestOffer, rankOffers } from "./pricing.js";
import { loadByIds, loadFeatures } from "./store.js";
import { button, buyLink, card, link, ltr, priceBlock, productUrl, storeName, value } from "./ui.js";

const MAX_QUESTION = 500;
const MAX_TURNS = 4;
const MAX_CARDS = 6;
const valid = (id) => typeof id === "string" && /^[a-z0-9-]{1,120}$/.test(id);

export async function askAssistant(body) {
  const { api } = await loadFeatures();
  const response = await fetch(`${api}/api/advise`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body), signal: AbortSignal.timeout(60_000) });
  if (!response.ok) {
    const { error } = await response.json().catch(() => ({}));
    throw Object.assign(new Error(`advise: ${response.status}`), { reason: response.status === 429 ? "limit" : ["budget", "busy", "off", "unverified", "refused"].includes(error) ? error : "error" });
  }
  const { answer, products, build, show = {} } = await response.json();
  if (typeof answer !== "string" || !Array.isArray(products)) throw new Error("advise: unexpected answer");
  const parts = Object.entries(build?.parts ?? {}).filter(([slot, id]) => BUILD_SLOTS.includes(slot) && valid(id));
  return {
    answer, products: products.filter((item) => valid(item?.id) && typeof item.name === "string"), build: parts.length > 1 ? Object.fromEntries(parts) : null,
    offers: valid(show.offers) ? show.offers : null, compare: Array.isArray(show.compare) ? show.compare.filter(valid).slice(0, 4) : [],
    links: (Array.isArray(show.links) ? show.links : []).filter((item) => /^\/[a-z0-9/-]*(?:\?[a-zA-Z0-9=&%-]*)?$/.test(item?.path) && !item.path.startsWith("//")).slice(0, 3),
  };
}

const block = (title, ...children) => h("section", { class: "assist-block" }, h("h3", {}, title), ...children);

function buildBlock(ids, { byId, rules }, ask) {
  const parts = Object.fromEntries(Object.entries(ids).map(([slot, id]) => [slot, byId.get(id)]).filter(([slot, product]) => product?.category === slot));
  const slots = BUILD_SLOTS.filter((slot) => parts[slot]);
  if (slots.length < 2) return null;
  const prices = slots.map((slot) => bestOffer(parts[slot], rules)?.price ?? null);
  const known = prices.filter((price) => price !== null);
  const verdict = checkBuild(parts);
  const stage = h("div", { class: "scene", hidden: true });
  let scene = null;
  const opener = button(t("scene.open"), async () => {
    if (scene) { scene.stop(); scene = null; stage.replaceChildren(); stage.hidden = true; opener.textContent = t("scene.open"); opener.setAttribute("aria-expanded", "false"); return; }
    opener.disabled = true;
    stage.hidden = false;
    stage.replaceChildren(h("p", { class: "muted", role: "status" }, t("scene.loading")));
    let able = true;
    try {
      const { mountScene, supported } = await import("./scene/view.js");
      able = supported();
      if (!able) throw new Error("WebGL 2 is off or missing in this browser");
      scene = mountScene(stage, { price: (slot) => bestOffer(parts[slot], rules)?.price ?? null, reason: () => null, change: (slot) => ask(slot, parts[slot]) });
      scene.update(parts);
      opener.textContent = t("scene.close");
      opener.setAttribute("aria-expanded", "true");
    } catch (error) {
      console[able ? "error" : "warn"]("3D view:", error);
      // Loading the page again would lose the conversation, so it only says what happened.
      stage.replaceChildren(h("p", { class: "notice", role: "alert" }, t(able ? "load.error" : "scene.failed")));
    }
    opener.disabled = false;
  }, { "aria-expanded": "false" });
  stage.addEventListener("scene-lost", () => { scene?.stop(); scene = null; stage.replaceChildren(h("p", { class: "notice" }, t("scene.failed"))); opener.textContent = t("scene.open"); opener.setAttribute("aria-expanded", "false"); });
  const actions = nextActions(verdict);
  return block(t("recommend.build"),
    h("ul", { class: "slots" }, ...slots.map((slot) => {
      const best = bestOffer(parts[slot], rules);
      return h("li", { class: "slot filled assist-slot" }, h("div", { class: "slot-main" }, h("h4", {}, t(`cat.${slot}.one`)), ltr(parts[slot].name, "a", { href: productUrl(parts[slot].id, slot) }), best && buyLink(best.offer, parts[slot].name, { class: "text-link" })),
        h("div", { class: "slot-price" }, h("strong", {}, best ? formatMoney(best.price, "ILS") : t("price.none")), button(t("assist.replace"), () => ask(slot, parts[slot]), { class: "chip", "aria-label": `${t("assist.replace")}: ${parts[slot].name}` })));
    })),
    h("p", { class: "sum" }, h("span", {}, t("recommend.total")), h("strong", {}, formatMoney(known.reduce((sum, price) => sum + price, 0), "ILS")), h("span", { class: "muted" }, t(known.length < slots.length ? "assist.partial" : "builder.shipping"))),
    h("div", { class: `verdict verdict-${verdict.status}` }, h("strong", {}, t(`builder.verdict.${verdict.status}`)), actions.length > 0 && h("ol", { class: "actions" }, ...actions.map((action) => h("li", {}, action.text)))),
    h("p", { class: "row" }, h("a", { class: "button primary", href: path(`/builder/?${new URLSearchParams(Object.fromEntries(slots.map((slot) => [slot, parts[slot].id])))}`) }, t("recommend.open")), opener), stage);
}

function compareBlock(items, rules) {
  const keys = [...new Set(items.flatMap((product) => Object.keys(product.specs)))];
  const rows = keys.map((key) => [key, items.map((product) => (product.specs[key] ? formatSpec(key, product.specs[key].value) : null))]).filter(([, texts]) => new Set(texts).size > 1).slice(0, 10);
  return block(t("nav.compare"),
    h("div", { class: "scroll", tabindex: "0", role: "group", "aria-label": t("compare.table") }, h("table", { class: "table compare" }, h("caption", { class: "sr" }, t("compare.table")),
      h("thead", {}, h("tr", {}, h("th", { scope: "col" }, t("product.spec")), ...items.map((product) => h("th", { scope: "col" }, ltr(product.name, "a", { href: productUrl(product.id, product.category) }))))),
      h("tbody", {}, h("tr", {}, h("th", { scope: "row" }, t("compare.price")), ...items.map((product) => h("td", {}, priceBlock(product, rules)))),
        ...rows.map(([key, texts]) => h("tr", {}, h("th", { scope: "row" }, t(`spec.${key}`)), ...texts.map((text) => h("td", {}, text === null ? h("span", { class: "muted" }, t("compare.unknown")) : value(text)))))))),
    h("p", { class: "row" }, link(t("assist.compare"), `/compare/?ids=${items.map((product) => product.id).join(",")}`)));
}

function offersBlock(product, rules) {
  const rows = rankOffers(product.offers, rules).filter(({ offer }) => offer.price.state === "fresh" && offer.price.availability !== "out-of-stock");
  if (!rows.length) return null;
  return block(t("assist.offers"), h("ul", { class: "slots" }, ...rows.slice(0, 8).map(({ offer }) => h("li", { class: "slot filled assist-slot" }, h("div", { class: "slot-main" }, h("h4", {}, h("bdi", {}, storeName(offer.retailer))), buyLink(offer, product.name, { class: "text-link" })), h("div", { class: "slot-price" }, h("strong", {}, formatMoney(offer.price.price, offer.price.currency)))))),
    rows.length === 1 && h("p", { class: "muted" }, t("assist.oneShop")));
}

// What a visitor has to know before sending. Shown wherever text can go to the provider.
export const assistNote = (id) => h("div", { id, class: "assist-note" }, h("ul", {}, ...["ai", "sent", "kept", "personal", "choice"].map((key) => h("li", {}, t(`assist.note.${key}`)))), h("a", { href: path("/privacy/#assistant") }, t("assist.note.link")));

// ids: products that the page is about. examples: questions to start with.
export function assistPanel(ids = [], { examples = [], title = t("assist.title"), text = "" } = {}) {
  const turns = [];
  const log = h("div", { class: "assist-log" });
  const status = h("p", { class: "status", role: "status" });
  const input = h("textarea", { id: "ask", rows: "2", maxlength: String(MAX_QUESTION), placeholder: t("assist.placeholder"), "aria-describedby": "ask-note", required: true });
  input.value = text;
  const send = h("button", { type: "submit", class: "button primary" }, t("assist.send"));
  const ready = (text) => { input.value = text; input.focus(); };
  const start = examples.length > 0 && h("div", { class: "assist-start" }, h("p", { id: "assist-examples" }, t("assist.examples")), h("ul", { class: "row", "aria-labelledby": "assist-examples" }, ...examples.map((text) => h("li", {}, button(text, () => ready(text), { class: "chip" })))));
  const form = h("form", { class: "panel" }, h("div", { class: "field" }, h("label", { for: "ask" }, title), input, assistNote("ask-note")), h("div", { class: "row" }, send, status));
  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    const asked = input.value.trim();
    if (!asked || send.disabled) return;
    if (start) start.remove();
    const reply = h("article", { class: "assist-reply", tabindex: "-1", "aria-label": t("assist.answer") }, h("p", { class: "muted" }, t("assist.wait")));
    log.append(h("p", { class: "assist-question" }, h("span", { class: "sr" }, `${t("assist.you")}: `), h("bdi", {}, asked)), reply);
    send.disabled = true;
    status.textContent = t("assist.wait");
    try {
      const result = await askAssistant({ question: asked, lang: LANG, products: ids, build: loadBuild().parts, turns: turns.slice(-MAX_TURNS) });
      turns.push({ question: asked, answer: result.answer.slice(0, 2000) });
      input.value = "";
      reply.replaceChildren(h("h2", { class: "sr" }, t("assist.answer")), h("p", {}, result.answer));
      status.textContent = t("assist.done");
      const built = Object.values(result.build ?? {});
      const wanted = [...new Set([...built, ...result.compare, ...(result.offers ? [result.offers] : []), ...result.products.map(({ id }) => id)])];
      const store = wanted.length ? await loadByIds(wanted).catch(() => null) : null;
      const list = (all) => all.map((id) => store?.byId.get(id)).filter(Boolean);
      const compared = list(result.compare);
      const single = result.offers && store?.byId.get(result.offers);
      const cards = list(result.products.map(({ id }) => id)).filter((product) => !built.includes(product.id) && !compared.includes(product)).slice(0, MAX_CARDS);
      const plain = store ? [] : result.products; // Without the data there is still a link.
      reply.append(...[
        store && result.build && buildBlock(result.build, store, (slot, product) => ready(t("assist.replace.text", { part: t(`cat.${slot}.one`), name: product.name }))),
        compared.length > 1 && compareBlock(compared, store.rules),
        cards.length > 0 && h("div", { class: "grid" }, ...cards.map((product) => card(product, store.rules, { heading: "h3" }))),
        single && offersBlock(single, store.rules),
        plain.length > 0 && h("ul", {}, ...plain.map(({ id, name }) => h("li", {}, ltr(name, "a", { href: productUrl(id) })))),
        result.links.length > 0 && h("p", { class: "row" }, ...result.links.map((item) => link(t(`assist.open.${item.kind}`) === `assist.open.${item.kind}` ? t("assist.open.page") : t(`assist.open.${item.kind}`), item.path))),
      ].filter(Boolean));
    } catch (error) {
      reply.replaceChildren(h("p", { class: "notice" }, t(`assist.${error.reason ?? "error"}`)), h("p", { class: "row" }, link(t("nav.recommend"), "/recommend/"), link(t("nav.builder"), "/builder/")));
      status.textContent = "";
    }
    send.disabled = false;
    reply.focus({ preventScroll: true });
    reply.scrollIntoView({ block: "nearest" });
  });
  input.addEventListener("keydown", (event) => { if (event.key === "Enter" && !event.shiftKey && !event.isComposing) { event.preventDefault(); form.requestSubmit(); } });
  return h("section", { class: "assist" }, start, log, form);
}
