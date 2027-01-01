// Which drawing stands for a product. The drawings are EZPC's own renders (assets/products), not photos of the product:
// products that look alike share one. content/pictures.json holds the number of each look.
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { layout } from "../../js/scene/layout.js";
import { look } from "../../js/scene/looks.js";

const BODY = ["black", "gray", "silver", "white", "blue", "pink", "green", "gold", "red", "purple"];
const among = (color, allowed, otherwise) => (allowed.includes(color) ? color : otherwise);
const nearest = (number, list) => list.reduce((a, b) => (Math.abs(b - number) < Math.abs(a - number) ? b : a));
const DEVICES = {
  laptop: (v, p) => ["laptop", { inch: nearest(v("sizeIn") ?? 15.6, [13.6, 15.6, 17]), hue: v("gpuOptions") ? 3 : /Apple/.test(p.manufacturer) ? 2 : 0, color: among(v("color"), BODY, "graphite") }],
  monitor: (v) => {
    const [width, height] = (v("resolution") ?? "16x9").split("x").map(Number);
    const wide = nearest(width / height, [16 / 9, 21 / 9, 32 / 9, 1.6]);
    return ["monitor", { wide, inch: nearest(v("sizeIn") ?? 27, [24, 27, 32, 34, 49]), curved: Boolean(v("curved")) || wide > 2, hue: v("panel") === "OLED" ? 2 : v("refreshHz") >= 144 ? 3 : 1, color: among(v("color"), ["white", "silver"], "black") }];
  },
  keyboards: (v) => {
    const color = among(v("color"), BODY, "black");
    return v("kind") === "mouse" ? ["mouse", { color }] : [v("kind") === "set" ? "set" : "keyboard", { color: among(color, ["white"], "black") }];
  },
  headphones: (v, p) => [v("kind") === "in-ear" ? "buds" : v("kind") === "headset" || /mic|headset|גיימינג/i.test(p.name) ? "headset" : "headphones", { color: among(v("color"), BODY, "black") }],
  networking: (v) => [{ router: "router", mesh: "mesh", switch: "netswitch" }[v("kind")] ?? "point", { color: among(v("color"), ["white"], "black") }],
  phone: (v) => ["phones", { color: among(v("color"), BODY, "graphite"), hue: v("os") === "iOS" ? 0 : 1 }],
  tablet: (v) => ["tablet", { color: among(v("color"), BODY, "gray"), hue: v("os") === "iPadOS" ? 2 : 1 }],
  desktop: (v) => [v("kind") === "mini" ? "mini" : v("kind") === "all-in-one" ? "aio" : v("gpuOptions") ? "tower" : "office", { color: among(v("color"), ["white", "silver", "gray"], "black") }],
  accessories: (v) => ["fan", { color: among(v("color"), ["white"], "black") }],
};

// Everything that changes the picture of a product: for a device its model and options, for a computer part its look and size.
export function appearance(product) {
  const { category } = product;
  const v = (key) => product.specs[key]?.value;
  return DEVICES[category]?.(v, product) ?? [look(category, product), category === "case" ? v("color") : layout({ [category]: product }).at[category]?.size?.map((side) => Math.round(side / 25)), v("modules"), v("color"), v("type"), v("radiatorMm"), category === "cpu" ? product.manufacturer : 0];
}
// The same as one short code.
export const pictureKey = (product) => createHash("sha256").update(JSON.stringify(appearance(product))).digest("hex").slice(0, 10);

let known;
// The number of the picture, or null when nobody has rendered this look yet. The page then shows the plain drawing of js/art.js.
export function pictureOf(product) {
  known ??= JSON.parse(readFileSync(new URL("../../content/pictures.json", import.meta.url), "utf8"));
  return known[product.category]?.[pictureKey(product)] ?? null;
}
