import assert from "node:assert/strict";
import { test } from "node:test";
import { FORMS, loadCatalogue, MAX_USD, questions, report, trial } from "../../scripts/assistant-trial.mjs";

test("the assistant trial: about 60 questions, real products only, stops at its budget", async () => {
  const catalogue = await loadCatalogue();
  const list = questions(catalogue.store, catalogue.priceOf);
  assert.equal(FORMS.length, 30);
  assert.ok(list.length > 25 && list.length <= 30, "the questions found their products in the catalogue");
  let calls = 0;
  const usage = { input_tokens: 1000, output_tokens: 100 };
  const client = { beta: { messages: { create: async (request) => {
    calls += 1;
    assert.equal(request.fallbacks, undefined);
    const text = request.tools ? "RTX 6095 Ti | <b>" : JSON.stringify({ type: "pc", budget: 8000, use: "gaming", resolution: "1440p", os: null, priority: null, current: { cpu: null, gpu: null }, upgrade: null });
    return { stop_reason: "end_turn", usage, content: [{ type: "text", text }] };
  } } } };
  const result = await trial({ client, ...catalogue });
  assert.equal(calls, 30 + list.length);
  assert.ok(result.usage.month.usd < MAX_USD);
  assert.deepEqual(result.forms[0].wrong, []);
  assert.match(result.forms[0].build, /8 parts|7 parts/);
  assert.ok(result.answers.filter(({ code }) => code === "unverified").length > 25, "an invented card is stopped");
  const text = report(result);
  assert.match(text, /Cost of 1,000 questions like these \| \$0\.15 /);
  assert.ok(!text.includes("<b>"));
  // A provider that refuses is an error in the report and never a right answer.
  const down = await trial({ limit: 2, client: { beta: { messages: { create: async () => { throw Object.assign(new Error("x"), { status: 401 }); } } } }, ...catalogue });
  assert.ok(down.answers.every(({ good, code }) => !good && code === "provider"));
  assert.equal(down.usage.month.usd, 0);
});
