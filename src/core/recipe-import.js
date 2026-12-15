import { nutrientSchema } from "./nutrition.js";
import { z } from "zod";
import { id, requireThat } from "./model.js";

const text = z.string().trim().min(1).max(160),
  amount = z.number().min(0).max(1e8);
const catalogSchema = z.object({
  ingredients: z
    .array(
      z.object({
        id: text,
        nom: text,
        unite: z.enum(["g", "ml", "unité", "boîte"]),
        rayon: text,
        kcal: amount.nullish(),
        nutrients: nutrientSchema.optional(),
      }),
    )
    .max(50000),
  recettes: z
    .array(
      z.object({
        nom: text,
        portions: amount.min(0.000001),
        preparation_min: amount,
        cuisson_min: amount,
        ingredients: z
          .array(z.object({ id: text, quantite: amount.min(0.000001) }))
          .min(1),
        etapes: z.array(z.string().max(2000)).max(100),
      }),
    )
    .max(50000),
});

const sameName = (a, b) => a.trim().toLowerCase() === b.trim().toLowerCase();
const foodKey = (f) => f.unit + ":" + f.name.trim().toLowerCase();

function parseCatalog(input) {
  const result = catalogSchema.safeParse(input);
  if (!result.success) {
    const issue = result.error.issues[0];
    throw Error(
      "Fichier de recettes invalide · " + (issue.path.join(".") || "racine"),
    );
  }
  return result.data;
}

function importFoods(s, ingredients) {
  const byKey = new Map(s.foods.map((f) => [foodKey(f), f])),
    foodIds = new Map();
  let added = 0;
  for (const i of ingredients) {
    requireThat(!foodIds.has(i.id), "Ingrédient en double · " + i.id);
    const candidate = { name: i.nom, unit: i.unite };
    let food = byKey.get(foodKey(candidate));
    if (!food) {
      food = {
        id: id(),
        name: i.nom.trim(),
        unit: i.unite,
        kcal: i.kcal ?? null,
        ...(i.nutrients && { nutrients: i.nutrients }),
        aisle: i.rayon,
      };
      if (!s.settings.aisles.includes(food.aisle))
        s.settings.aisles.push(food.aisle);
      s.foods.push(food);
      byKey.set(foodKey(food), food);
      added++;
    }
    foodIds.set(i.id, food.id);
  }
  return { foodIds, added };
}

function mergedLines(recipe, foodIds) {
  const quantities = new Map();
  for (const line of recipe.ingredients) {
    const food = foodIds.get(line.id);
    requireThat(
      food,
      "Ingrédient inconnu · " + line.id + " (" + recipe.nom + ")",
    );
    quantities.set(food, (quantities.get(food) ?? 0) + line.quantite);
  }
  return [...quantities].map(([food, qty]) => ({ food, qty }));
}

/**
 * Merges a French recipe catalogue into the state. Foods that already exist
 * (same name and unit) are reused; recipes whose name already exists are
 * skipped. It mutates `s` and may throw midway: call it on a cloned state, as
 * `commit` does.
 */
export function importCatalog(s, input) {
  const catalog = parseCatalog(input);
  const { foodIds, added } = importFoods(s, catalog.ingredients);
  let skipped = 0,
    addedRecipes = 0;
  for (const r of catalog.recettes) {
    if (s.recipes.some((existing) => sameName(existing.name, r.nom))) {
      skipped++;
      continue;
    }
    s.recipes.push({
      id: id(),
      name: r.nom.trim(),
      prep: r.preparation_min,
      time: r.cuisson_min,
      steps: r.etapes.join("\n"),
      count: r.portions,
      fav: false,
      lines: mergedLines(r, foodIds),
    });
    addedRecipes++;
  }
  return { foodIds, addedFoods: added, addedRecipes, skippedRecipes: skipped };
}
