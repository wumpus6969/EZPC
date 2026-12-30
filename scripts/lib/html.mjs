// Minimal text extraction for permitted retailer pages. The output is data and is never inserted as HTML.
const NAMED = { amp: "&", quot: '"', apos: "'", lt: "<", gt: ">", nbsp: " ", ndash: "–", mdash: "—", times: "×", rlm: "", lrm: "", deg: "°", sup2: "²", reg: "", trade: "", rsquo: "'", lsquo: "'", rdquo: '"', ldquo: '"', bull: "•", frac12: "½", euro: "€", hellip: "…", le: "≤", ge: "≥", plusmn: "±", micro: "µ" };
export const decode = (text) => text.replace(/&(#x[\da-f]+|#\d+|\w+);/gi, (whole, code) => {
  if (code[0] === "#") {
    const point = code[1].toLowerCase() === "x" ? Number.parseInt(code.slice(2), 16) : Number(code.slice(1));
    return point > 31 && point < 0x110000 ? String.fromCodePoint(point) : " ";
  }
  return NAMED[code.toLowerCase()] ?? whole;
});
export const stripTags = (html) => decode(decode(html.replace(/<(script|style)[\s\S]*?<\/\1>/gi, " ").replace(/<[^>]+>/g, " "))).replace(/[\u200e\u200f\u202a-\u202e\u2066-\u2069]/g, "").replace(/[\s\u00a0]+/g, " ").trim();

// Two-column rows of every table on the page, as [label, value].
export function table(html) {
  const rows = [];
  for (const [, row] of html.matchAll(/<tr[^>]*>([\s\S]*?)<\/tr>/gi)) {
    const cells = [...row.matchAll(/<t[dh][^>]*>([\s\S]*?)<\/t[dh]>/gi)].map(([, cell]) => stripTags(cell.replace(/<br\s*\/?>|<\/p>|<\/li>/gi, " | ")).replace(/(\s*\|\s*)+/g, " | ").replace(/^ ?\| ?| ?\| ?$/g, ""));
    if (cells.length === 2 && cells[0] && cells[1] && cells[0].length < 90 && cells[1].length < 1500) rows.push(cells);
  }
  return rows;
}
