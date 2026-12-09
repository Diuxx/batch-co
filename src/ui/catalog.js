import {
  available,
  scaled,
  calories,
  stock,
  find,
  free,
  remaining,
  add,
  dateKey,
} from "../core/model.js";
import {
  button,
  primary,
  small,
  head,
  badge,
  photo,
  empty,
  esc,
  icon,
  fmt,
  kcal,
  num,
  qty,
  options,
} from "./components.js";
const norm = (v) =>
  v
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase();
const matches = (v, q) => norm(v).includes(norm(q));
const soon = (d) => d && d <= add(dateKey(), 3);
function filters(ui, choices, extra = "") {
  return `<div class="filters catalog-filters nz-view-toolbar nz-form-panel"><input id="query" type="search" aria-label="Recherche" placeholder="Rechercher un plat ou un ingrédient" value="${esc(ui.query)}"><select id="filter" aria-label="Filtrer">${options(choices, ui.filter)}</select>${extra}</div>`;
}
export function recipes(s, ui) {
  const count = ui.count || s.settings.people;
  let list = s.recipes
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
        quick: r.prep + r.time < 30,
        suggest: missing <= 1,
      };
      return (
        flags[ui.filter] !== false &&
        matches(
          [r.name, ...r.lines.map((l) => find(s.foods, l.food).name)].join(" "),
          ui.query,
        )
      );
    });
  if (ui.filter === "suggest")
    list.sort(
      (a, b) => a.missing - b.missing || Number(b.urgent) - Number(a.urgent),
    );
  const cards = list
    .map(({ r, missing, urgent }) => {
      const total = calories(s, r.lines);
      return `<article class="nz-panel nz-panel-compact recipe"><div class="between">${photo(r)}${button("favorite", icon("Heart"), r.id, r.fav ? "selected square" : "square", r.fav ? "Retirer des favoris" : "Ajouter aux favoris")}</div><h2>${esc(r.name)}</h2><p>${icon("Clock")} ${r.prep + r.time} min ${s.settings.nutrition ? " · " + kcal(total === null ? null : total / r.count) + " / portion" : ""}</p><div>${badge(missing ? missing + " à compléter" : "Tout est là", missing ? "" : "mint")} ${urgent ? badge("Date proche", "gold") : ""}</div>${button("recipe", "Voir la recette " + icon("ChevronRight"), r.id)}</article>`;
    })
    .join("");
  return (
    head(
      "Recettes",
      button("foods", "Ingrédients") +
        primary("editRecipe", icon("BookOpen") + " Créer une recette"),
      "Recettes de départ et calories indicatives · ajuste les valeurs dans Ingrédients.",
    ) +
    filters(
      ui,
      [
        ["", "Toutes"],
        ["fav", "Favoris"],
        ["ready", "Réalisables maintenant"],
        ["one", "Un ingrédient manquant"],
        ["quick", "Moins de 30 minutes"],
        ["suggest", "Selon mes réserves"],
      ],
      `<label>Portions <input type="number" id="count" value="${count}" min="0.01" step="any"></label>`,
    ) +
    `<div class="nz-collection-grid" id="results">${cards || empty("Aucune recette pour ces critères.")}</div>`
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
        : ` · ${num(remaining(s, item) - free(s, item))} prévues · ${num(free(s, item))} disponibles · préparé le ${fmt(item.date)}`;
      const date = item.until
        ? badge(fmt(item.until), soon(item.until) ? "gold" : "")
        : "";
      const body = `<span><strong>${esc(name)} · ${quantity}</strong><small>${esc(item.place)}${detail}</small></span>${date}${icon("ChevronRight")}`;
      return {
        item,
        name,
        group: soon(item.until) ? 0 : food ? 2 : 1,
        html: button(food ? "lot" : "batch", body, item.id, "item"),
      };
    })
    .filter(
      ({ item, name }) =>
        (!ui.filter || item.place === ui.filter) && matches(name, ui.query),
    );
  const groups = [
    "Dates proches ou dépassées",
    "Plats prêts à manger",
    "Ingrédients",
  ]
    .map((label, i) => {
      const rows = items.filter((r) => r.group === i);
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
      button("suggest", icon("Leaf") + " Que cuisiner ?") +
        primary("lot", icon("Refrigerator") + " Ajouter un aliment"),
    ) +
    filters(ui, [["", "Tous les emplacements"], ...s.settings.places]) +
    '<div id="results" class="nz-panel-stack">' +
    (groups || empty("Aucune réserve à afficher.")) +
    "</div>"
  );
}
