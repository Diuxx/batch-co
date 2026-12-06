import { id, add, monday, dateKey, newBatch, plan } from "./model.js";
export function initial(demo = false) {
  const aisles = [
    "Fruits et légumes",
    "Frais",
    "Viande et poisson",
    "Épicerie",
    "Autre",
  ];
  const settings = {
    people: 2,
    mine: 1,
    breakfast: false,
    nutrition: true,
    weight: true,
    targetWeight: null,
    places: ["Frigo", "Placard", "Congélateur"],
    aisles,
  };
  const foods = [
    ["Œuf", 72, 1, "unité"],
    ["Épinards", 23, 0],
    ["Riz sec", 355, 3],
    ["Pois chiches cuits", 147, 3],
    ["Lait de coco", 190, 3, "ml"],
    ["Curry", 325, 3],
    ["Saumon", 200, 2],
    ["Lentilles cuites", 116, 3],
    ["Tomates", 18, 0],
    ["Feuilles de lasagne", 350, 3],
    ["Sauce tomate", 40, 3],
    ["Mozzarella", 250, 1],
    ["Pâte à pizza", 275, 1],
    ["Poulet", 165, 2],
    ["Champignons", 22, 0],
    ["Huile d’olive", 884, 3],
  ].map(([name, kcal, a, unit = "g"]) => ({
    id: id(),
    name,
    kcal,
    aisle: aisles[a],
    unit,
  }));
  const recipes = [
    [
      "Omelette aux épinards",
      5,
      8,
      [
        [0, 5],
        [1, 150],
        [15, 10],
      ],
      "Faire revenir les épinards dans l’huile.\nAjouter les œufs battus et laisser prendre.",
    ],
    [
      "Curry de pois chiches",
      10,
      20,
      [
        [2, 120],
        [3, 300],
        [4, 200],
        [5, 6],
      ],
      "Cuire le riz à part.\nMijoter les pois chiches avec le curry et le lait de coco.",
    ],
    [
      "Saumon au four",
      5,
      20,
      [
        [6, 300],
        [2, 140],
      ],
      "Cuire le riz.\nFaire cuire le saumon au four.",
    ],
    [
      "Salade de lentilles",
      10,
      0,
      [
        [7, 360],
        [8, 250],
        [15, 15],
      ],
      "Couper les tomates. Mélanger avec les lentilles et l’huile.",
    ],
    [
      "Lasagnes tomate et mozzarella",
      15,
      35,
      [
        [9, 160],
        [10, 450],
        [11, 150],
      ],
      "Alterner les couches de sauce, pâtes et fromage. Faire gratiner au four.",
    ],
    [
      "Pizza maison",
      10,
      15,
      [
        [12, 280],
        [10, 120],
        [11, 140],
      ],
      "Garnir la pâte et enfourner.",
    ],
    [
      "Poulet rôti",
      10,
      45,
      [
        [13, 400],
        [15, 12],
      ],
      "Badigeonner le poulet d’huile et rôtir au four.",
    ],
    [
      "Risotto aux champignons",
      10,
      25,
      [
        [2, 160],
        [14, 250],
        [15, 15],
      ],
      "Faire revenir les champignons et le riz. Ajouter de l’eau chaude progressivement en remuant.",
    ],
  ].map(([name, prep, time, lines, steps], i) => ({
    id: id(),
    name,
    prep,
    time,
    steps,
    count: 2,
    photo: String(i),
    fav: false,
    lines: lines.map(([index, qty]) => ({ food: foods[index].id, qty })),
  }));
  const s = {
    version: 1,
    settings,
    foods,
    recipes,
    meals: [],
    batches: [],
    lots: [],
    weights: [],
    goals: [],
    extras: [],
    cart: [],
    complete: [],
  };
  if (!demo) return s;
  const week = monday(dateKey());
  for (const [i, offset, slot] of [
    [0, 0, "Midi"],
    [1, 0, "Soir"],
    [2, 1, "Soir"],
    [3, 2, "Midi"],
    [4, 2, "Soir"],
    [5, 4, "Soir"],
    [6, 5, "Midi"],
    [7, 6, "Midi"],
  ]) {
    const d = add(week, offset),
      b = newBatch(s, recipes[i], d, [1, 4].includes(i) ? 4 : 2);
    plan(s, d, slot, b, 2, 1);
    if (b.count === 4) plan(s, add(d, 1), "Midi", b, 2, 1);
  }
  plan(s, add(week, 5), "Soir", null, 2, 1, "Restaurant");
  for (const [i, qty] of [
    [0, 6],
    [1, 200],
    [2, 150],
    [5, 50],
    [15, 500],
  ])
    s.lots.push({
      id: id(),
      food: foods[i].id,
      qty,
      place: i < 2 ? "Frigo" : "Placard",
      until: i === 1 ? add(dateKey(), 1) : "",
    });
  return s;
}
