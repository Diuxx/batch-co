import test from "node:test";
import assert from "node:assert/strict";
import { initial, addMissingFoods, missingFoods } from "../src/core/seed.js";
import { validate } from "../src/core/schema.js";
import { calories, nutrientTotal, scaled } from "../src/core/model.js";
import {
  canComplete,
  completeNutrition,
  reference,
} from "../src/core/nutrition.js";
import { importCatalog } from "../src/core/recipe-import.js";
import { readNutrition, recipeNutrition } from "../src/ui/nutrition.js";

test("Nutrition references match the starter catalog and distinguish cooked rice", () => {
  const { foods } = validate(initial());
  assert.equal(foods.length, 400);
  assert.ok(foods.every(reference));
  assert.equal(foods.filter((f) => f.kcal != null).length, 398);
  assert.equal(foods.filter((f) => f.nutrients.magnesium != null).length, 374);
  const egg = foods.find((f) => f.name === "Œuf");
  assert.equal(egg.kcal, 70);
  assert.equal(egg.nutrients.magnesium, 5.5);
  assert.match(
    reference(foods.find((f) => f.name === "Riz long blanc")).label,
    /cru/,
  );
  assert.match(
    reference(foods.find((f) => f.name.startsWith("Riz long déjà"))).label,
    /cuit/,
  );
});

test("Existing values including zero survive repeated completion and backup validation", () => {
  const s = initial();
  const egg = s.foods.find((f) => f.name === "Œuf");
  egg.kcal = 0;
  delete egg.nutrients;
  validate(s);
  egg.nutrients = { magnesium: 35, iron: null };
  assert.ok(canComplete(egg));
  completeNutrition(s.foods);
  assert.equal(egg.kcal, 0);
  assert.equal(egg.nutrients.magnesium, 35);
  assert.ok(egg.nutrients.iron > 0);
  assert.ok(!s.foods.some(canComplete));
  const saved = validate(s);
  completeNutrition(s.foods);
  assert.deepEqual(s, saved);
  egg.nutrients.iron = -1;
  assert.throws(() => validate(s), /iron/);
});

test("Nutrition scales by mass, volume, units and cans independently of missing values", () => {
  const foods = ["g", "ml", "unité", "boîte"].map((unit) => ({
    id: unit,
    unit,
    kcal: 100,
    nutrients: { magnesium: 10 },
  }));
  const s = { foods };
  const recipe = {
    count: 2,
    lines: foods.map(({ unit }, i) => ({
      food: unit,
      qty: [150, 50, 2, 0.5][i],
    })),
  };
  const lines = scaled(recipe, 4);
  assert.equal(calories(s, lines), 900);
  assert.deepEqual(nutrientTotal(s, lines, "magnesium"), {
    total: 90,
    missing: 0,
  });
  assert.match(recipeNutrition(s, lines, 4), /Magnésium .*?>90<.*?>22,5</);
  delete foods[0].nutrients;
  assert.deepEqual(nutrientTotal(s, lines, "magnesium"), {
    total: 60,
    missing: 1,
  });
  assert.match(recipeNutrition(s, lines, 4), /60\*/);
  assert.equal(calories(s, lines), 900);
  foods[0].kcal = null;
  assert.equal(calories(s, lines), null);
  assert.deepEqual(nutrientTotal(s, lines, "iron"), {
    total: null,
    missing: 4,
  });
});

test("New ingredient fields and catalog imports distinguish unknown values from zero", () => {
  const values = readNutrition(
    { newprotein: "", newmagnesium: "0", newkcal: "30" },
    "new",
  );
  assert.deepEqual(values, { kcal: 30, nutrients: { magnesium: 0 } });
  const s = initial();
  const item = {
    id: "test",
    nom: "Test",
    unite: "boîte",
    rayon: "Autre",
    ...values,
  };
  importCatalog(s, { ingredients: [item], recettes: [] });
  assert.equal(validate(s).foods.at(-1).nutrients.magnesium, 0);
  assert.equal(canComplete(s.foods.at(-1)), false);
  item.nutrients.magnesium = -1;
  assert.throws(
    () => importCatalog(s, { ingredients: [item], recettes: [] }),
    /magnesium/,
  );
});

test("Catalog update preserves personal entries, stock and recipes on legacy profiles", () => {
  const s = initial(true);
  s.foods = s.foods.slice(0, 199);
  // Legacy profiles predate the express recipes that use the newer foods.
  const legacyFoods = new Set(s.foods.map((food) => food.id));
  s.recipes = s.recipes.filter((recipe) =>
    recipe.lines.every((line) => legacyFoods.has(line.food)),
  );
  assert.equal(missingFoods(s.foods).length, 201);
  const personal = {
    id: crypto.randomUUID(),
    name: "PECHE",
    unit: "unité",
    aisle: "Autre",
    kcal: 50,
  };
  s.foods.push(personal);
  delete s.foods[0].nutrients;
  s.foods[0].kcal = null;
  const before = structuredClone(s);
  assert.equal(addMissingFoods(s), 200);
  assert.deepEqual({ ...s, foods: s.foods.slice(0, 200) }, before);
  assert.ok(!s.foods.some((f) => f.name === "Pêche"));
  assert.equal(missingFoods(s.foods).length, 0);
  const updated = validate(s);
  assert.equal(addMissingFoods(s), 0);
  assert.deepEqual(s, updated);
});

test("The new foods have energy per 100 g and traceable sources", () => {
  const s = initial();
  const added = s.foods.slice(199);
  assert.equal(
    added.filter((f) => f.aisle === "Fruits et légumes").length,
    115,
  );
  assert.ok(
    added.every(
      (f) => f.unit === "g" && f.kcal != null && reference(f).grams === 100,
    ),
  );
  const get = (name) => added.find((f) => f.name === name);
  assert.ok(get("Kiwi").nutrients.vitaminC > 0);
  assert.ok(get("Pois cassés secs").kcal > get("Pois cassés cuits").kcal);
  assert.equal(reference(get("Haricots noirs cuits")).code, "173735");
  assert.equal(get("Edamame surgelé préparé").nutrients.magnesium, 64);
});
