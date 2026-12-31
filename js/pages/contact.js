// The contact form. The message is reported as sent only when the mail service confirms it. Otherwise the visitor gets
// the same message ready in their own mail program, so that nothing they wrote is lost.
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
  const form = h("form", { class: "panel contact" }, field(t("contact.topic"), topic), field(t("contact.name"), name), field(t("contact.email"), email), field(t("contact.text"), text),
    h("div", { hidden: true }, trap), h("p", { class: "muted" }, t("contact.privacy"), " ", h("a", { href: path("/privacy/") }, t("nav.privacy"))), send, status);

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (trap.value || send.disabled) return;
    send.disabled = true;
    status.replaceChildren(h("p", {}, t("contact.sending")));
    const subject = `EZPC: ${t(`contact.topic.${topic.value}`)}`;
    try {
      const response = await fetch(SEND_TO, {
        method: "POST", headers: { "content-type": "application/json", accept: "application/json" }, credentials: "omit", signal: AbortSignal.timeout(20_000),
        body: JSON.stringify({ _subject: subject, _template: "table", _captcha: "false", topic: t(`contact.topic.${topic.value}`), name: name.value.trim(), email: email.value.trim(), message: text.value.trim() }),
      });
      if (!response.ok || String((await response.json()).success) !== "true") throw new Error("not sent");
      form.replaceWith(h("div", { class: "panel", role: "status", tabindex: "-1", id: "c-done" }, h("h2", {}, t("contact.done")), h("p", {}, t("contact.done.text"))));
      document.querySelector("#c-done").focus();
    } catch {
      const body = `${text.value.trim()}\n\n${name.value.trim()}\n${email.value.trim()}`;
      status.replaceChildren(h("p", {}, h("strong", {}, t("contact.failed"))), h("p", {}, h("a", { class: "button", href: `mailto:${MAIL}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}` }, t("contact.mail"))));
    }
    send.disabled = false;
  });
  root.replaceChildren(form);
}
