// What the overseas affiliate programmes have in common. They are asked about products that are already in the
// catalogue, and an answer counts only when it carries the same barcode or the same maker's part number.
import { safeFetch } from "./safe-fetch.mjs";

export const plain = (value) => String(value ?? "").toLowerCase().replace(/[^a-z0-9]/g, "");
const digits = (value) => String(value ?? "").replace(/\D/g, "").replace(/^0+/, "");

// Every version in the catalogue that can be identified without its name.
export function targets(files, wanted) {
  return Object.values(files).flatMap(({ category, products }) => products.flatMap((model) => model.variants.map((variant) => ({
    id: variant.id, category, brand: model.manufacturer, gtin: variant.gtin ?? null, mpn: variant.mpn && plain(variant.mpn).length >= 6 ? variant.mpn : null,
  })))).filter((target) => (target.gtin || target.mpn) && (!wanted || wanted.has(target.id)));
}

// A barcode that differs always wins over a part number that agrees.
export function same(target, { gtins = [], mpn = null }) {
  const codes = gtins.map(digits).filter(Boolean);
  if (target.gtin && codes.length) return codes.includes(digits(target.gtin));
  return Boolean(target.mpn && mpn && plain(target.mpn) === plain(mpn));
}

export const pause = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// Keys never reach a log: every secret is removed from the text of an error.
export async function call(url, { host, contentTypes = ["application/json"], secrets = [], fetcher = safeFetch, ...options }) {
  try {
    return String(await fetcher(url, { allowedHosts: [host], contentTypes, ...options }));
  } catch (error) {
    throw new Error(secrets.filter(Boolean).reduce((text, secret) => text.replaceAll(secret, "***"), `${host}: ${error.message}`));
  }
}

export function secretsFrom(env, names) {
  const missing = names.filter((name) => !env[name]);
  if (missing.length) throw new Error(`${missing.join(", ")} not set`);
  return names.map((name) => env[name]);
}
