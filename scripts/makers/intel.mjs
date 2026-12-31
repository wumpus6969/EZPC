// Intel: the specification page of each processor. The page of a chipset lists every processor that works with it, with
// the address of its specifications, so one page finds a whole generation.
import { stripTags } from "../lib/html.mjs";

export const host = "www.intel.com";
export const categories = ["cpu"];
export const maker = "Intel";
const CHIPSETS = ["218833/intel-z690-chipset", "237777/intel-z890-chipset", "196612/intel-z590-chipset"];
const base = "/content/www/us/en/products/sku/";
// "14700kf", or "u9285k" and "u7270kplus" for the Ultra models.
export function model(text) {
  const ultra = text.match(/ultra\W*(\d)\W+(?:processor\W+)?(\d{3}[a-z]{0,2})\b(\W+plus\b)?/i);
  if (ultra) return `u${ultra[1]}${ultra[2]}${ultra[3] ? "plus" : ""}`.toLowerCase();
  return text.match(/\bi[3579]\W*(?:processor\W+)?(1\d{4}[a-z]{0,2})\b/i)?.[1].toLowerCase() ?? null;
}

export async function index(site) {
  const pages = new Map();
  for (const chipset of CHIPSETS) {
    for (const [, id, slug] of (await site.page(`${base}${chipset}/compatible.html`)).matchAll(/products\/sku\/(\d+)\/(intel-core-[a-z0-9-]+)/g)) if (model(slug)) pages.set(model(slug), `${base}${id}/${slug}/specifications.html`);
  }
  return pages;
}
export const find = (product, pages) => pages.get(model(product.name)) ?? null;

// The table of the page. GPU Name stands only on the page of a processor that has graphics of its own.
export function read(html) {
  const rows = new Map([...html.matchAll(/<div class="row-key">\s*([^<]+?)\s*<[\s\S]*?<div class="row-value">([\s\S]*?)<\/div>/g)].map(([, key, value]) => [stripTags(key), stripTags(value)]));
  const number = (key, unit) => Number(rows.get(key)?.match(new RegExp(`^(\\d+)${unit}$`))?.[1]) || undefined;
  const name = stripTags(html.match(/<title>([^<]*)/)?.[1] ?? "");
  return {
    name, same: (product) => model(name) === model(product.name),
    specs: {
      cores: number("Total Cores", ""),
      basePowerW: number("Processor Base Power", " W") ?? number("TDP", " W"),
      maxPowerW: number("Maximum Turbo Power", " W"),
      socket: rows.get("Sockets Supported")?.match(/^FC(LGA\d{4})$/)?.[1],
      integratedGraphics: rows.has("Total Cores") ? rows.has("GPU Name") : undefined,
    },
  };
}
