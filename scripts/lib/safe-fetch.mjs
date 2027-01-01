// The only network entry point for retailer adapters.
// https only, exact host allowlist, checked redirects, no private addresses,
// a time limit, a size limit and a content-type check.
import { lookup as dnsLookup } from "node:dns";
import { request as httpsRequest } from "node:https";
import { BlockList, isIP } from "node:net";
import { safeHttpsUrl } from "../../js/urls.js";

const blocked = new BlockList();
for (const [net, bits] of [
  ["0.0.0.0", 8], ["10.0.0.0", 8], ["100.64.0.0", 10], ["127.0.0.0", 8], ["169.254.0.0", 16], ["172.16.0.0", 12], ["192.0.0.0", 24],
  ["192.0.2.0", 24], ["192.168.0.0", 16], ["198.18.0.0", 15], ["198.51.100.0", 24], ["203.0.113.0", 24], ["224.0.0.0", 3],
]) blocked.addSubnet(net, bits, "ipv4");
const publicV6 = new BlockList();
publicV6.addSubnet("2000::", 3, "ipv6");
const embeddedV4 = new BlockList(); // 6to4 and Teredo can carry a private IPv4 address.
embeddedV4.addSubnet("2002::", 16, "ipv6");
embeddedV4.addSubnet("2001::", 32, "ipv6");

export function isPublicAddress(address) {
  const family = isIP(address);
  if (family === 4) return !blocked.check(address, "ipv4");
  return family === 6 && publicV6.check(address, "ipv6") && !embeddedV4.check(address, "ipv6");
}

// Checked at connection time, so a changed DNS answer cannot slip past an earlier check.
export function guardedLookup(hostname, options, callback, resolve = dnsLookup) {
  resolve(hostname, { ...options, all: true }, (error, addresses) => {
    if (error) return callback(error);
    if (!addresses.length || !addresses.every(({ address }) => isPublicAddress(address))) return callback(new Error("Blocked address"));
    return options.all ? callback(null, addresses) : callback(null, addresses[0].address, addresses[0].family);
  });
}

function send(url, { method, body, headers, timeoutMs, maxBytes }) {
  return new Promise((resolve, reject) => {
    const request = httpsRequest(url, { method, headers: body ? { ...headers, "content-length": Buffer.byteLength(body) } : headers, lookup: guardedLookup, signal: AbortSignal.timeout(timeoutMs) }, (response) => {
      const chunks = [];
      let size = 0;
      response.on("data", (chunk) => {
        size += chunk.length;
        if (size > maxBytes) request.destroy(new Error("Response too large"));
        else chunks.push(chunk);
      });
      response.on("end", () => resolve({ status: response.statusCode, headers: response.headers, body: Buffer.concat(chunks) }));
      response.on("error", reject);
    });
    request.on("error", reject);
    request.end(body);
  });
}

export async function safeFetch(input, { allowedHosts, contentTypes, method = "GET", body, headers = {}, timeoutMs = 15_000, maxBytes = 2_000_000, maxRedirects = 3, transport = send }) {
  if (!allowedHosts?.length || !contentTypes?.length) throw new Error("allowedHosts and contentTypes are required");
  let url = safeHttpsUrl(input, allowedHosts);
  const origin = url && new URL(url).origin;
  for (let hop = 0; hop <= maxRedirects; hop += 1) {
    if (!url) throw new Error("Blocked URL");
    // Credentials in headers must not follow a redirect to another host.
    const response = await transport(url, { method, body, headers: new URL(url).origin === origin ? headers : {}, timeoutMs, maxBytes });
    if ([301, 302, 303, 307, 308].includes(response.status)) {
      if (method !== "GET") throw new Error("Unexpected redirect"); // A posted key is never sent on.
      const target = response.headers.location;
      url = target ? safeHttpsUrl(new URL(target, url).href, allowedHosts) : null;
      continue;
    }
    // The type tells the shop's own short refusal (text/plain) from the page of a service that guards the site (text/html).
    if (response.status !== 200) throw new Error(`HTTP ${response.status}${/^[\w./+-]+/.test(response.headers["content-type"] ?? "") ? ` (${response.headers["content-type"].match(/^[\w./+-]+/)[0]})` : ""}`);
    if (response.body.length > maxBytes) throw new Error("Response too large");
    const type = String(response.headers["content-type"] ?? "").split(";")[0].trim().toLowerCase();
    if (!contentTypes.includes(type)) throw new Error(`Unexpected content type ${type || "(none)"}`);
    return response.body;
  }
  throw new Error("Too many redirects");
}
