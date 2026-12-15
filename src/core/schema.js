import { nutrientSchema } from "./nutrition.js";
import { glassMl } from "./hydration.js";
import { z } from "zod";
import {
  dateKey,
  find,
  free,
  isPending,
  requireThat,
  slots,
  monday,
  mealsFor,
} from "./model.js";
const id = z.uuid(),
  name = z.string().trim().min(1).max(160),
  date = z.iso.date().refine((d) => d >= "1900" && d < "2200"),
  until = z.union([date, z.literal("")]);
const num = z.number().min(0).max(1e8),
  positive = num.min(0.000001),
  kcal = num.nullable(),
  unit = z.enum(["g", "ml", "unité", "boîte"]);
const obj = z.strictObject,
  list = (v) => z.array(v).max(50000),
  names = list(name).min(1);
const dish = {
  id,
  name,
  count: positive,
  lines: list(obj({ food: id, qty: positive })).min(1),
};
const item = {
  name,
  food: id.nullable(),
  qty: positive,
  unit,
  aisle: name,
  week: date.refine((d) => monday(d) === d),
};
const schema = obj({
  version: z.literal(1),
  hydration: obj({
    enabled: z.boolean(),
    goals: list(
      obj({
        from: date,
        glasses: z
          .int()
          .positive()
          .max(Math.floor(Number.MAX_SAFE_INTEGER / glassMl)),
      }),
    ),
    days: list(
      obj({ date, entries: list(z.int().min(0).max(1439).nullable()).min(1) }),
    ),
  }).optional(),
  settings: obj({
    people: positive,
    mine: num,
    breakfast: z.boolean(),
    nutrition: z.boolean(),
    weight: z.boolean(),
    targetWeight: positive.nullable(),
    nickname: z.string().trim().max(40).optional(),
    places: names,
    aisles: names,
  }),
  foods: list(
    obj({
      id,
      name,
      unit,
      kcal,
      nutrients: nutrientSchema.optional(),
      aisle: name,
    }),
  ),
  recipes: list(
    obj({
      ...dish,
      prep: num,
      time: num,
      fav: z.boolean(),
      steps: z.string().max(10000),
    }),
  ),
  batches: list(
    obj({
      ...dish,
      recipe: id,
      date,
      ready: z.boolean(),
      waste: num,
      place: name,
      until,
      kcal,
      grams: positive.nullable(),
    }),
  ),
  meals: list(
    obj({
      id,
      date,
      slot: z.enum(slots),
      batch: id.nullable(),
      name,
      done: z.boolean(),
      total: positive,
      mine: num,
      kcal,
    }),
  ),
  lots: list(
    obj({ id, food: id, place: name, until, qty: positive.nullable() }),
  ),
  extras: list(obj({ id, ...item })),
  cart: list(obj({ key: id, ...item })),
  weights: list(obj({ date, kg: positive })),
  complete: list(date),
  goals: list(
    obj({
      date,
      target: positive.nullable(),
      maintenance: positive.nullable(),
    }),
  ),
});
function unique(values) {
  requireThat(
    new Set(values).size === values.length,
    "Doublon dans les données.",
  );
}
export function validate(input, today = dateKey()) {
  const result = schema.safeParse(input);
  if (!result.success)
    throw Error(
      "Valeur absente ou invalide · " + result.error.issues[0].path.join("."),
    );
  const s = result.data;
  if (s.hydration) {
    unique(s.hydration.goals.map((goal) => goal.from));
    unique(s.hydration.days.map((day) => day.date));
  }
  unique(
    [s.batches, s.recipes, s.meals, s.foods, s.lots, s.extras]
      .flat()
      .map((e) => e.id),
  );
  for (const d of s.complete) {
    const meals = s.meals.filter((m) => m.date === d);
    requireThat(
      !meals.some((m) => isPending(m, today)) &&
        meals.some((m) => m.done && m.mine > 0),
      "Journée clôturée incohérente.",
    );
  }
  for (const item of [...s.lots, ...s.batches])
    requireThat(s.settings.places.includes(item.place), "Emplacement inconnu.");
  for (const item of [...s.foods, ...s.cart, ...s.extras])
    requireThat(s.settings.aisles.includes(item.aisle), "Rayon inconnu.");
  unique(s.cart.map((c) => c.week + c.key));
  unique(s.complete);
  for (const entries of [s.weights, s.goals])
    unique(entries.map((e) => e.date));
  unique(s.settings.places);
  unique(s.settings.aisles);
  unique(s.foods.map((f) => f.unit + ":" + f.name.toLowerCase()));
  requireThat(
    s.settings.mine <= s.settings.people,
    "Part habituelle supérieure au total.",
  );
  for (const dish of [...s.batches, ...s.recipes]) {
    unique(dish.lines.map((l) => l.food));
    for (const l of dish.lines) find(s.foods, l.food);
  }
  for (const m of s.meals) {
    requireThat(m.mine <= m.total, "Ta part dépasse le total servi.");
    if (!m.batch) continue;
    const b = find(s.batches, m.batch);
    // A missed slot can precede the actual cooking date of a shared batch.
    if (b.ready && !m.done && m.date < today) continue;
    requireThat(
      m.date >= b.date && (!m.done || b.ready),
      "Le repas doit suivre la préparation.",
    );
  }
  for (const b of s.batches) {
    requireThat(
      free(s, b, today) >= 0,
      "Portions insuffisantes. Vérifie aussi les repas déjà prévus.",
    );
    requireThat(
      b.ready || mealsFor(s, b).some((m) => m.date === b.date),
      "Préparation sans repas à cette date.",
    );
  }
  for (const l of s.lots) find(s.foods, l.food);
  for (const row of [...s.cart, ...s.extras])
    if (row.food)
      requireThat(
        find(s.foods, row.food).unit === row.unit,
        "Unité incompatible.",
      );
  for (const c of s.cart)
    requireThat(
      c.key === c.food ||
        s.extras.some(
          (e) => e.id === c.key && e.food === c.food && e.week === c.week,
        ),
      "Panier incohérent.",
    );
  return s;
}
