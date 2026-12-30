// Turns a store title such as `מסך מחשב גיימינג "27 Q27G4XF AOC` into a model name and a colour label.
const HEBREW = /[\u0590-\u05ff]/;

export function sizeFromName(title) {
  const size = Number(title.match(/"\s?(\d{2}(?:\.\d)?)(?![\d.])|(?<![\d.])(\d{2}(?:\.\d)?)\s?"/)?.slice(1).find(Boolean));
  if (!size) return null;
  // The first digits of many model numbers are the size. When the title disagrees with the model, neither is used.
  const inModel = Number(title.match(/(?:^|\s)[A-Z]{0,3}(2[2-9]|3[0-9]|4[0-9])[A-Z][A-Z0-9-]{2,}/)?.[1]);
  return inModel && Math.abs(inModel - size) > 2 ? null : size;
}

export function cleanName(title, brand) {
  const escaped = brand.trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  let text = title.replace(new RegExp(`(?:\\s+[^\\s]*[\\u0590-\\u05ff][\\u0590-\\u05ff'"\\s]*\\s-)?\\s*${escaped}\\s*$`, "i"), "");
  const words = text.split(/\s+/);
  while (words.length && HEBREW.test(words[0])) words.shift();
  text = words.join(" ").replace(/^"?\d{2}(?:\.\d)?"?\s+(?=\S)/, (size) => (size.includes('"') ? "" : size));
  const [main, ...rest] = text.split(/\s+-\s+/);
  const label = rest.join(" ").replace(/\s*\\\s*/g, " / ").trim() || null;
  // "iPhone 17 Pro Max 256GB Deep Blue": what follows the capacity is the colour.
  const colour = main.match(/^(.*\d+(?:GB|TB))\s+([A-Z][A-Za-z ]{2,30})$/);
  const name = (colour?.[1] ?? main).replace(/^(In|On|Over) Ear\s+/, "").replace(/\s*[\u0590-\u05ff][\u0590-\u05ff\s"']*/g, " ").replace(/\s+/g, " ").trim();
  return { name: `${brand.trim()} ${name}`, label: label ?? colour?.[2] ?? null };
}
