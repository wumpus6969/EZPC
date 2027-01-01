// Price state and total-cost rules. No amount is ever guessed: a cost that has
// no verified rule or source is reported as unknown and the total as incomplete.
const HOUR = 3_600_000;

export function priceState(record, { now = Date.now(), freshnessHours = 24, expires = false } = {}) {
  if (!record || !Number.isFinite(record.price) || record.price <= 0) return { state: "none" };
  const fetched = Date.parse(record.fetchedAt);
  if (!Number.isFinite(fetched) || fetched > now + HOUR || !record.source) return { state: "none" };
  if (record.missingSince) return { state: "none", missingSince: record.missingSince };
  const stale = now - fetched > freshnessHours * HOUR;
  if (stale && expires) return { state: "none" }; // The shop's terms do not allow an old price to be shown, dated or not.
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

// A price abroad is a price to compare only when delivery to Israel and every cost on the way are known.
const landed = ({ offer, cost }) => offer.retailer.region === "IL" || (offer.record.shipsToIsrael === true && cost.complete && cost.ils !== null);
const buyable = ({ offer }) => offer.price.state === "fresh" && offer.price.availability !== "out-of-stock";

// Current offers in stock come first, cheapest first, and offers from abroad with an unknown cost after them. Totals are compared only when every shop's delivery cost is
// known. If one is not, the prices of the product itself are compared, and the page says "before delivery".
export function rankOffers(offers, rules) {
  const rows = offers.map((offer) => {
    const cost = offer.price.state === "none" ? null : totalCost(offer.record, offer.retailer, rules);
    return { offer, cost, itemIls: cost && convert(offer.record.price, offer.record.currency, "ILS", rules.exchangeRates) };
  });
  const totals = rows.filter((row) => buyable(row) && landed(row)).every((row) => row.cost.complete && row.cost.ils !== null);
  const amount = (row) => (totals ? row.cost?.ils : row.itemIls) ?? Infinity;
  const rank = (row) => (row.offer.price.state === "none" ? 3 : row.offer.price.state !== "fresh" ? 2 : row.offer.price.availability === "out-of-stock" || row.offer.record.shipsToIsrael === false ? 1.5 : landed(row) ? 0 : 1);
  return rows.sort((a, b) => rank(a) - rank(b) || amount(a) - amount(b) || (a.cost?.ils ?? Infinity) - (b.cost?.ils ?? Infinity) || a.offer.retailer.name.localeCompare(b.offer.retailer.name));
}

// A boxed processor comes with a box, sometimes a cooler, and another warranty. It is not compared with a bare one.
export const samePack = (product, a, b) => product.category !== "cpu" || (a.offer.record.variant ?? null) === (b.offer.record.variant ?? null);

// Two shops with one and the same price list count as one seller (`samePricesAs` in data/retailers.json). Both are listed, but
// together they never make "the lowest of two shops".
export const sellerOf = (retailer) => retailer.samePricesAs ?? retailer.id;
export const sellerById = (retailers) => { const owner = new Map(retailers.map((retailer) => [retailer.id, sellerOf(retailer)])); return (id) => owner.get(id) ?? id; };

// The one price to show for a product. It is called the lowest only among the shops that were checked, only when
// at least two of them have a current price for the same variant, and only when prices are comparable: new against
// new, and shops in Israel against shops in Israel unless every cost is known.
export function bestOffer(product, rules, { abroad = false } = {}) {
  const open = rankOffers(product.offers, rules).filter((row) => buyable(row) && row.itemIls !== null && row.offer.record.shipsToIsrael !== false);
  // An offer from abroad whose full cost is not known is listed, but it does not take part in the comparison,
  // in a budget or in a total. Only a page that explains this asks for it.
  const near = open.filter(landed);
  const all = near.length || !abroad ? near : open;
  if (!all.length) return null;
  const live = all.filter((row) => samePack(product, row, all[0]));
  const retailers = new Set(live.map(({ offer }) => sellerOf(offer.retailer))).size;
  const price = round(live[0].itemIls);
  const totals = live.every(({ cost }) => cost.complete);
  const alike = live.every(({ offer }) => offer.record.condition !== "used" && offer.record.condition !== "refurbished") && (totals || live.every(({ offer }) => offer.retailer.region === "IL" && offer.record.vatIncluded === true));
  return { ...live[0], price, highest: round(Math.max(...live.map((row) => row.itemIls))), retailers, totals, landed: landed(live[0]), comparable: retailers > 1 && alike };
}

// A previous price needs its own dated evidence for the same offer. It is never derived.
export function previousPrice(record, history) {
  const own = (history?.offers?.[record?.offerId] ?? []).filter((point) => point.currency === record.currency && Date.parse(point.at) < Date.parse(record.fetchedAt));
  const last = own.findLast((point) => point.price !== record.price);
  return last && last.price > record.price ? last : null;
}
