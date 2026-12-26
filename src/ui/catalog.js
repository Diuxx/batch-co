import { missingFoods } from "../core/seed.js";
import { canComplete } from "../core/nutrition.js";
import { unitLabel } from "./nutrition.js";
import { bindDrag, destination } from "./storage-places.js";
import { ingredientThumbnail } from "./catalog-images.js";
import { recipeCover } from "./photos.js";
import {
  expired,
  scaled,
  calories,
  stock,
  find,
  free,
  remaining,
  requireThat,
  unreserved,
  add,
  dateKey,
} from "../core/model.js";
import {
  button,
  primary,
  head,
  badge,
  empty,
  esc,
  icon,
  fmt,
  kcal,
  num,
  qty,
  round,
  chips,
  search,
  panel,
  count,
  rowList,
  dishIcon,
} from "./components.js";
import { filterItems, searchMatcher } from "./combobox.js";
const norm = (v) =>
  v
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase();
const matches = (v, q) => norm(v).includes(norm(q));
const soon = (d) => d && d <= add(dateKey(), 3);
export const recipeFilters = [
  ["", "Toutes"],
  ["fav", "Favoris"],
  ["ready", "Réalisables maintenant"],
  ["one", "Un ingrédient manquant"],
  ["veryQuick", "Moins de 15 min"],
  ["quick", "Moins de 30 min"],
  ["suggest", "Selon mes réserves"],
];

export function dishSearchText(s, dish) {
  return [
    dish.name,
    ...dish.lines.map((line) => find(s.foods, line.food).name),
  ].join(" ");
}

export function recipeEntries(
  s,
  filter,
  count = s.settings.people,
  query = "",
) {
  const spare = new Map(s.foods.map((f) => [f.id, unreserved(s, f.id)]));
  const list = s.recipes
    .map((r) => {
      const lines = scaled(r, count);
      const missing = lines.filter((l) => spare.get(l.food) < l.qty).length;
      const urgent = lines.some((l) =>
        stock(s, l.food).some((t) => soon(t.until)),
      );
      return { r, missing, urgent };
    })
    .filter(({ r, missing }) => {
      const flags = {
        fav: r.fav,
        ready: !missing,
        one: missing === 1,
        veryQuick: r.prep + r.time < 15,
        quick: r.prep + r.time < 30,
        suggest: missing <= 1,
      };
      return flags[filter] !== false;
    });
  if (filter === "suggest")
    list.sort(
      (a, b) => a.missing - b.missing || Number(b.urgent) - Number(a.urgent),
    );
  if (!query.trim()) return list;
  const matchesQuery = searchMatcher(query);
  return list.filter(({ r }) => matchesQuery(dishSearchText(s, r)));
}

export function recipes(s, ui) {
  const list = recipeEntries(s, ui.filter, s.settings.people, ui.query);
  const cards = list
    .map(({ r, missing, urgent }) => {
      const total = calories(s, r.lines);
      const energy = s.settings.nutrition
        ? " · " + kcal(total === null ? null : total / r.count) + " / portion"
        : "";
      return `<article class="nz-panel nz-panel-compact recipe"><div class="between">${recipeCover(r)}${round("favorite", r.fav ? "HeartFilled" : "Heart", r.id, r.fav ? "Retirer des favoris" : "Ajouter aux favoris")}</div><h2>${esc(r.name)}</h2><p>${icon("Clock")} ${r.prep + r.time} min${energy}</p><div class="badges">${badge(missing ? missing + " à compléter" : "Tout est là", missing ? "" : "mint")}${urgent ? badge("Date proche", "gold") : ""}</div>${button("recipe", "Voir la recette", r.id)}</article>`;
    })
    .join("");
  return (
    head(
      "Recettes",
      button("go", "Ingrédients", "ingredients") +
        button("importRecipes", "Importer") +
        primary("editRecipe", icon("Plus") + " Créer une recette"),
      "Recettes de départ et calories indicatives · ajuste les valeurs dans Ingrédients.",
    ) +
    `<div class="catalog-filters">${search("Rechercher un plat ou un ingrédient", ui.query)}${chips("filter", "Filtrer les recettes", recipeFilters, ui.filter)}</div>` +
    `<div class="nz-collection-grid" id="results">${cards || empty("Aucune recette pour ces critères.")}</div>`
  );
}
const foodEnergy = (f) =>
  f.kcal === null
    ? "À compléter"
    : num(f.kcal) + " kcal / " + unitLabel[f.unit];
function foodRow(f) {
  return `<li>${button(
    "food",
    `${ingredientThumbnail(f)}<span class="nz-row-copy"><strong>${esc(f.name)}</strong><small>${foodEnergy(f)}</small></span>${icon("ChevronRight")}`,
    f.id,
    "item",
  )}</li>`;
}
// Foods grouped by aisle in the user's aisle order; empty groups are hidden.
function foodGroups(s, query) {
  const kept = new Set(
    filterItems(
      s.foods.map((f) => [f.id, f.name]),
      query,
    ).map(([foodId]) => foodId),
  );
  const groups = s.settings.aisles
    .map((aisle) => ({
      aisle,
      foods: s.foods
        .filter((f) => f.aisle === aisle && kept.has(f.id))
        .toSorted((a, b) => a.name.localeCompare(b.name, "fr")),
    }))
    .filter(({ foods }) => foods.length)
    .map(({ aisle, foods }) =>
      panel(esc(aisle), rowList(foods.map(foodRow)), count(foods.length)),
    );
  return groups.join("") || empty("Aucun ingrédient trouvé.");
}
function catalogOffer(shown, title, detail, action, label) {
  if (!shown) return "";
  return `<div class="nz-service-row">${icon("Leaf")}<span class="nz-row-copy"><strong>${title}</strong><small>${detail}</small></span>${button(action, label)}</div>`;
}
export function ingredients(s, ui) {
  const missing = missingFoods(s.foods).length;
  return (
    button("go", icon("ChevronLeft") + " Recettes", "recettes", "plain back") +
    head("Ingrédients", primary("food", icon("Plus") + " Créer")) +
    catalogOffer(
      missing,
      "Compléter le catalogue",
      "Tes ingrédients restent inchangés. Les aliments supprimés de cette sélection seront aussi réajoutés.",
      "extendCatalog",
      missing === 1 ? "Ajouter 1 ingrédient" : `Ajouter ${missing} ingrédients`,
    ) +
    catalogOffer(
      s.foods.some(canComplete),
      "Compléter les valeurs nutritionnelles",
      "Les champs vides des ingrédients reconnus reçoivent les valeurs Ciqual et USDA. Tes valeurs sont conservées.",
      "fillNutrition",
      "Compléter",
    ) +
    `<div class="catalog-filters">${search("Rechercher un ingrédient", ui.query)}</div>` +
    `<div id="results" class="nz-panel-stack">${foodGroups(s, ui.query ?? "")}</div>`
  );
}
export function reserves(s, ui) {
  const items = [
    ...s.batches.filter((b) => b.ready && remaining(s, b) > 0),
    ...s.lots,
  ]
    .map((item) => {
      const food = item.food && find(s.foods, item.food);
      const name = food?.name ?? item.name;
      const quantity = food
        ? qty(item.qty, food.unit)
        : qty(remaining(s, item), "portion");
      const detail = food
        ? ""
        : expired(item)
          ? " · indisponible"
          : ` · ${num(remaining(s, item) - free(s, item))} prévues · ${num(free(s, item))} disponibles · préparé le ${fmt(item.date)}`;
      const date = item.until
        ? badge(
            (expired(item) ? "Date dépassée · " : "") + fmt(item.until),
            soon(item.until) ? "gold" : "",
          )
        : "";
      const body = `${food ? ingredientThumbnail(food) : dishIcon(item)}<span class="nz-row-copy"><strong>${esc(name)}</strong><small>${esc(item.place)}${detail}</small>${date}</span><span class="nz-row-amount">${quantity}</span>${icon("ChevronRight")}`;
      return {
        item,
        name,
        group: soon(item.until) ? 0 : food ? 2 : 1,
        html: `<li class="nz-row-actions reserve-row" data-product="${item.id}" data-origin="${esc(item.place)}">
          <span class="storage-grip" aria-hidden="true">${icon("GripVertical")}</span>
          ${button(food ? "lot" : "batch", body, item.id, "item")}
        </li>`,
      };
    })
    .filter(({ name }) => matches(name, ui.query));
  const places = s.settings.places;
  const filter = places.includes(ui.filter) ? ui.filter : "";
  const counts = new Map();
  for (const { item } of items) {
    counts.set(item.place, (counts.get(item.place) || 0) + 1);
  }
  const cards = [...places, ""]
    .map((place) =>
      destination(
        place,
        place ? counts.get(place) || 0 : items.length,
        filter === place,
      ),
    )
    .join("");
  const visible = filter
    ? items.filter(({ item }) => item.place === filter)
    : items;
  const groups = [
    "Dates proches ou dépassées",
    "Plats prêts à manger",
    "Ingrédients",
  ]
    .map((label, i) => {
      const rows = visible.filter((r) => r.group === i);
      return rows.length
        ? panel(label, rowList(rows.map((r) => r.html)), count(rows.length))
        : "";
    })
    .join("");
  return (
    head(
      "Mes réserves",
      button("food", "Créer un ingrédient") +
        primary("lot", icon("Plus") + " Ajouter un aliment"),
    ) +
    `<div class="catalog-filters">${search("Rechercher un plat ou un ingrédient", ui.query)}</div>` +
    '<div id="results" class="nz-panel-stack">' +
    `<div class="place-tiles reserve-targets" role="group" aria-label="Emplacements">${cards}</div>` +
    (groups || empty("Aucune réserve à afficher.")) +
    "</div>"
  );
}

export function bindReserveMoves(root, { run, commit, toast, actions }) {
  const targets = [...root.querySelectorAll(".reserve-targets [data-place]")];
  return bindDrag(
    root,
    targets,
    (row, place) =>
      run(async () => {
        if (row.dataset.origin === place) return;
        const collection = row.querySelector('[data-action="lot"]')
          ? "lots"
          : "batches";
        const key = row.dataset.product;
        let previous;
        await commit((s) => {
          const item = find(s[collection], key);
          previous = item.place;
          requireThat(
            s.settings.places.includes(place),
            "Emplacement inconnu.",
          );
          item.place = place;
        });
        toast("Déplacé vers " + place, () =>
          commit((s) => {
            find(s[collection], key).place = previous;
          }),
        );
      }),
    (place) => run(() => actions.filterReserve(place)),
  );
}
