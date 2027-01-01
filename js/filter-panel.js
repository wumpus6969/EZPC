// The controls of a filter panel. Shared by the category pages and by the part picker of the builder.
import { h } from "./dom.js";
import { formatOne } from "./format.js";
import { formatMoney, t } from "./i18n.js";
import { field, select, storeName } from "./ui.js";

const MAX_STEPS = 12;
// A long list of near-equal numbers is hard to use, so only evenly spread steps are offered.
const spread = (steps, chosen) => (steps.length <= MAX_STEPS ? steps : [...new Set([...Array.from({ length: MAX_STEPS }, (_, index) => steps[Math.round((index * (steps.length - 1)) / (MAX_STEPS - 1))]), ...(chosen ? [chosen] : [])])].sort((a, b) => a - b));

export const groupName = (key) => (["brand", "store", "modelName"].includes(key) ? t(`filter.${key}`) : t(`spec.${key}`));
export const valueLabel = (retailers) => (key, value) => {
  if (key === "brand" || key === "modelName") return value;
  if (key === "store") return storeName(retailers.find((item) => item.id === value) ?? { name: value });
  return formatOne(key, value === "true" ? true : value === "false" ? false : value);
};

// prefix keeps the ids of two panels on one page apart. isOpen says which groups start open.
export function filterGroups(groups, state, { prefix = "", label, isOpen, onValue, onLimit }) {
  return groups.map((group, index) => {
    if (group.type === "enum") {
      const used = state.values[group.key].length > 0;
      return h("details", { "data-key": group.key, open: isOpen(group.key, index, used) }, h("summary", {}, groupName(group.key)), h("fieldset", {}, h("legend", { class: "sr" }, groupName(group.key)), ...group.options.map(({ value, count }, option) => {
        const id = `${prefix}c-${group.key}-${option}`;
        const checked = state.values[group.key].includes(value);
        return h("div", { class: "check" }, h("input", { type: "checkbox", id, checked, disabled: !count && !checked, onchange: (event) => onValue(group.key, value, event.target.checked) }), h("label", { for: id }, h("bdi", {}, label(group.key, value)), h("span", { class: "muted" }, ` (${count})`)));
      })));
    }
    return field(t(`filter.${group.type}`, { label: groupName(group.key) }), select([["", t("filter.any")], ...spread(group.steps, state.limits[group.key]).map((step) => [step, formatOne(group.key, step)])], state.limits[group.key], { id: `${prefix}r-${group.key}`, onchange: (event) => onLimit(group.key, Number(event.target.value) || null) }));
  });
}

// One button for each active filter. Pressing it removes the filter, and focus goes to the count of results.
export function filterChips(state, definition, { label, focus, onValue, onLimit, commit }) {
  const chip = (text, remove) => h("li", {}, h("button", { type: "button", class: "chip", "aria-label": t("filter.remove", { name: text }), onclick: () => { remove(); focus(); } }, h("bdi", {}, text), h("span", { "aria-hidden": "true" }, "×")));
  return [
    ...Object.entries(state.values).flatMap(([key, values]) => values.map((value) => chip(label(key, value), () => onValue(key, value, false)))),
    ...Object.entries(state.limits).filter(([, limit]) => limit).map(([key, limit]) => chip(`${t(`filter.${definition.filters.find((filter) => filter.key === key).type}`, { label: groupName(key) })}: ${formatOne(key, limit)}`, () => onLimit(key, null))),
    ...["min", "max"].filter((key) => state[key]).map((key) => chip(`${t(`filter.price.${key}`)}: ${formatMoney(state[key], "ILS")}`, () => commit({ [key]: null }))),
    ...["stock", "verified"].filter((key) => state[key]).map((key) => chip(t(`filter.${key}`), () => commit({ [key]: false }))),
  ];
}

export const withValue = (state, key, value, on) => ({ values: { ...state.values, [key]: on ? [...state.values[key], value] : state.values[key].filter((item) => item !== value) } });
export const withLimit = (state, key, limit) => ({ limits: { ...state.limits, [key]: limit } });
export const cleared = (state) => ({ q: "", verified: false, stock: false, min: null, max: null, values: Object.fromEntries(Object.keys(state.values).map((key) => [key, []])), limits: {} });
