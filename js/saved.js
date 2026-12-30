// Saved products and the comparison list. Kept in this browser only.
const KEYS = { saved: "ezpc-saved", compare: "ezpc-compare" };
export const COMPARE_LIMIT = 4;
const LIMIT = { saved: 100, compare: COMPARE_LIMIT };
const events = new EventTarget();

export function readList(name) {
  try {
    const value = JSON.parse(localStorage.getItem(KEYS[name]));
    return Array.isArray(value) ? value.filter((id) => typeof id === "string" && /^[a-z0-9-]{1,120}$/.test(id)).slice(0, LIMIT[name]) : [];
  } catch {
    return [];
  }
}

export function writeList(name, ids) {
  try {
    localStorage.setItem(KEYS[name], JSON.stringify(ids.slice(0, LIMIT[name])));
  } catch {
    return false;
  }
  events.dispatchEvent(new Event("change"));
  return true;
}

// Returns "added", "removed", "full" or "blocked".
export function toggle(name, id) {
  const list = readList(name);
  if (list.includes(id)) return writeList(name, list.filter((item) => item !== id)) ? "removed" : "blocked";
  if (list.length >= LIMIT[name]) return "full";
  return writeList(name, [...list, id]) ? "added" : "blocked";
}

export const onListChange = (listener) => {
  events.addEventListener("change", listener);
  addEventListener("storage", listener);
};
