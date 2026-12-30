// All page content is built here. Strings always become text nodes, so catalog
// or retailer text can never turn into markup.
const URL_ATTRIBUTES = new Set(["href", "src"]);

export function h(tag, props = {}, ...children) {
  const node = document.createElement(tag);
  for (const [name, value] of Object.entries(props)) {
    if (value === null || value === undefined || value === false) continue;
    if (name.startsWith("on")) {
      if (typeof value !== "function") throw new TypeError(`${name} must be a function`);
      node.addEventListener(name.slice(2), value);
    } else if (name === "class") {
      node.className = value;
    } else if (URL_ATTRIBUTES.has(name)) {
      if (/^\s*(javascript|data|vbscript|blob):/i.test(value)) throw new TypeError(`Blocked URL in ${name}`);
      node.setAttribute(name, value);
    } else {
      node.setAttribute(name, value === true ? "" : String(value));
    }
  }
  node.append(...children.flat(Infinity).filter((child) => child !== null && child !== undefined && child !== false));
  return node;
}
