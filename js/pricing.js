// Price state and total-cost rules. No amount is ever guessed: a cost that has
// no verified rule or source is reported as unknown and the total as incomplete.
const HOUR = 3_600_000;

export function priceState(record, { now = Date.now(), freshnessHours = 24 } = {}) {
  if (!record || !Number.isFinite(record.price) || record.price <= 0) return { state: "none" };
  const fetched = Date.parse(record.fetchedAt);
  if (!Number.isFinite(fetched) || fetched > now + HOUR || !record.source) return { state: "none" };
  const stale = now - fetched > freshnessHours * HOUR;
  return {
    state: stale ? "stale" : "fresh",
    price: record.price,
    currency: record.currency,
    fetchedAt: record.fetchedAt,
    availability: record.availability,
    source: record.source,
  };
}

export function formatMoney(value, currency) {
  return new Intl.NumberFormat("en-US", { style: "currency", currency }).format(value);
}

const round = (value) => Math.round(value * 100) / 100;

export function convert(amount, from, to, rates) {
  if (from === to) return amount;
  if (!rates?.source || !Number.isFinite(Date.parse(rates.asOf))) return null;
  const rate = (code) => (code === rates.base ? 1 : rates.perUnit[code]);
  const [a, b] = [rate(from), rate(to)];
  return a > 0 && b > 0 ? (amount * a) / b : null;
}

const usable = (rule) => Boolean(rule?.source && rule?.verifiedOn);

// Every line has status "known", "estimated" or "unknown".
export function totalCost(record, retailer, rules) {
  const { price, currency } = record;
  const lines = [{ label: "Product price", amount: price, status: "known" }];
  const shipping = record.shipping;
  const shippingKnown = Number.isFinite(shipping?.amount) && shipping.amount >= 0 && shipping.currency === currency;
  lines.push({ label: "Shipping", amount: shippingKnown ? shipping.amount : null, status: shippingKnown ? "known" : "unknown" });

  if (retailer.region === "IL") {
    const included = record.vatIncluded === true;
    lines.push({ label: included ? "VAT (included in the price)" : "VAT", amount: included ? 0 : null, status: included ? "known" : "unknown" });
  } else {
    const usd = convert(price, currency, "USD", rules.exchangeRates);
    const vat = rules.importVat;
    let vatAmount = null;
    if (usable(vat) && usd !== null && shippingKnown) {
      vatAmount = usd <= vat.exemptUpToUsd ? 0 : round((price + shipping.amount) * vat.rate);
    }
    lines.push({ label: "Import VAT", amount: vatAmount, status: vatAmount === null ? "unknown" : "estimated" });
    const duties = rules.importDuties;
    const dutyFree = usable(duties) && usd !== null && usd <= duties.freeUpToUsd;
    lines.push({ label: "Customs, purchase tax and handling fees", amount: dutyFree ? 0 : null, status: dutyFree ? "estimated" : "unknown" });
  }
  const complete = lines.every((line) => line.status !== "unknown");
  return {
    currency,
    lines,
    complete,
    estimated: lines.some((line) => line.status === "estimated"),
    subtotal: round(lines.reduce((sum, line) => sum + (line.amount ?? 0), 0)),
  };
}

// A previous price needs its own dated evidence for the same offer. It is never derived.
export function previousPrice(record) {
  const p = record?.previous;
  if (!p || !(p.price > record.price) || p.currency !== record.currency) return null;
  if (p.offerId !== record.offerId || !p.source || !p.method) return null;
  const observed = Date.parse(p.observedAt);
  return Number.isFinite(observed) && observed < Date.parse(record.fetchedAt) ? p : null;
}
