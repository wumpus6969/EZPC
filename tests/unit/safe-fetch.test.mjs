import assert from "node:assert/strict";
import { test } from "node:test";
import { guardedLookup, isPublicAddress, safeFetch } from "../../scripts/lib/safe-fetch.mjs";

const options = { allowedHosts: ["shop.example", "cdn.example"], contentTypes: ["application/json"] };
const ok = (body = "{}", type = "application/json; charset=utf-8") => ({ status: 200, headers: { "content-type": type }, body: Buffer.from(body) });
const redirect = (location) => ({ status: 302, headers: { location }, body: Buffer.alloc(0) });

test("returns an allowed response and follows an allowed redirect without credentials", async () => {
  assert.equal(String(await safeFetch("https://shop.example/a", { ...options, transport: async () => ok('{"a":1}') })), '{"a":1}');
  const seen = [];
  await safeFetch("https://shop.example/a", { ...options, headers: { authorization: "secret" }, transport: async (url, { headers }) => (seen.push([url, headers.authorization]), seen.length === 1 ? redirect("https://cdn.example/b") : ok()) });
  assert.deepEqual(seen, [["https://shop.example/a", "secret"], ["https://cdn.example/b", undefined]]);
});

for (const [name, url, transport] of [
  ["http", "http://shop.example/a", async () => ok()],
  ["unknown host", "https://other.example/a", async () => ok()],
  ["redirect to another host", "https://shop.example/a", async () => redirect("https://other.example/")],
  ["redirect to http", "https://shop.example/a", async () => redirect("http://shop.example/")],
  ["redirect to an internal address", "https://shop.example/a", async () => redirect("https://169.254.169.254/latest")],
  ["redirect loop", "https://shop.example/a", async () => redirect("/a")],
  ["wrong type", "https://shop.example/a", async () => ok("<html>", "text/html")],
  ["missing type", "https://shop.example/a", async () => ({ ...ok(), headers: {} })],
  ["error status", "https://shop.example/a", async () => ({ ...ok(), status: 500 })],
  ["large body", "https://shop.example/a", async () => ok("x".repeat(2_000_001))],
]) test(`refuses: ${name}`, () => assert.rejects(safeFetch(url, { ...options, transport })));

test("private and special addresses are not public", () => {
  for (const address of ["127.0.0.1", "10.1.2.3", "172.16.0.1", "192.168.1.1", "169.254.169.254", "100.64.0.1", "0.0.0.0", "224.0.0.1", "::1", "::", "fc00::1", "fe80::1", "::ffff:127.0.0.1", "::ffff:10.0.0.1", "64:ff9b::a00:1", "2002:7f00:1::", "2001:0:1::", "nonsense"]) assert.equal(isPublicAddress(address), false, address);
  for (const address of ["8.8.8.8", "2606:4700:4700::1111"]) assert.equal(isPublicAddress(address), true, address);
});

test("a host that resolves to any private address is blocked", async () => {
  const lookup = (addresses) => new Promise((resolve) => guardedLookup("shop.example", { all: true }, (error, result) => resolve(error?.message ?? result.length), (host, opts, done) => done(null, addresses)));
  assert.equal(await lookup([{ address: "8.8.8.8", family: 4 }]), 1);
  assert.equal(await lookup([{ address: "8.8.8.8", family: 4 }, { address: "127.0.0.1", family: 4 }]), "Blocked address");
});
