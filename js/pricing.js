// Price state and total-cost rules. No amount is ever guessed: a cost that has
// no verified rule or source is reported as unknown and the total as incomplete.
const HOUR = 3_600_000;

export function priceState(record, { now = Date.now(), freshnessHours = 24 } = {}) {
  if (!record || !Number.isFinite(record.price) || record.price <= 0) return { state: "none" };
  const fetched = Date.parse(record.fetchedAt);
  if (!Number.isFinite(fetched) || fetched > now + HOUR || !record.source) return { state: "none" };
  if (record.missingSince) return { state: "none", missingSince: record.missingSince };
  const stale = now - fetched > freshnessHours * HOUR;
  return { state: stale ? "stale" : "fresh", price: record.price, currency: record.currency, fetchedAt: record.fetchedAt, availability: record.availability, source: record.source };
}

const round = (value) => Math.round(value * 100) / 100;

// rates: { base: "ILS", perUnit: { USD: ... }, source, asOf } from the Bank of Israel.
export function convert(amount, from, to, rates) {
  if (from === to) return amount;
  if (!rates?.source || !Number.isFinite(Date.parse(rates.asOf))) return null;
  const rate = (code) => (code === rates.base ? 1 : rates.perUnit[code]);
  const [a, b] = [rate(from), rate(to)];
  return a > 0 && b > 0 ? (amount * a) / b : null;
}

const usable = (rule) => Boolean(rule?.source && rule?.verifiedOn);

// A price older than the freshness limit is still shown for two weeks, always with its date. It never
// counts as current: it is not compared, sorted, budgeted or called the lowest.
export const SEEN_DAYS = 14;
export function seenOffer(product, now = Date.now()) {
  return product.offers.filter((offer) => offer.price.state === "stale" && now - Date.parse(offer.price.fetchedAt) < SEEN_DAYS * 24 * HOUR).sort((a, b) => Date.parse(b.price.fetchedAt) - Date.parse(a.price.fetchedAt))[0] ?? null;
}

// Every line has a string key and status "known", "estimated" or "unknown".
export function totalCost(record, retailer, rules) {
  const { price, currency } = record;
  const lines = [{ key: "cost.product", amount: price, status: "known" }];
  const shipping = record.shipping;
  const shippingKnown = Number.isFinite(shipping?.amount) && shipping.amount >= 0 && shipping.currency === currency;
  lines.push({ key: "cost.shipping", amount: shippingKnown ? shipping.amount : null, status: shippingKnown ? "known" : "unknown" });
  if (retailer.region === "IL") {
    const included = record.vatIncluded === true;
    lines.push({ key: included ? "cost.vatIncluded" : "cost.vat", amount: included ? 0 : null, status: included ? "known" : "unknown" });
  } else {
    const usd = convert(price, currency, "USD", rules.exchangeRates);
    const vat = rules.importVat;
    let vatAmount = null;
    if (usable(vat) && usd !== null && shippingKnown) vatAmount = usd <= vat.exemptUpToUsd ? 0 : round((price + shipping.amount) * vat.rate);
    lines.push({ key: "cost.importVat", amount: vatAmount, status: vatAmount === null ? "unknown" : "estimated" });
    const duties = rules.importDuties;
    const dutyFree = usable(duties) && usd !== null && usd <= duties.freeUpToUsd;
    lines.push({ key: "cost.duties", amount: dutyFree ? 0 : null, status: dutyFree ? "estimated" : "unknown" });
  }
  const subtotal = round(lines.reduce((sum, line) => sum + (line.amount ?? 0), 0));
  const inShekels = convert(subtotal, currency, "ILS", rules.exchangeRates);
  return {
    currency,
    lines,
    complete: lines.every((line) => line.status !== "unknown"),
    estimated: lines.some((line) => line.status === "estimated"),
    subtotal,
    ils: inShekels === null ? null : round(inShekels),
    converted: currency !== "ILS",
  };
}

// Offers with a complete known cost come first, cheapest first; then partial ones; then links only.
export function rankOffers(offers, rules) {
  const rank = (row) => (row.offer.price.state !== "fresh" ? 3 : row.offer.price.availability === "out-of-stock" ? 2 : row.cost.complete ? 0 : 1);
  return offers
    .map((offer) => ({ offer, cost: offer.price.state === "none" ? null : totalCost(offer.record, offer.retailer, rules) }))
    .sort((a, b) => rank(a) - rank(b) || (a.cost?.ils ?? Infinity) - (b.cost?.ils ?? Infinity) || a.offer.retailer.name.localeCompare(b.offer.retailer.name));
}

// The one price to show for a product. It is called the lowest only when at
// least two retailers have a fresh price for the same variant.
export function bestOffer(product, rules) {
  const live = rankOffers(product.offers, rules).filter(({ offer, cost }) => offer.price.state === "fresh" && offer.price.availability !== "out-of-stock" && cost.ils !== null);
  if (!live.length) return null;
  const retailers = new Set(live.map(({ offer }) => offer.retailerId)).size;
  const { record } = live[0].offer;
  // What the shop charges for the product itself, before delivery.
  const price = round(convert(record.price, record.currency, "ILS", rules.exchangeRates));
  return { ...live[0], price, retailers, comparable: retailers > 1 && live.every(({ cost }) => cost.complete) };
}

// A previous price needs its own dated evidence for the same offer. It is never derived.
export function previousPrice(record, history) {
  const own = (history?.offers?.[record?.offerId] ?? []).filter((point) => point.currency === record.currency && Date.parse(point.at) < Date.parse(record.fetchedAt));
  const last = own.findLast((point) => point.price !== record.price);
  return last && last.price > record.price ? last : null;
}
