// Turns a specification value into text. Units and yes/no words come from the language file.
import { UNITS } from "./categories.js";
import { formatNumber, has, t } from "./i18n.js";

const storage = (value) => (value >= 1000 && value % 1000 === 0 ? `${value / 1000}TB` : `${value}GB`);

export function formatOne(key, value) {
  if (typeof value === "boolean") return t(`value.${value}`);
  const unit = UNITS[key];
  if (typeof value === "number" || (unit && /^[\d.]+$/.test(value))) {
    const number = Number(value);
    if (unit === "storage") return storage(number);
    if (unit === "x") return `×${number}`;
    if (unit && has(`unit.${unit}`)) return t(`unit.${unit}`, { value: number });
    if (unit) return `${formatNumber(number)}${/^(MT\/s|mAh|Wh|Hz)$/.test(unit) ? " " : ""}${unit}`;
    return formatNumber(number);
  }
  const name = String(value);
  return has(`value.${name}`) ? t(`value.${name}`) : name;
}

export function formatSpec(key, value) {
  if (key === "supportedCpus") return t("value.cpus", { count: Object.keys(value).length });
  if (key === "m2Slots") return t("value.m2", { count: value.length, list: value.map((slot) => `${slot.sizes.join("/")}${slot.pcie ? `, PCIe ${slot.pcie}.0` : ""}`).join(" · ") });
  if (key === "powerConnectors" || key === "gpuConnectors") {
    const list = Object.entries(value).filter(([, count]) => count > 0);
    return list.length ? list.map(([type, count]) => `${count} × ${type}`).join(", ") : t("value.none");
  }
  if (Array.isArray(value)) return value.map((item) => formatOne(key, item)).join(", ");
  return formatOne(key, value);
}
