import test from "node:test";
import assert from "node:assert/strict";
import { pickJson } from "../src/ui/json-import.js";

test("An import cannot follow a profile change or overwrite a newer revision", async (t) => {
  const picker = { click() {} };
  globalThis.document = { createElement: () => picker };
  t.after(() => delete globalThis.document);
  const ui = { key: "guest", record: { revision: "first" } };
  const ctx = { ui, run: (task) => task() };
  const applied = [];

  pickJson(ctx, (data) => applied.push(data));
  ui.key = "demo";
  picker.files = [{ size: 2, text: async () => "{}" }];
  await assert.rejects(picker.onchange(), /Profil/);

  pickJson(ctx, (data) => applied.push(data));
  const pending = picker.onchange();
  ui.record = { revision: "second" };
  await assert.rejects(pending, /Profil/);
  assert.deepEqual(applied, []);

  pickJson(ctx, (data) => applied.push(data));
  await picker.onchange();
  assert.deepEqual(applied, [{}]);
});
