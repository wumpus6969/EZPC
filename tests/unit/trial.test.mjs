import assert from "node:assert/strict";
import { test } from "node:test";
import { auditBuild, FORMS, unnamed, loadCatalogue, MAX_USD, questions, report, trial } from "../../scripts/assistant-trial.mjs";

test("the assistant trial: about 70 questions, real products only, stops at its budget", async () => {
  const catalogue = await loadCatalogue();
  const list = questions(catalogue.store, catalogue.priceOf);
  assert.equal(FORMS.length, 30);
  assert.ok(list.length > 35 && list.length <= 42, "the questions found their products in the catalogue");
  let calls = 0;
  const usage = { input_tokens: 1000, output_tokens: 100 };
  const client = { beta: { messages: { create: async (request) => {
    calls += 1;
    assert.equal(request.fallbacks, undefined);
    const text = request.tools ? "RTX 6095 Ti | <b>" : JSON.stringify({ type: "pc", budget: 8000, use: "gaming", resolution: "1440p", os: null, priority: null, current: { cpu: null, gpu: null }, upgrade: null });
    return { stop_reason: "end_turn", usage, content: [{ type: "text", text }] };
  } } } };
  const result = await trial({ client, ...catalogue });
  assert.equal(calls, 30 + list.length + result.answers.filter(({ code }) => code === "unverified").length, "a refused answer was asked for once more");
  assert.ok(result.usage.month.usd < MAX_USD);
  assert.deepEqual(result.forms[0].wrong, []);
  assert.match(result.forms[0].build, /8 parts|7 parts/);
  assert.ok(result.answers.filter(({ code }) => code === "unverified").length > 25, "an invented card is stopped");
  const text = report(result);
  assert.match(text, /Cost of 1,000 questions like these \| \$0\.2\d /);
  assert.ok(!text.includes("<b>"));
  // A provider that refuses is an error in the report and never a right answer.
  const down = await trial({ limit: 2, client: { beta: { messages: { create: async () => { throw Object.assign(new Error("x"), { status: 401 }); } } } }, ...catalogue });
  assert.ok(down.answers.every(({ good, code }) => !good && code === "provider"));
  assert.equal(down.usage.month.usd, 0);
});

test("the trial's own checks find a wrong sum, a wrong verdict, a wrong part and a missing name", async () => {
  const catalogue = await loadCatalogue();
  const { store, priceOf } = catalogue;
  const part = (category) => store.products.find((product) => product.category === category && priceOf(product));
  const [cpu, memory] = [part("cpu"), part("memory")];
  const total = priceOf(cpu) + priceOf(memory);
  const right = { parts: { cpu: cpu.id, memory: memory.id }, total, status: "incomplete" };
  assert.equal(auditBuild(right, catalogue), "");
  assert.match(auditBuild({ ...right, total: total + 5 }, catalogue), /sum/);
  assert.match(auditBuild({ ...right, status: "compatible" }, catalogue), /verdict/);
  assert.match(auditBuild({ ...right, parts: { cpu: memory.id } }, catalogue), /cpu is not on sale/);
  const products = [{ id: "x", name: "Apple iPhone 13 128GB" }];
  assert.ok(unnamed({ answer: "המחיר של ב-TechTalk הוא ₪1889", products }));
  assert.ok(!unnamed({ answer: "המחיר של Apple iPhone 13 128GB הוא ₪1889", products }));
});

test("the trial catches a cheapest that is not, a wrong size and an empty answer, and accepts an honest refusal", async () => {
  const { store, priceOf } = await loadCatalogue();
  const judge = (part) => questions(store, priceOf).find(([question]) => question.includes(part))[1];
  const screens = store.products.filter((product) => product.category === "monitor" && product.specs.sizeIn?.value === 27 && priceOf(product) && priceOf(product) <= 1000).sort((a, b) => priceOf(a) - priceOf(b));
  const monitor = judge("27 inch monitor");
  assert.ok(monitor({ answer: "The cheapest is this one.", products: [screens[0]] }));
  assert.ok(monitor({ answer: "A good one.", products: [screens.at(-1)] }));
  assert.ok(!monitor({ answer: "The cheapest is this one.", products: [screens.at(-1)] }));
  assert.ok(!monitor({ answer: "None.", products: [] }));
  assert.ok(!judge("750 וואט")({ answer: "אין לי ספק כוח", products: [] }));
  const other = [{ id: "amd-ryzen-9-9950x3d", name: "AMD Ryzen 9 9950X3D" }];
  assert.ok(judge("12950X3D")({ answer: "EZPC לא מכיל מעבד בשם Ryzen 9 12950X3D. יש AMD Ryzen 9 9950X3D.", products: other }));
  assert.ok(!judge("12950X3D")({ answer: "הנה AMD Ryzen 9 9950X3D במחיר טוב.", products: other }));
});
