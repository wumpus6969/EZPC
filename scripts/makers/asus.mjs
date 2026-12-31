// ASUS: the "Tech Specs" page of motherboards and graphics cards. A product is matched only when its whole name, without
// words that every shop adds, is the name in the address of the page, and the page then shows that same name.
import { decode, stripTags } from "../lib/html.mjs";

export const host = "www.asus.com";
export const categories = ["motherboard", "gpu"];
export const maker = "ASUS";
const plain = (text) => text.toLowerCase().replace(/[^a-z0-9]+/g, "");
const NOISE = /\b(?:asus|motherboard|matx|m-atx|micro-?atx|e-atx|atx|mini-itx|itx|am5|am4|lga\s?\d+|intel|amd|geforce|radeon|graphics card|black|gray)\b/gi;

export async function index(site) {
  const list = await site.page("/sitemap.xml");
  const files = [...list.matchAll(/<loc>https:\/\/www\.asus\.com(\/sitemap\/global\d+\.xml)/g)].map((match) => match[1]);
  const pages = new Map();
  for (const file of files) for (const [, path, slug] of (await site.page(file)).matchAll(/<loc>https:\/\/www\.asus\.com(\/motherboards-components\/(?:motherboards|graphics-cards)\/[^/<]+\/([^/<]+)\/techspec\/)/g)) pages.set(plain(slug), path);
  return pages;
}
// The maker leaves the colour out of the name when it is black or gray. White has a page of its own.
export function find(product, pages) {
  const name = product.name.replace(product.mpn ?? "\0", "").replace(/\b90[a-z]{2}[a-z0-9]{4}(?:-[a-z0-9]+)*/gi, "");
  for (const text of [name.replace(/^asus/i, ""), name.replace(NOISE, " "), name.replace(NOISE, " ").replace(/\bddr[45]\b/gi, " "), product.mpn ?? ""]) if (plain(text).length > 5 && pages.has(plain(text))) return pages.get(plain(text));
  return null;
}
const nameOf = (html) => stripTags(html.match(/class="pdName"[^>]*>([\s\S]*?)<\/div>/)?.[1] ?? "");
const rowsOf = (html) => new Map([...html.matchAll(/<div class="rowTableTitle">([\s\S]*?)<\/div>([\s\S]*?)(?=<div class="rowTableTitle">|<footer|$)/g)].map(([, title, body]) => [stripTags(decode(title)), [...body.matchAll(/rowTableItems___\w+"[^>]*>([\s\S]*?)<\/div>/g)].map((match) => stripTags(match[1].replace(/<br\s*\/?>|<\/p>|<\/li>/gi, " | "))).join(" | ")]));
const count = (text, pattern) => { const found = [...text.matchAll(pattern)].map((match) => Number(match[1])); return found.length ? found.reduce((sum, number) => sum + number, 0) : undefined; };
const FORMS = { atx: "ATX", matx: "Micro-ATX", microatx: "Micro-ATX", minititx: "Mini-ITX", miniitx: "Mini-ITX", eatx: "E-ATX" };

export function read(html, category, path = "") {
  // The page of another product, for example after a redirect, is not used.
  const same = () => plain(nameOf(html)) === plain(path.split("/").at(-3) ?? "");
  const rows = rowsOf(html);
  const row = (...names) => names.map((name) => rows.get(name)).find(Boolean) ?? "";
  if (category === "motherboard") {
    const memory = row("Memory");
    const storage = row("Storage");
    const slots = memory.match(/(\d) x DIMM/);
    const max = memory.match(/max\.?(?:imum)?(?: memory)?(?: capacity)?\D{0,12}(\d+)\s?GB/i);
    return {
      name: nameOf(html), same,
      specs: {
        socket: row("CPU").match(/\b(AM[45])\b/)?.[1] ?? row("CPU").match(/LGA\s?(\d{4})/)?.[0].replace(/\s/, ""),
        chipset: row("Chipset").match(/\b([ABHQWXZ]\d{3}E?M?)\b/)?.[1],
        memoryType: memory.match(/\bDDR[45]\b/)?.[0],
        dimmSlots: slots ? Number(slots[1]) : undefined,
        maxMemoryGb: max ? Number(max[1]) : undefined,
        // "2 x M.2 slots and 4 x SATA 6Gb/s ports" at the start of the row is the total. Ports that need an adapter cable do not count, so such boards are left out.
        sataPorts: /SlimSAS/i.test(storage) ? undefined : Number(storage.match(/support(?:s|ed)?[^|]{0,40}?(\d) x SATA|and (\d) x SATA/i)?.slice(1).find(Boolean)) || undefined,
        formFactor: FORMS[plain(row("Form Factor").match(/(?:Extended |E-|Micro-?|m|Mini-?)?(?:ATX|ITX)/i)?.[0].replace(/extended /i, "e") ?? "")],
        wifi: /Wi-?Fi/i.test(row("Wireless & Bluetooth", "Wireless", "Wireless & Bluetooth®")) || undefined,
      },
    };
  }
  const size = row("Dimensions").match(/([\d.]+)\s*[x×*]\s*([\d.]+)\s*[x×*]\s*([\d.]+)\s*mm/i)?.slice(1).map(Number);
  const power = row("Power Connectors");
  const plugs = Object.fromEntries([["16-pin", /(\d) x 16-?pin/gi], ["8-pin", /(\d) x 8-?pin/gi], ["6-pin", /(\d) x 6-?pin/gi]].map(([key, pattern]) => [key, count(power, pattern)]).filter(([, value]) => value));
  return {
    name: nameOf(html), same,
    specs: {
      chip: row("Graphic Engine").match(/(RTX|GTX|RX)\s?(\d{4})\s?(Ti SUPER|Ti|SUPER|XTX|XT|GRE)?/i)?.slice(1).filter(Boolean).join(" ").replace(/\bTI\b/, "Ti"),
      vramGb: Number(row("Video Memory").match(/(\d+)\s?GB/)?.[1]) || undefined,
      vramType: row("Video Memory").match(/GDDR\dX?/)?.[0],
      lengthMm: size && size[0] > size[1] ? size[0] : undefined,
      heightMm: size && size[0] > size[1] ? size[1] : undefined,
      slots: Number(row("Slot").match(/([\d.]+)\s*slot/i)?.[1]) || undefined,
      recommendedPsuW: Number(row("Recommended PSU").match(/(\d{3,4})\s?W/)?.[1]) || undefined,
      powerConnectors: Object.keys(plugs).length ? plugs : undefined,
    },
  };
}
