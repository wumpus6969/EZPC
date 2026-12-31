// LG: the specification table of a monitor on lg.com. A product is matched only by its full model code with the colour letter,
// "27GP850-B", which is the last part of the address, and the page must then carry the same code.
import { decode, stripTags } from "../lib/html.mjs";

export const host = "www.lg.com";
export const categories = ["monitor"];
export const maker = "LG";
// The sites describe the same models. The first page that states anything is read.
const SITES = ["uk", "au", "ca_en", "de", "de/business", "uk/business"];
const CODE = /\b\d{2}[A-Z]{1,3}\d{2,3}[A-Z]{0,4}(?:-[A-Z])?(?![A-Z0-9-])/i;
const plain = (text) => text.toLowerCase().replace(/[^a-z0-9]+/g, "");

export async function index(site) {
  const pages = new Map();
  for (const name of SITES) for (const [, path, slug] of (await site.page(`/${name}/sitemap.xml`)).matchAll(/<loc>https:\/\/www\.lg\.com(\/[^<]*\/(?:monitors|monitore|alle-monitore|stanbyme)\/(?:[^/<]+\/)?([^/<]+)\/?)<\/loc>/g)) {
    if (CODE.exec(slug)?.[0] === slug ) pages.set(plain(slug), [...(pages.get(plain(slug)) ?? []), path]);
  }
  return pages;
}
export function find(product, pages) {
  const [name, mpn] = [product.name, product.mpn ?? ""].map((text) => text.match(CODE)?.[0]);
  if (name && mpn && !plain(mpn).startsWith(plain(name))) return null; // Two codes: it is not known which one is sold.
  return pages.get(plain(mpn ?? name ?? "")) ?? null;
}
const text = (html) => stripTags(decode(html)).replace(/[\u200e\u200f]/g, "").trim();

export function read(html, category, path = "") {
  const codes = [...html.matchAll(/"(?:sku|model|mpn)":\s*"([^".]+)[^"]*"/g)].map((match) => plain(match[1]));
  const wanted = plain(path.split("/").filter(Boolean).at(-1) ?? "");
  const rows = new Map();
  for (const [, title, value] of html.matchAll(/c-compare-selling__spec-name">([\s\S]*?)<\/div>\s*<div class="[^"]*c-compare-selling__spec-desc">([\s\S]*?)<\/div>/g)) if (!rows.has(text(title))) rows.set(text(title), text(value));
  const row = (...names) => names.map((name) => rows.get(name) ?? rows.get(`Display - ${name}`)).find(Boolean) ?? "";
  const size = row("Size [Inch]", "Size (Inch)", "Size (Inch / cm)", "Screen Size", "Größe [Zoll]", "Bildschirmdiagonale").replaceAll(",", ".");
  const resolution = row("Resolution", "Auflösung", "Native Auflösung", "Display Resolution", "Max.Auflösung").replace(/(\d),(\d{3})/g, "$1$2").match(/(\d{4})\s*[x×]\s*(\d{4})/i);
  // "180 200 (O/C)" is two rates, and which of them counts is not for us to choose.
  const rates = row("Refresh Rate (Max.) [Hz]", "Refresh Rate", "Bildwiederholfrequenz (Max.) [Hz]").match(/\d+/g) ?? [];
  const curve = row("Curvature", "Curved", "Krümmung");
  return {
    // Older pages leave the colour letter out of the code, but not out of the address.
    name: codes[0] ?? "", same: () => codes.some((code) => code === wanted || code === wanted.slice(0, -1)),
    specs: {
      sizeIn: Number(size.match(/(\d{2}(?:\.\d+)?)\s*(?:["“”″]|inch|zoll)/i)?.[1] ?? size.match(/^\d{2}(?:\.\d+)?$/)?.[0]) || undefined,
      resolution: resolution ? `${resolution[1]}x${resolution[2]}` : undefined,
      refreshHz: rates.length === 1 ? Number(rates[0]) : undefined,
      panel: row("Panel Type", "Panel-Typ", "Panel Technology", "Weitwinkeltechnologie").match(/OLED|IPS|VA|TN/)?.[0],
      curved: /\d{3,4}\s?R/.test(curve) || /curved/i.test(size) ? true : /^(?:no|nein)$/i.test(curve) ? false : undefined,
    },
  };
}
