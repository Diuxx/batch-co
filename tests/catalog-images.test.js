import test from "node:test";
import assert from "node:assert/strict";
import { initial } from "../src/core/seed.js";
import { ingredientThumbnail, recipeThumbnail } from "../src/ui/catalog-images.js";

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
