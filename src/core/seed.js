import { completeNutrition } from "./nutrition.js";
import { id, add, monday, dateKey, newBatch, plan } from "./model.js";
import { importCatalog } from "./recipe-import.js";
import catalog from "./catalogue-recettes.json" with { type: "json" };
import dailyCatalog from "./catalogue-repas-quotidiens.json" with { type: "json" };
import expressCatalog from "./catalogue-repas-express.json" with { type: "json" };
import ingredientCatalog from "./catalogue-ingredients.json" with { type: "json" };
import additions from "./catalogue-complement.json" with { type: "json" };

const extraFoods = Object.entries(additions).flatMap(([rayon, names]) =>
  Object.keys(names).map((nom) => ({ id: nom, nom, unite: "g", rayon })),
);

const normalizedName = (name) =>
  name
    .trim()
    .toLowerCase()
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .replaceAll("œ", "oe")
    .replaceAll("’", "'")
    .replace(/\s+/g, " ");

// An existing personal entry takes precedence even if its unit differs.
export function missingFoods(foods) {
  const known = new Set(foods.map((food) => normalizedName(food.name)));
  return extraFoods.filter((item) => !known.has(normalizedName(item.nom)));
}

export function addMissingFoods(s) {
  const ingredients = missingFoods(s.foods);
  if (!ingredients.length) return 0;
  const start = s.foods.length;
  const { addedFoods } = importCatalog(s, { ingredients, recettes: [] });
  completeNutrition(s.foods.slice(start));
  return addedFoods;
}

const demoMeals = [
  ["Omelette aux épinards", 0, "Midi", 2],
  ["Velouté de potimarron", 0, "Soir", 4],
  ["Salade de lentilles à l’échalote", 1, "Soir", 2],
  ["Hachis parmentier", 2, "Midi", 4],
  ["Ratatouille", 2, "Soir", 2],
  ["Quiche lorraine", 4, "Soir", 2],
  ["Poulet basquaise", 5, "Midi", 2],
  ["Riz au lait à la vanille", 6, "Midi", 2],
];
const demoStock = [
  ["oeuf", 6, "Frigo"],
  ["epinards", 200, "Frigo", 1],
  ["riz", 150, "Placard"],
  ["lentilles", 300, "Placard"],
  ["huile", 500, "Placard"],
];

export function initial(demo = false) {
  const s = {
    version: 1,
    settings: {
      people: 2,
      mine: 1,
      breakfast: false,
      nutrition: true,
      weight: true,
      targetWeight: null,
      places: ["Frigo", "Placard", "Congélateur"],
      aisles: [],
    },
    foods: [],
    recipes: [],
    meals: [],
    batches: [],
    lots: [],
    weights: [],
    goals: [],
    extras: [],
    cart: [],
    complete: [],
  };
  const { foodIds } = importCatalog(s, catalog);
  importCatalog(s, dailyCatalog);
  importCatalog(s, ingredientCatalog);
  completeNutrition(s.foods);
  addMissingFoods(s);
  // Import after the full food catalog to reuse all existing ingredients.
  importCatalog(s, expressCatalog);
  s.settings.aisles.push("Autre");
  if (demo) addDemo(s, foodIds);
  return s;
}

function addDemo(s, foodIds) {
  const week = monday(dateKey());
  for (const [name, offset, slot, count] of demoMeals) {
    const recipe = s.recipes.find((r) => r.name === name),
      d = add(week, offset),
      b = newBatch(s, recipe, d, count);
    plan(s, d, slot, b, 2, 1);
    if (count === 4) plan(s, add(d, 1), "Midi", b, 2, 1);
  }
  plan(s, add(week, 5), "Soir", null, 2, 1, "Restaurant");
  for (const [slug, qty, place, days] of demoStock)
    s.lots.push({
      id: id(),
      food: foodIds.get(slug),
      qty,
      place,
      until: days ? add(dateKey(), days) : "",
    });
}
