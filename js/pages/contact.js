// The contact form. A message is reported as sent only when the mailbox confirms it. In every other case the visitor
// gets the same message ready in their own mail program, so that nothing they wrote is lost.
import { MAIL, SEND_TO, TOPICS } from "../contact.js";
import { h } from "../dom.js";
import { path, t } from "../i18n.js";
import { field, select } from "../ui.js";

export default async function contact(root) {
  const topic = select(TOPICS.map((key) => [key, t(`contact.topic.${key}`)]), new URLSearchParams(location.search).get("topic") ?? "other", { id: "c-topic" });
  const name = h("input", { id: "c-name", autocomplete: "name", maxlength: "80" });
  const email = h("input", { id: "c-email", type: "email", autocomplete: "email", required: true, maxlength: "120", dir: "ltr" });
  const text = h("textarea", { id: "c-text", rows: "6", required: true, minlength: "5", maxlength: "3000" });
  const trap = h("input", { id: "c-site", tabindex: "-1", autocomplete: "off" }); // Hidden from people. Only robots fill it in.
  const send = h("button", { class: "button primary" }, t("contact.send"));
  const status = h("div", { role: "status" });
  // In a mail program the address and the name are known already.
  const form = h("form", { class: "panel contact" }, field(t("contact.topic"), topic), SEND_TO && [field(t("contact.name"), name), field(t("contact.email"), email)], field(t("contact.text"), text),
    h("div", { hidden: true }, trap), h("p", { class: "muted" }, t("contact.privacy"), " ", h("a", { href: path("/privacy/") }, t("nav.privacy"))), send, status);
  const mail = (label) => h("a", { class: "button", href: `mailto:${MAIL}?subject=${encodeURIComponent(`EZPC: ${t(`contact.topic.${topic.value}`)}`)}&body=${encodeURIComponent([text.value.trim(), name.value.trim()].filter(Boolean).join("\n\n"))}` }, label);

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (trap.value || send.disabled) return;
    if (!SEND_TO) {
      const link = mail(t("contact.mail"));
      status.replaceChildren(h("p", {}, t("contact.opened")), h("p", {}, link));
      return link.click();
    }
    send.disabled = true;
    status.replaceChildren(h("p", {}, t("contact.sending")));
    try {
      // Sent as plain text, because the address does not answer the question that a browser asks before sending JSON.
      const response = await fetch(SEND_TO, { method: "POST", credentials: "omit", signal: AbortSignal.timeout(20_000), body: JSON.stringify({ topic: t(`contact.topic.${topic.value}`), name: name.value.trim(), email: email.value.trim(), message: text.value.trim() }) });
      if (!response.ok || (await response.json()).ok !== true) throw new Error("not sent");
      const done = h("div", { class: "panel", tabindex: "-1", id: "c-done" }, h("h2", {}, t("contact.done")), h("p", {}, t("contact.done.text")));
      form.replaceWith(done);
      done.focus();
    } catch {
      status.replaceChildren(h("p", {}, h("strong", {}, t("contact.failed"))), h("p", {}, mail(t("contact.mail"))));
      send.disabled = false;
    }
  });
  root.replaceChildren(form);
}
