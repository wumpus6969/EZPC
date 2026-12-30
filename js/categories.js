// What each category is, which facts matter in it and how it is filtered.
// Shared by the site, the page generator, the update job and the tests.
// `path: null` means the category has no verified products and no page.
const enumField = (key, extra = {}) => ({ key, type: "enum", ...extra });
const rangeField = (key, extra = {}) => ({ key, type: "min", ...extra });

export const CATEGORIES = {
  cpu: { group: "parts", path: "/components/cpu/", icon: "cpu", key: ["socket", "cores", "basePowerW"], filters: [enumField("socket"), enumField("family"), rangeField("cores"), enumField("integratedGraphics")], sort: "cores" },
  gpu: { group: "parts", path: "/components/gpu/", icon: "gpu", key: ["chip", "vramGb", "lengthMm"], filters: [enumField("chip"), rangeField("vramGb"), { key: "lengthMm", type: "max" }, { key: "recommendedPsuW", type: "max" }], sort: "vramGb" },
  motherboard: { group: "parts", path: "/components/motherboard/", icon: "motherboard", key: ["socket", "memoryType", "formFactor"], filters: [enumField("socket"), enumField("chipset"), enumField("memoryType"), enumField("formFactor"), enumField("wifi")] },
  memory: { group: "parts", path: "/components/memory/", icon: "memory", key: ["memoryType", "capacityGb", "speedMtps"], filters: [enumField("memoryType"), enumField("capacityGb"), rangeField("speedMtps")], sort: "capacityGb" },
  storage: { group: "parts", path: "/components/storage/", icon: "storage", key: ["interface", "placement", "capacityGb"], filters: [enumField("placement"), enumField("interface"), enumField("capacityGb"), enumField("pcieGen")] },
  psu: { group: "parts", path: "/components/psu/", icon: "psu", key: ["wattageW", "efficiency", "formFactor"], filters: [rangeField("wattageW"), enumField("efficiency"), enumField("formFactor")], sort: "wattageW" },
  case: { group: "parts", path: "/components/case/", icon: "case", key: ["motherboardFormFactors", "maxGpuLengthMm", "maxCoolerHeightMm"], filters: [enumField("motherboardFormFactors"), rangeField("maxGpuLengthMm"), rangeField("maxCoolerHeightMm"), enumField("radiatorSizesMm")], sort: "maxGpuLengthMm" },
  cooler: { group: "parts", path: "/components/cooler/", icon: "cooler", key: ["type", "ratedW", "heightMm", "radiatorMm"], filters: [enumField("type"), enumField("sockets"), rangeField("ratedW"), enumField("radiatorMm")] },
  phone: { group: "devices", path: "/phones/", icon: "phone", key: ["os", "sizeIn", "storageGb", "sim"], filters: [enumField("os"), enumField("modelName"), enumField("storageGb"), rangeField("sizeIn"), rangeField("videoHours"), rangeField("batteryMah"), enumField("sim"), enumField("foldable")], sort: "storageGb" },
  tablet: { group: "devices", path: "/tablets/", icon: "tablet", key: ["sizeIn", "chip", "storageGb"], filters: [enumField("modelName"), enumField("storageGb"), rangeField("sizeIn"), enumField("panel")], sort: "sizeIn" },
  laptop: { group: "devices", path: "/laptops/", icon: "laptop", key: ["sizeIn", "cpu", "cpuOptions", "gpuOptions", "ramGb", "ramOptionsGb"], filters: [enumField("os"), rangeField("sizeIn"), enumField("panel"), enumField("cpu"), enumField("cpuOptions"), enumField("gpuOptions"), rangeField("ramGb")], sort: "sizeIn" },
  desktop: { group: "devices", path: "/desktops/", icon: "case", key: ["cpu", "ramGb", "storageGb"], filters: [enumField("kind"), enumField("cpu"), enumField("ramGb"), enumField("storageGb")], sort: "ramGb" },
  monitor: { group: "devices", path: "/monitors/", icon: "monitor", key: ["sizeIn", "resolution", "refreshHz"], filters: [enumField("sizeIn"), enumField("resolution"), rangeField("refreshHz"), enumField("panel"), enumField("curved"), enumField("portable"), rangeField("usbCPowerW")], sort: "refreshHz" },
  keyboards: { group: "extras", path: "/keyboards/", icon: "keyboard", key: ["kind", "connection"], filters: [enumField("kind"), enumField("connection")] },
  headphones: { group: "extras", path: "/headphones/", icon: "headphones", key: ["connection"], filters: [enumField("connection")] },
};

// Asked for, but there is no verified product data. Shown as unavailable, never as an empty page.
export const PLANNED = ["networking", "accessories"];

// Sub-pages: a category with a filter already applied.
export const VIEWS = {
  iphone: { category: "phone", path: "/phones/iphone/", fixed: { os: "iOS" } },
  android: { category: "phone", path: "/phones/android/", fixed: { os: "Android" } },
};

export const BUILD_SLOTS = ["cpu", "motherboard", "memory", "gpu", "storage", "psu", "case", "cooler"];

export const UNITS = {
  basePowerW: "W", maxPowerW: "W", chipPowerW: "W", recommendedPsuW: "W", wattageW: "W", ratedW: "W", usbCPowerW: "W",
  lengthMm: "mm", heightMm: "mm", maxGpuLengthMm: "mm", maxCoolerHeightMm: "mm", radiatorMm: "mm", radiatorSizesMm: "mm",
  capacityGb: "storage", storageGb: "storage", vramGb: "GB", maxMemoryGb: "GB", ramGb: "GB", ramOptionsGb: "GB", storageOptionsGb: "storage",
  speedMtps: "MT/s", refreshHz: "Hz", sizeIn: "inch", outerSizeIn: "inch", weightG: "gram", weightKg: "kg", batteryMah: "mAh", batteryWh: "Wh", videoHours: "hours", cameraMp: "MP", opticalZoom: "x",
};

// Wide limits that catch a wrong currency, a missing digit or an accessory listed as the product.
export const PRICE_RANGE_ILS = {
  cpu: [150, 8000], gpu: [250, 25000], motherboard: [150, 7000], memory: [60, 9000], storage: [50, 9000], psu: [100, 4500], case: [80, 5000], cooler: [40, 3000],
  phone: [200, 15000], tablet: [250, 15000], laptop: [700, 40000], desktop: [700, 40000], monitor: [200, 20000], keyboards: [20, 3000], headphones: [15, 6000],
};
