// Filter values come only from structured catalog fields.
const value = (name, format = String) => (product) => {
  const spec = product.specs[name];
  return spec ? [spec.value].flat().map(format) : [];
};

const COMMON = [
  { key: "manufacturer", label: "Manufacturer", values: (product) => [product.manufacturer] },
  { key: "retailer", label: "Retailer", values: (product) => product.offers.map((offer) => offer.retailer.name) },
];
const BY_CATEGORY = {
  CPU: [{ key: "socket", label: "Socket", values: value("socket") }, { key: "family", label: "Family", values: value("family") }],
  GPU: [{ key: "vram", label: "Video memory", values: value("vramGb", (gb) => `${gb} GB`) }],
  Motherboard: [
    { key: "socket", label: "Socket", values: value("socket") },
    { key: "chipset", label: "Chipset", values: value("chipset") },
    { key: "memoryType", label: "Memory type", values: value("memoryType") },
    { key: "formFactor", label: "Size", values: value("formFactor") },
  ],
  Memory: [{ key: "capacity", label: "Capacity", values: value("capacityGb", (gb) => `${gb} GB`) }, { key: "speed", label: "Speed", values: value("speedMts", (speed) => `${speed} MT/s`) }],
  Storage: [
    { key: "placement", label: "Placement", values: value("placement") },
    { key: "interface", label: "Interface", values: value("interface") },
    { key: "capacity", label: "Capacity", values: value("capacityTb", (tb) => `${tb} TB`) },
  ],
  PSU: [{ key: "wattage", label: "Rating", values: value("wattageW", (watts) => `${watts} W`) }],
  Case: [{ key: "board", label: "Motherboard size", values: value("motherboardFormFactors") }],
};

export const filterDefinitions = (category) => [...COMMON, ...(BY_CATEGORY[category] ?? [])];

export function applyFilters(products, category, selected) {
  const definitions = filterDefinitions(category);
  return products.filter(
    (product) => (category === "All" || product.category === category) && definitions.every(({ key, values }) => !selected[key] || values(product).includes(selected[key])),
  );
}

export function optionsFor(products, category, selected, definition) {
  const others = { ...selected, [definition.key]: "" };
  return [...new Set(applyFilters(products, category, others).flatMap(definition.values))].sort((a, b) => a.localeCompare(b, "en", { numeric: true }));
}
