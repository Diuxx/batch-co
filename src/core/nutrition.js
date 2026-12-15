import { z } from "zod";
import ciqual from "./ciqual.json" with { type: "json" };

export const nutrients = [
  ["protein", "Protéines", "g"],
  ["carbs", "Glucides", "g"],
  ["sugars", "Dont sucres", "g"],
  ["fat", "Lipides", "g"],
  ["saturated", "Dont saturés", "g"],
  ["fibre", "Fibres", "g"],
  ["salt", "Sel", "g"],
  ["magnesium", "Magnésium", "mg"],
  ["calcium", "Calcium", "mg"],
  ["potassium", "Potassium", "mg"],
  ["iron", "Fer", "mg"],
  ["zinc", "Zinc", "mg"],
  ["vitaminC", "Vitamine C", "mg"],
];

export const nutrientSchema = z.strictObject(
  Object.fromEntries(
    nutrients.map(([key]) => [key, z.number().min(0).max(1e8).nullish()]),
  ),
);

export const reference = (food) =>
  ciqual[food.unit + ":" + food.name.trim().toLowerCase()];

export function canComplete(food) {
  const ref = reference(food);
  return (
    !!ref &&
    ((food.kcal == null && ref.kcal != null) ||
      nutrients.some(
        ([key]) => food.nutrients?.[key] == null && ref[key] != null,
      ))
  );
}

export function completeNutrition(foods) {
  for (const food of foods) {
    const ref = reference(food);
    if (!ref) continue;
    food.kcal ??= ref.kcal ?? null;
    food.nutrients ??= {};
    for (const [key] of nutrients) {
      if (ref[key] != null) food.nutrients[key] ??= ref[key];
    }
  }
}
