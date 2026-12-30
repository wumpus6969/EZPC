import { plural, t } from "../i18n.js";
import { loadCommerce, loadIndex } from "../store.js";
import { priceState } from "../pricing.js";

export default async function home() {
  const [{ prices, rules }, { counts }] = await Promise.all([loadCommerce(), loadIndex()]);
  for (const node of document.querySelectorAll("[data-count]")) node.textContent = plural("home.count", counts[node.dataset.count] ?? 0);
  const status = document.querySelector("#price-status");
  if (!status) return;
  const states = Object.values(prices.offers).map((record) => priceState(record, { freshnessHours: rules.freshnessHours }).state);
  const fresh = states.filter((state) => state === "fresh").length;
  status.textContent = fresh ? t("home.status.prices", { count: fresh }) : t("home.status.noprices", { count: states.filter((state) => state === "stale").length });
}
