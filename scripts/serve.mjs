// Local preview: npm start
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { extname, join, normalize, sep } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("..", import.meta.url));
const TYPES = { ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".svg": "image/svg+xml", ".png": "image/png" };
const port = Number(process.env.PORT ?? 4173);

createServer(async (request, response) => {
  const send = async (path, status) => {
    const body = await readFile(path);
    response.writeHead(status, { "content-type": TYPES[extname(path)] ?? "application/octet-stream", "x-content-type-options": "nosniff" });
    response.end(body);
  };
  try {
    const { pathname } = new URL(request.url, "http://localhost");
    const path = normalize(join(root, decodeURIComponent(pathname === "/" ? "/index.html" : pathname)));
    if (!path.startsWith(root) || path.includes(`${sep}.`) || !TYPES[extname(path)]) throw new Error("not served");
    await send(path, 200);
  } catch {
    await send(join(root, "404.html"), 404);
  }
}).listen(port, "127.0.0.1", () => console.log(`http://127.0.0.1:${port}`));
