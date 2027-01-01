import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import test from "node:test";

const root = new URL("../../js/", import.meta.url);
test("no script drops history.state: it holds the mark that stops a broken page from loading again without end", () => {
  const files = readdirSync(root, { recursive: true }).filter((name) => name.endsWith(".js") && !name.startsWith("vendor"));
  assert.ok(files.length > 30);
  assert.deepEqual(files.filter((name) => /(?:replace|push)State\((?!history\.state,|\{ \.\.\.history\.state)/.test(readFileSync(new URL(name, root), "utf8"))), []);
});
