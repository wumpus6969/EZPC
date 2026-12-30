// Serves the public files only, with the site's security headers.
import { readFile } from "node:fs/promises";
import { extname, join, normalize, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { brotliCompressSync, constants } from "node:zlib";

const root = fileURLToPath(new URL("..", import.meta.url));
const TYPES = { ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8", ".json": "application/json; charset=utf-8", ".svg": "image/svg+xml", ".woff2": "font/woff2", ".xml": "application/xml", ".txt": "text/plain; charset=utf-8" };
const PRIVATE = /^\/(server|scripts|tests|content|docs|node_modules|test-results|playwright-report|\.)|^\/(package(-lock)?\.json|playwright\.config\.mjs|Dockerfile|README\.md|SECURITY\.md|_config\.yml|CNAME)$/;
export const SECURITY_HEADERS = {
  "content-security-policy": "default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self'; font-src 'self'; connect-src 'self'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'",
  "x-content-type-options": "nosniff", "x-frame-options": "DENY", "referrer-policy": "strict-origin-when-cross-origin",
  "permissions-policy": "camera=(), microphone=(), geolocation=(), payment=(), usb=()", "cross-origin-opener-policy": "same-origin",
};
const cache = new Map();

async function load(path) {
  if (process.env.NODE_ENV === "production" && cache.has(path)) return cache.get(path);
  const body = await readFile(path);
  const packed = /\.(html|js|css|json|svg|xml|txt)$/.test(path) ? brotliCompressSync(body, { params: { [constants.BROTLI_PARAM_QUALITY]: 5 } }) : null;
  const entry = { body, packed };
  cache.set(path, entry);
  return entry;
}

export async function serveFile(request, response, extra = {}) {
  const send = async (path, status) => {
    const { body, packed } = await load(path);
    const useBrotli = packed && /\bbr\b/.test(request.headers["accept-encoding"] ?? "");
    response.writeHead(status, { ...SECURITY_HEADERS, ...extra, "content-type": TYPES[extname(path)], "cache-control": extname(path) === ".woff2" ? "public, max-age=31536000, immutable" : "no-cache", vary: "accept-encoding", ...(useBrotli ? { "content-encoding": "br" } : {}) });
    response.end(request.method === "HEAD" ? undefined : useBrotli ? packed : body);
  };
  try {
    if (!["GET", "HEAD"].includes(request.method)) throw new Error("method");
    let pathname = decodeURIComponent(new URL(request.url, "http://localhost").pathname);
    if (pathname.endsWith("/")) pathname += "index.html";
    const path = normalize(join(root, pathname));
    if (!path.startsWith(root) || PRIVATE.test(pathname) || path.includes(`${sep}.`)) throw new Error("not served");
    if (!extname(path)) {
      await readFile(join(path, "index.html"));
      response.writeHead(301, { ...SECURITY_HEADERS, location: `${pathname}/` });
      return response.end();
    }
    if (!TYPES[extname(path)]) throw new Error("not served");
    await send(path, 200);
  } catch {
    await send(join(root, "404.html"), 404);
  }
}
