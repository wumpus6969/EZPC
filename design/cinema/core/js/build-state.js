// The build: chosen parts, parts already owned and prices the visitor typed.
// It lives in the address (to share) and in this browser (to survive a refresh).
import { BUILD_SLOTS } from "./categories.js";

const KEY = "ezpc-build";
export const emptyBuild = () => ({ parts: {}, owned: [], prices: {}, budget: null });
const validId = (value) => typeof value === "string" && /^[a-z0-9-]{1,120}$/.test(value);
const validPrice = (value) => Number.isFinite(value) && value > 0 && value < 1_000_000;

export function clean(raw) {
  const build = emptyBuild();
  if (!raw || typeof raw !== "object") return build;
  for (const slot of BUILD_SLOTS) {
    if (validId(raw.parts?.[slot])) build.parts[slot] = raw.parts[slot];
    if (Array.isArray(raw.owned) && raw.owned.includes(slot)) build.owned.push(slot);
    const price = Number(raw.prices?.[slot]);
    if (validPrice(price)) build.prices[slot] = price;
  }
  const budget = Number(raw.budget);
  if (validPrice(budget)) build.budget = budget;
  return build;
}

// ?cpu=<id>&own=cpu,gpu&p=cpu:900,gpu:2100&budget=5000
export function decode(params) {
  const raw = { parts: Object.fromEntries(BUILD_SLOTS.map((slot) => [slot, params.get(slot)])), owned: (params.get("own") ?? "").split(","), prices: Object.fromEntries((params.get("p") ?? "").split(",").map((pair) => pair.split(":"))), budget: params.get("budget") };
  const build = clean(raw);
  return Object.keys(build.parts).length || build.owned.length ? build : null;
}

export function encode(build, { prices = true } = {}) {
  const params = new URLSearchParams();
  for (const slot of BUILD_SLOTS) if (build.parts[slot]) params.set(slot, build.parts[slot]);
  if (build.owned.length) params.set("own", build.owned.join(","));
  const typed = Object.entries(build.prices);
  if (prices && typed.length) params.set("p", typed.map((pair) => pair.join(":")).join(","));
  if (prices && build.budget) params.set("budget", build.budget);
  return params;
}

export function loadBuild(storage) {
  try {
    return clean(JSON.parse((storage ?? globalThis.localStorage).getItem(KEY)));
  } catch {
    return emptyBuild();
  }
}

export function saveBuild(build, storage) {
  try {
    (storage ?? globalThis.localStorage).setItem(KEY, JSON.stringify(build));
    return true;
  } catch {
    return false; // Private mode or blocked storage. The address still holds the build.
  }
}

// Known and missing cost. A price comes from a fresh offer or from the visitor, and each is labelled.
export function buildCost(build, products, offerPrice) {
  const lines = [];
  for (const slot of BUILD_SLOTS) {
    const product = products[slot];
    if (!product && !build.owned.includes(slot)) continue;
    if (build.owned.includes(slot)) lines.push({ slot, source: "owned", amount: 0 });
    else if (build.prices[slot]) lines.push({ slot, source: "typed", amount: build.prices[slot] });
    else {
      const amount = offerPrice(product);
      lines.push({ slot, source: amount === null ? "missing" : "offer", amount });
    }
  }
  const known = lines.reduce((sum, line) => sum + (line.amount ?? 0), 0);
  const missing = lines.filter((line) => line.source === "missing").map((line) => line.slot);
  return { lines, known, missing, overBudget: build.budget ? known > build.budget : false };
}
