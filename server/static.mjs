// Serves the public files only, with the site's security headers.
import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import { extname, join, posix, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { dataDir } from "../scripts/lib/catalog.mjs";
import { brotliCompressSync, constants } from "node:zlib";

const root = fileURLToPath(new URL("..", import.meta.url));
const TYPES = { ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8", ".json": "application/json; charset=utf-8", ".svg": "image/svg+xml", ".woff2": "font/woff2", ".glb": "model/gltf-binary", ".mp4": "video/mp4", ".webp": "image/webp", ".xml": "application/xml", ".txt": "text/plain; charset=utf-8" };
const PRIVATE = /^\/(server|scripts|tests|content|docs|node_modules|test-results|playwright-report|\.(?!well-known\/security\.txt$))|^\/(package(-lock)?\.json|playwright\.config\.mjs|Dockerfile|README\.md|SECURITY\.md|CLAUDE\.md|PROJECT\.txt|_config\.yml|railway\.json|CNAME)$/;
export const SECURITY_HEADERS = {
  "content-security-policy": "default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self'; font-src 'self'; media-src 'self'; connect-src 'self' https://script.google.com https://script.googleusercontent.com; base-uri 'none'; form-action 'self'; frame-ancestors 'none'",
  "x-content-type-options": "nosniff", "x-frame-options": "DENY", "referrer-policy": "strict-origin-when-cross-origin",
  "permissions-policy": "camera=(), microphone=(), geolocation=(), payment=(), usb=()", "cross-origin-opener-policy": "same-origin",
};
// The data files that the pages read. The others, such as scan reports, are for the owner.
const PUBLIC_DATA = /^\/data\/(?:(?:shop|catalog)\/[a-z]+|home|search-index|models-3d|shapes|retailers|cost-rules|features)\.json$/;
const cache = new Map();
export const clearCache = () => cache.clear();

async function load(path) {
  if (process.env.NODE_ENV === "production" && cache.has(path)) return cache.get(path);
  const body = await readFile(path);
  const packed = /\.(html|js|css|json|svg|xml|txt)$/.test(path) ? brotliCompressSync(body, { params: { [constants.BROTLI_PARAM_QUALITY]: 5 } }) : null;
  const entry = { body, packed, tag: `W/"${createHash("sha256").update(body).digest("base64url").slice(0, 22)}"` };
  cache.set(path, entry);
  return entry;
}

export async function serveFile(request, response, extra = {}) {
  const send = async (path, status) => {
    const { body, packed, tag } = await load(path);
    if (status === 200 && request.headers["if-none-match"] === tag) {
      response.writeHead(304, { ...SECURITY_HEADERS, ...extra, etag: tag, "cache-control": "no-cache", vary: "accept-encoding" });
      return response.end();
    }
    // Phones ask for a video in parts and do not play it when they get the whole file instead.
    const range = extname(path) === ".mp4" && status === 200 ? /^bytes=(\d+)-(\d*)$/.exec(request.headers.range ?? "") : null;
    if (range) {
      const [from, to] = [Number(range[1]), Math.min(range[2] ? Number(range[2]) : Infinity, body.length - 1)];
      const fits = from <= to;
      response.writeHead(fits ? 206 : 416, { ...SECURITY_HEADERS, ...extra, "accept-ranges": "bytes", "content-range": fits ? `bytes ${from}-${to}/${body.length}` : `bytes */${body.length}`, ...(fits ? { "content-type": TYPES[".mp4"], "content-length": to - from + 1, etag: tag, "cache-control": "no-cache" } : {}) });
      return response.end(fits && request.method !== "HEAD" ? body.subarray(from, to + 1) : undefined);
    }
    const useBrotli = packed && /\bbr\b/.test(request.headers["accept-encoding"] ?? "");
    response.writeHead(status, { ...SECURITY_HEADERS, ...extra, "content-type": TYPES[extname(path)], etag: tag, ...(extname(path) === ".mp4" ? { "accept-ranges": "bytes" } : {}), "cache-control": extname(path) === ".woff2" ? "public, max-age=31536000, immutable" : "no-cache", vary: "accept-encoding", ...(useBrotli ? { "content-encoding": "br" } : {}) });
    response.end(request.method === "HEAD" ? undefined : useBrotli ? packed : body);
  };
  try {
    if (!["GET", "HEAD"].includes(request.method)) throw new Error("method");
    // Every rule below looks at the address as the disk will see it, after "..", "//" and encoded slashes are resolved.
    let pathname = decodeURIComponent(new URL(request.url, "http://localhost").pathname);
    if (/[\\\0]/.test(pathname) || pathname !== posix.normalize(pathname)) throw new Error("not served");
    if (pathname.endsWith("/")) pathname += "index.html";
    const isData = pathname.startsWith("/data/");
    if (isData && !PUBLIC_DATA.test(pathname)) throw new Error("not served");
    const path = isData ? join(dataDir(), pathname.slice(6)) : join(root, pathname);
    if ((!isData && !path.startsWith(root)) || PRIVATE.test(pathname) || (path.includes(`${sep}.`) && pathname !== "/.well-known/security.txt")) throw new Error("not served");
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
