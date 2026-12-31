// The page of the assistant. While it is off, the page says so and leads to the tools that work without it.
import { assistPanel } from "../assist.js";
import { h } from "../dom.js";
import { t } from "../i18n.js";
import { loadFeatures } from "../store.js";
import { link } from "../ui.js";

export default async function assistant(root) {
  const features = await loadFeatures();
  if (!features.assistant) {
    root.replaceChildren(h("div", { class: "empty" }, h("h2", {}, t(features.spent ? "assist.budget" : "assist.off")), h("p", {}, t("assist.off.text")), h("p", { class: "row" }, link(t("nav.recommend"), "/recommend/", { class: "button primary" }), link(t("nav.builder"), "/builder/"), link(t("nav.compare"), "/compare/"))));
    return;
  }
  const params = new URLSearchParams(location.search);
  const ids = (params.get("ids") ?? "").split(",").filter((id) => /^[a-z0-9-]{1,120}$/.test(id)).slice(0, 10);
  root.replaceChildren(assistPanel(ids, { title: t("assistant.ask"), question: (params.get("q") ?? "").slice(0, 500), examples: ids.length ? [t("assistant.example.worth"), t("assistant.example.where")] : ["build", "phone", "upgrade", "psu", "laptop", "memory"].map((key) => t(`assistant.example.${key}`)) }));
}
