import test from "node:test";
import assert from "node:assert/strict";
import { initial } from "../src/core/seed.js";
import { validate } from "../src/core/schema.js";
import { calories } from "../src/core/model.js";
import baseCatalog from "../src/core/catalogue-recettes.json" with { type: "json" };
import dailyCatalog from "../src/core/catalogue-repas-quotidiens.json" with { type: "json" };
import expressCatalog from "../src/core/catalogue-repas-express.json" with { type: "json" };
import { recipeThumbnail } from "../src/ui/catalog-images.js";

const normalizedName = (name) =>
  name.trim().toLowerCase().normalize("NFD").replace(/\p{Diacritic}/gu, "");

test("The starter catalogs contain unique recipe names and all are imported", () => {
  const names = [...baseCatalog.recettes, ...dailyCatalog.recettes, ...expressCatalog.recettes].map(
    (recipe) => normalizedName(recipe.nom),
  );
  assert.equal(new Set(names).size, names.length);
  const state = validate(initial());
  assert.deepEqual(
    state.recipes.map((recipe) => normalizedName(recipe.name)).sort(),
    names.sort(),
  );
});

test("Everyday recipes reuse ingredients with known calories and quantities", () => {
  const state = validate(initial());
  const recipes = new Map(state.recipes.map((recipe) => [recipe.name, recipe]));
  for (const { nom } of expressCatalog.recettes) {
    const recipe = recipes.get(nom);
    assert.ok(recipe, nom);
    assert.ok(recipe.lines.every((line) => line.qty > 0), nom);
    assert.ok(calories(state, recipe.lines) > 0, nom);
    assert.ok(recipeThumbnail(recipe), nom);
  }

  for (const name of ["Riz poulet", "Riz thon nature", "Pâtes au beurre"]) {
    assert.equal(recipes.get(name).count, 1, name);
  }
});
