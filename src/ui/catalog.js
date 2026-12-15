import { missingFoods } from "../core/seed.js";
import { canComplete } from "../core/nutrition.js";
import { unitLabel } from "./nutrition.js";
import { bindDrag, destination } from "./storage-places.js";
import { ingredientThumbnail } from "./catalog-images.js";
import { recipeCover } from "./photos.js";
import {
  available,
  expired,
  scaled,
  calories,
  stock,
  find,
  free,
  remaining,
  requireThat,
  add,
  dateKey,
} from "../core/model.js";
import {
  button,
  primary,
  small,
  head,
  badge,
  empty,
  esc,
  icon,
  fmt,
  kcal,
  num,
  qty,
  options,
} from "./components.js";
import { filterItems, searchMatcher } from "./combobox.js";
const norm = (v) =>
  v
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase();
const matches = (v, q) => norm(v).includes(norm(q));
const soon = (d) => d && d <= add(dateKey(), 3);
function filters(ui, choices) {
  return `<div class="filters catalog-filters nz-view-toolbar nz-form-panel"><input id="query" type="search" aria-label="Recherche" placeholder="Rechercher un plat ou un ingrédient" value="${esc(ui.query)}"><select id="filter" aria-label="Filtrer">${options(choices, ui.filter)}</select></div>`;
}
export const recipeFilters = [
  ["", "Toutes les recettes"],
  ["fav", "Favoris"],
  ["ready", "Réalisables maintenant"],
  ["one", "Un ingrédient manquant"],
  ["veryQuick", "Moins de 15 minutes"],
  ["quick", "Moins de 30 minutes"],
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
  const list = s.recipes
    .map((r) => {
      const lines = scaled(r, count);
      const missing = lines.filter((l) => available(s, l.food) < l.qty).length;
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
  const count = ui.count || s.settings.people;
  const list = recipeEntries(s, ui.filter, count, ui.query);
  const cards = list
    .map(({ r, missing, urgent }) => {
      const total = calories(s, r.lines);
      return `<article class="nz-panel nz-panel-compact recipe"><div class="between">${recipeCover(r)}${button("favorite", icon(r.fav ? "HeartFilled" : "Heart"), r.id, "square", r.fav ? "Retirer des favoris" : "Ajouter aux favoris")}</div><h2>${esc(r.name)}</h2><p>${icon("Clock")} ${r.prep + r.time} min ${s.settings.nutrition ? " · " + kcal(total === null ? null : total / r.count) + " / portion" : ""}</p><div>${badge(missing ? missing + " à compléter" : "Tout est là", missing ? "" : "mint")} ${urgent ? badge("Date proche", "gold") : ""}</div>${button("recipe", "Voir la recette " + icon("ChevronRight"), r.id)}</article>`;
    })
    .join("");
  return (
    head(
      "Recettes",
      button("go", "Ingrédients", "ingredients") +
        button("importRecipes", "Importer") +
        primary("editRecipe", icon("BookOpen") + " Créer une recette"),
      "Recettes de départ et calories indicatives · ajuste les valeurs dans Ingrédients.",
    ) +
    filters(ui, recipeFilters) +
    `<div class="nz-collection-grid" id="results">${cards || empty("Aucune recette pour ces critères.")}</div>`
  );
}
const foodEnergy = (f) =>
  f.kcal === null
    ? "À compléter"
    : num(f.kcal) + " kcal / " + unitLabel[f.unit];
function foodRow(f) {
  return button(
    "food",
    `${ingredientThumbnail(f)}<span class="nz-row-copy"><strong>${esc(f.name)}</strong><span class="food-energy${f.kcal === null ? " missing" : ""}">${foodEnergy(f)}</span></span>${icon("ChevronRight")}`,
    f.id,
    "plain nz-list-row nz-list-row-detail food-row",
  );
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
    .map(
      ({ aisle, foods }) =>
        `<section class="food-group"><h2>${esc(aisle)} · ${foods.length}</h2>${foods.map(foodRow).join("")}</section>`,
    );
  return groups.join("") || empty("Aucun ingrédient trouvé.");
}
export function ingredients(s, ui) {
  const count = missingFoods(s.foods).length;
  return (
    `<div class="food-page">${button("go", icon("ChevronLeft") + " Recettes", "recettes", "plain")}` +
    head("Ingrédients", primary("food", icon("Pencil") + " Créer")) +
    (count
      ? '<div class="nz-panel nz-panel-compact"><p>Complète ton catalogue sans modifier tes ingrédients. Les aliments supprimés de cette sélection seront aussi réajoutés.</p>' +
        button(
          "extendCatalog",
          count === 1
            ? "Ajouter 1 ingrédient"
            : "Ajouter " + count + " ingrédients",
        ) +
        "</div>"
      : "") +
    (s.foods.some(canComplete)
      ? '<div class="nz-panel nz-panel-compact"><p>Ajoute les valeurs Ciqual et USDA aux champs vides des ingrédients reconnus. Tes valeurs sont conservées.</p>' +
        button("fillNutrition", "Compléter les valeurs nutritionnelles") +
        "</div>"
      : "") +
    `<div class="filters nz-view-toolbar nz-form-panel"><input id="query" type="search" aria-label="Rechercher un ingrédient" placeholder="Rechercher un ingrédient" autocomplete="off" value="${esc(ui.query)}"></div>` +
    `<div id="results">${foodGroups(s, ui.query ?? "")}</div></div>`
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
      const body = `${food ? ingredientThumbnail(food) : ""}<span class="nz-row-copy"><strong>${esc(name)} · ${quantity}</strong><small>${esc(item.place)}${detail}</small>${date}</span>${icon("ChevronRight")}`;
      return {
        item,
        name,
        group: soon(item.until) ? 0 : food ? 2 : 1,
        html: `<div class="reserve-row" data-product="${item.id}" data-origin="${esc(item.place)}">
          <span class="storage-grip" aria-hidden="true">${icon("GripVertical")}</span>
          ${button(food ? "lot" : "batch", body, item.id, "item nz-list-row-detail")}
        </div>`,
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
        ? '<section class="nz-panel nz-panel-compact"><h2>' +
            label +
            "</h2>" +
            rows.map((r) => r.html).join("") +
            "</section>"
        : "";
    })
    .join("");
  return (
    head(
      "Mes réserves",
      button("food", "Créer un ingrédient") +
        primary("lot", icon("Refrigerator") + " Ajouter un aliment"),
    ) +
    `<div class="filters nz-view-toolbar nz-form-panel"><input id="query" type="search" aria-label="Recherche" placeholder="Rechercher un plat ou un ingrédient" value="${esc(ui.query)}"></div>` +
    '<div id="results" class="nz-panel-stack">' +
    `<div class="storage-places reserve-targets" role="group" aria-label="Emplacements">${cards}</div>` +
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
