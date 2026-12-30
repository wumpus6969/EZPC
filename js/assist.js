// Questions about the products on the page. Shown only when the server says that the assistant is active.
// The answer is plain text plus product ids that the server found in the catalogue itself.
import { h } from "./dom.js";
import { BUILD_SLOTS } from "./categories.js";
import { formatMoney, LANG, path, t } from "./i18n.js";
import { ltr, productUrl } from "./ui.js";

const MAX_QUESTION = 500;
const MAX_TURNS = 4;

export async function askAssistant(body) {
  const response = await fetch("/api/advise", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body), signal: AbortSignal.timeout(60_000) });
  if (response.status === 429) throw Object.assign(new Error("limit"), { limit: true });
  if (!response.ok) throw new Error(`advise: ${response.status}`);
  const { answer, products, build } = await response.json();
  if (typeof answer !== "string" || !Array.isArray(products)) throw new Error("advise: unexpected answer");
  const valid = (id) => /^[a-z0-9-]{1,120}$/.test(id);
  const parts = Object.entries(build?.parts ?? {}).filter(([slot, id]) => BUILD_SLOTS.includes(slot) && valid(id));
  return { answer, products: products.filter((item) => valid(item?.id) && typeof item.name === "string"), build: parts.length > 1 && ["compatible", "not-verified", "incomplete", "incompatible"].includes(build.status) && Number.isFinite(build.total) ? { ...build, parts: Object.fromEntries(parts) } : null };
}

export function assistPanel(ids) {
  const turns = [];
  const log = h("div", { class: "assist-log", "aria-live": "polite" });
  const input = h("textarea", { id: "ask", rows: "2", maxlength: String(MAX_QUESTION), placeholder: t("assist.placeholder"), "aria-describedby": "ask-note", required: true });
  const send = h("button", { type: "submit", class: "button primary" }, t("assist.send"));
  const form = h("form", { class: "panel" }, h("div", { class: "field" }, h("label", { for: "ask" }, t("assist.title")), input, h("small", { id: "ask-note" }, t("assist.note"))), send);
  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    const question = input.value.trim();
    if (!question || send.disabled) return;
    const reply = h("p", {}, t("assist.wait"));
    log.append(h("p", {}, h("strong", {}, `${t("assist.you")}: `), h("bdi", {}, question)), reply);
    send.disabled = true;
    try {
      const { answer, products, build } = await askAssistant({ question, lang: LANG, products: ids, turns: turns.slice(-MAX_TURNS) });
      turns.push({ question, answer: answer.slice(0, 2000) });
      reply.replaceChildren(h("strong", {}, `${t("assist.answer")}: `), answer);
      if (products.length) reply.after(h("ul", {}, ...products.map(({ id, name }) => h("li", {}, ltr(name, "a", { href: productUrl(id) })))));
      // The verdict and the sum come from the site's own engines, not from the model.
      if (build) log.append(h("p", { class: build.status === "incompatible" ? "bad" : null }, h("strong", {}, `${t(`builder.verdict.${build.status}`)}.`), ` ${t("recommend.total")}: ${formatMoney(build.total, "ILS")} ${t("builder.shipping")} `, h("a", { href: path(`/builder/?${new URLSearchParams(build.parts)}`) }, t("recommend.open"))));
      input.value = "";
    } catch (error) {
      reply.textContent = t(error.limit ? "assist.limit" : "assist.error");
    }
    send.disabled = false;
    input.focus();
  });
  return h("section", { class: "assist" }, log, form);
}
