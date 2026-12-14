import test from "node:test";
import assert from "node:assert/strict";
import { initial } from "../src/core/seed.js";
import { dateKey, newBatch, plan } from "../src/core/model.js";
import { ingredientThumbnail, recipeThumbnail } from "../src/ui/catalog-images.js";
import { today, week } from "../src/ui/planner.js";

test("Every preloaded item resolves to a distinct tile across local profiles", () => {
  const first = initial();
  const second = initial();
  for (const [key, thumbnail] of [
    ["foods", ingredientThumbnail],
    ["recipes", recipeThumbnail],
  ]) {
    const tiles = first[key].map((item) => thumbnail(item));
    assert.ok(tiles.every(Boolean));
    assert.equal(new Set(tiles).size, tiles.length);
    assert.deepEqual(second[key].map((item) => thumbnail(item)), tiles);
  }
});

test("Custom entries keep their fallback and cannot supply an image URL", () => {
  const custom = { name: "https://example.org/custom.webp" };
  assert.equal(ingredientThumbnail(custom), "");
  assert.equal(recipeThumbnail(custom, "default icon"), "default icon");
});

test("Daily and weekly meals use recipe covers while free meals keep their icon", (t) => {
  const originalDocument = globalThis.document;
  globalThis.document = {
    createElementNS: () => ({
      setAttribute() {},
      appendChild() {},
      outerHTML: "<svg></svg>",
    }),
  };
  t.after(() => {
    if (originalDocument === undefined) delete globalThis.document;
    else globalThis.document = originalDocument;
  });

  const s = initial();
  const date = dateKey();
  const recipe = s.recipes[0];
  const batch = newBatch(s, recipe, date, 2);
  const meal = plan(s, date, "Midi", batch, 1, 1);
  const free = plan(s, date, "Soir", null, 1, 1, recipe.name);
  const ui = { date };
  const mealButton = (html, id) =>
    html.match(new RegExp(`<button[^>]*data-key="${id}"[^>]*>.*?</button>`))[0];

  for (const render of [today, week]) {
    const html = render(s, ui);
    const planned = mealButton(html, meal.id);
    assert.match(planned, new RegExp(`data-cover="${recipe.id}"`));
    assert.match(planned, /catalog-thumbnail/);
    assert.doesNotMatch(mealButton(html, free.id), /data-cover|catalog-thumbnail/);
  }

  s.recipes = s.recipes.filter((item) => item.id !== recipe.id);
  assert.match(mealButton(today(s, ui), meal.id), /catalog-thumbnail/);
});
