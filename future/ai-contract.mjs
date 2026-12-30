// Gate for a future server-side assistant. Not published and not connected to
// any provider. Whatever a model returns must pass through here before display.
import { checkBuild } from "../js/compat.js";

const CATEGORIES = ["CPU", "GPU", "Motherboard", "Memory", "Storage", "PSU", "Case"];

// output: { parts: { CPU: "<catalog id>", ... } }. Free text, prices and extra keys are refused.
// budget: { amount, currency }. prices: Map of product id to { price, currency } from fresh, validated offers.
export function reviewRecommendation(output, { byId, prices, budget }) {
  const reject = (reason) => ({ accepted: false, reason });
  if (!output || typeof output !== "object" || Array.isArray(output)) return reject("not an object");
  if (Object.keys(output).join() !== "parts" || !output.parts || typeof output.parts !== "object") return reject("unexpected fields");
  const parts = {};
  for (const [category, id] of Object.entries(output.parts)) {
    if (!CATEGORIES.includes(category)) return reject("unknown category");
    const product = typeof id === "string" ? byId.get(id) : undefined;
    if (!product || product.category !== category) return reject(`unknown ${category} product`);
    parts[category] = product;
  }
  const compatibility = checkBuild(parts);
  if (compatibility.status === "incompatible" || compatibility.status === "incomplete") return reject(compatibility.status);
  let total = 0;
  for (const product of Object.values(parts)) {
    const price = prices.get(product.id);
    if (!price || price.currency !== budget.currency) return reject("price unknown, budget cannot be checked");
    total += price.price;
  }
  if (total > budget.amount) return reject("over budget");
  return { accepted: true, parts, compatibility, total };
}

// Counts requests and spend. The server must keep this state in shared storage.
export function createSpendGuard({ perUserDaily, dailyBudget }) {
  const state = { day: null, users: new Map(), spent: 0 };
  return function reserve(userId, maximumCost, now = new Date()) {
    const day = now.toISOString().slice(0, 10);
    if (state.day !== day) Object.assign(state, { day, users: new Map(), spent: 0 });
    const used = state.users.get(userId) ?? 0;
    if (!(maximumCost > 0) || used >= perUserDaily || state.spent + maximumCost > dailyBudget) return false;
    state.users.set(userId, used + 1);
    state.spent += maximumCost;
    return true;
  };
}
