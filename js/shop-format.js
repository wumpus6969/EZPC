// The files the shop pages read (data/shop/<category>.json) hold only products that are on sale, with their
// offers next to them. Values that are the same in almost every offer are left out and restored here.
const DEFAULTS = { currency: "ILS", vatIncluded: true, availability: "in-stock", condition: "new", shipping: null, warranty: null, importer: null, variant: null };

export function packOffer(record, retailer) {
  const packed = { r: record.retailerId, i: record.itemId, p: record.productId, price: record.price, at: record.fetchedAt, m: record.source.method };
  if (record.url !== retailer.itemUrl?.replace("{id}", record.itemId)) packed.url = record.url;
  for (const [key, value] of Object.entries(DEFAULTS)) if (JSON.stringify(record[key] ?? null) !== JSON.stringify(value)) packed[key] = record[key] ?? null;
  return packed;
}

export function unpackOffer({ r: retailerId, i: itemId, p: productId, m: method, at, h, ...rest }, retailers) {
  const retailer = retailers.find((item) => item.id === retailerId);
  return { ...DEFAULTS, url: retailer?.itemUrl?.replace("{id}", itemId) ?? null, ...rest, offerId: `${retailerId}-${itemId}`, productId, retailerId, itemId, fetchedAt: at, source: { retailerId, method }, history: h ?? null };
}
