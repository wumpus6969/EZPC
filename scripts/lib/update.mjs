import { indexOffers, mergePrices } from "./validate.mjs";

// Status: "disabled" (no authorised source), "failed" (nothing published) or
// "partial" / "ok" (at least one valid record).
export async function runUpdate({ catalog, retailers, current, adapters, now = Date.now() }) {
  const offers = indexOffers(catalog);
  const active = retailers.filter((retailer) => retailer.authorization.status === "approved" && retailer.authorization.evidence && adapters[retailer.adapter]);
  if (!active.length) return { status: "disabled", accepted: 0, next: current, quarantine: [], failures: [] };
  const incoming = [];
  const failures = [];
  for (const retailer of active) {
    const own = [...offers.values()].filter(({ offer }) => offer.retailerId === retailer.id);
    try {
      const records = await adapters[retailer.adapter]({ retailer, offers: own });
      if (!Array.isArray(records) || !records.length) throw new Error("no records returned");
      const ownIds = new Set(own.map(({ offer }) => offer.id));
      const foreign = records.filter((record) => offers.has(record?.offerId) && !ownIds.has(record.offerId));
      if (foreign.length) throw new Error("records for another retailer");
      incoming.push(...records);
    } catch (error) {
      failures.push({ retailer: retailer.id, error: error.message });
    }
  }
  const { next, accepted, quarantine } = mergePrices(current, incoming, { offers, retailers, now });
  const status = accepted === 0 ? "failed" : failures.length || quarantine.length ? "partial" : "ok";
  return { status, accepted, next, quarantine, failures };
}
