import { h } from "../dom.js";
import { t } from "../i18n.js";
import { upgradeOptions } from "../recommend.js";
import { loadCategories } from "../store.js";
import { bestOffer } from "../pricing.js";
import { groupVersions } from "../store-core.js";
import { card, field, link, select } from "../ui.js";

const SOCKETS = ["AM4", "AM5", "LGA1200", "LGA1700", "LGA1851"];
export default async function upgrade(root) {
  const params = new URLSearchParams(location.search);
  const { products, rules } = await loadCategories(["cpu", "gpu"]);
  const priceOf = (product) => bestOffer(product, rules)?.price ?? null;
  const onSale = products.filter((product) => priceOf(product) !== null);
  let part = params.get("part") === "gpu" ? "gpu" : "cpu";
  const current = (params.get(part === "cpu" ? "cpu" : "gpu") ?? params.get("cpu") ?? params.get("gpu") ?? "").replace(/[^A-Za-z0-9 -]/g, "").slice(0, 40);
  const form = h("form", { class: "panel" });
  const output = h("section", { class: "answer", tabindex: "-1", "aria-live": "polite" });
  const values = { socket: params.get("socket") ?? "", memory: params.get("memory") ?? "", psu: params.get("psu") ?? "", length: params.get("length") ?? "" };
  const keep = (key) => ({ id: `u-${key}`, onchange: (event) => { values[key] = event.target.value; } });
  const paint = (focus) => {
    const unknown = ["", t("upgrade.unknown")];
    form.replaceChildren(...[
      field(t("upgrade.what"), select([["cpu", t("upgrade.cpu")], ["gpu", t("upgrade.gpu")]], part, { id: "u-part", onchange: (event) => { part = event.target.value; output.replaceChildren(); paint("#u-part"); } })),
      ...(part === "cpu"
        ? [field(t("upgrade.socket"), select([unknown, ...SOCKETS.map((socket) => [socket, socket])], values.socket, keep("socket")), t("upgrade.socket.help")), field(t("upgrade.memory"), select([unknown, ["DDR4", "DDR4"], ["DDR5", "DDR5"]], values.memory, keep("memory")))]
        : [field(t("upgrade.psu"), h("input", { type: "number", inputmode: "numeric", min: "200", max: "2500", value: values.psu, ...keep("psu") })), field(t("upgrade.length"), h("input", { type: "number", inputmode: "numeric", min: "100", max: "600", value: values.length, ...keep("length") }))]),
      h("button", { type: "submit", class: "button primary" }, t("upgrade.submit")),
      current && h("p", { class: "muted" }, `${t("upgrade.current")}: `, h("bdi", {}, current)),
    ].filter(Boolean));
    if (focus) document.querySelector(focus)?.focus();
  };
  const show = () => {
    if (part === "cpu") {
      if (!values.socket) return output.replaceChildren(h("p", { class: "notice" }, t("upgrade.need.socket")), h("p", {}, t("upgrade.socket.help")));
      const { same, needsPlatform } = upgradeOptions("cpu", { socket: values.socket }, onSale);
      return output.replaceChildren(...[
        h("h2", {}, needsPlatform ? t("upgrade.cpu.none", { socket: values.socket }) : t("upgrade.cpu.same", { socket: values.socket })),
        !needsPlatform && h("p", { class: "notice" }, t("upgrade.cpu.note")),
        !needsPlatform && h("div", { class: "grid" }, ...groupVersions(same, priceOf).sort((a, b) => priceOf(a) - priceOf(b)).slice(0, 24).map((product) => card(product, rules))),
        h("h2", {}, t("upgrade.cpu.platform")), h("p", {}, t("upgrade.cpu.platform.text", { memory: values.memory ? t(values.memory === "DDR5" ? "upgrade.cpu.keep" : "upgrade.cpu.replace", { type: values.memory }) : "" })),
        link(t("home.build"), "/builder/"),
      ].filter(Boolean));
    }
    const { fits, blocked } = upgradeOptions("gpu", { psuW: Number(values.psu) || null, maxGpuLengthMm: Number(values.length) || null }, onSale);
    return output.replaceChildren(...[
      h("h2", {}, t("upgrade.gpu.fit")), !fits.length && h("p", { class: "notice" }, t("upgrade.gpu.none")),
      blocked > 0 && h("p", { class: "muted" }, t("upgrade.gpu.blocked", { count: blocked })),
      h("div", { class: "grid" }, ...fits.slice(0, 12).map(({ product, open }) => card(product, rules, { extra: open.length ? h("p", { class: "muted" }, t("upgrade.open", { list: open.map((key) => t(`upgrade.open.${key}`)).join(", ") })) : null }))),
      link(t("nav.builder"), "/builder/"),
    ].filter(Boolean));
  };
  form.addEventListener("submit", (event) => {
    event.preventDefault();
    history.replaceState(history.state, "", `?${new URLSearchParams({ part, ...(current ? { [part]: current } : {}), ...Object.fromEntries(Object.entries(values).filter(([, value]) => value)) })}`);
    show();
    output.focus({ preventScroll: true });
    output.scrollIntoView({ block: "start" });
  });
  root.replaceChildren(h("div", { class: "recommend" }, h("div", {}, form), output));
  paint();
  if (values.socket || values.psu || values.length) show();
}
