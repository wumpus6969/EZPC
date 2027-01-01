// Proves that the prototype runs the site's own code, byte for byte. Run from the repository's root.
import { createHash } from "node:crypto"; import { readdirSync, readFileSync } from "node:fs";
const hash = (f) => createHash("sha256").update(readFileSync(f)).digest("hex"), files = readdirSync("js", { recursive: true, withFileTypes: true }).filter((f) => f.isFile()).map((f) => `${f.parentPath}/${f.name}`);
const wrong = files.filter((f) => { try { return hash(f) !== hash(`design/cinema/core/${f}`); } catch { return true; } });
console.log(wrong.length ? `Different: ${wrong.join(", ")}` : `${files.length} files are identical, ${files.filter((f) => f.includes("scene")).length} of them are the 3D builder.`); process.exit(wrong.length ? 1 : 0);
