// One adapter per authorised retailer. An adapter gets the retailer and its
// catalog offers and returns price records (see docs/ARCHITECTURE.md).
// Use safeFetch for every request. No live adapter exists yet: EZPC has no
// recorded permission from any retailer.
export const adapters = {};
