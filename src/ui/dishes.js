import { addMissingFoods } from "../core/seed.js";
import { nutrients, completeNutrition } from "../core/nutrition.js";
import {
  nutritionFields,
  readNutrition,
  recipeNutrition,
} from "./nutrition.js";
import { recipeCover, photoChange, photoEditor, loadCover } from "./photos.js";
import { ingredientThumbnail } from "./catalog-images.js";
import {
  id,
  find,
  scaled,
  available,
  expired,
  free,
  requireThat,
  round,
  unreserved,
} from "../core/model.js";
import {
  input,
  number,
  stepper,
  select,
  options,
  row,
  esc,
  qty,
  button,
  primary,
  day,
  field,
  icon,
  placeIcon,
  combo,
  foodLine,
  badge,
  checkbox,
  empty,
  head,
  link,
  round as roundButton,
  rowList,
} from "./components.js";
import { askDanger } from "./question.js";
import { addOption, initCombobox, disposeCombobox } from "./combobox.js";
import { importCatalog } from "../core/recipe-import.js";
import { pickJson } from "./json-import.js";
const foodLabel = (f) => f.name + " · " + f.unit;
export const foodOptions = (s) => s.foods.map((f) => [f.id, foodLabel(f)]);
function foodFields(s, f = {}, prefix = "") {
  return (
    input("Nom", prefix + "name", f.name, "text", prefix ? "" : "required") +
    row(
      select(
        "Unité de référence",
        prefix + "unit",
        f.id ? [f.unit] : ["g", "ml", "unité", "boîte"],
        f.unit,
      ),
      select("Rayon", prefix + "aisle", s.settings.aisles, f.aisle),
    ) +
    nutritionFields(f, prefix)
  );
}

function reserveUnits(food) {
  const units = [["1", food?.unit ?? "Unité de base"]];
  if (food?.unit === "g") units.push(["1000", "kg"]);
  if (food?.unit === "ml") units.push(["1000", "L"]);
  return units;
}

function reserveHeading(food) {
  return (
    '<span class="modal-heading"><span class="reserve-image" aria-hidden="true">' +
    (food ? ingredientThumbnail(food) : "") +
    '</span><span class="nz-row-copy"><small>Mes réserves</small>' +
    '<span class="reserve-name">' +
    esc(food?.name ?? "Ajouter un aliment") +
    "</span></span></span>"
  );
}

function reservePlaces(places, current) {
  return (
    '<div><span class="nz-field-label" aria-hidden="true">Emplacement</span>' +
    '<fieldset class="nz-segmented-control nz-segmented-tiles"><legend class="nz-segmented-legend">Emplacement</legend>' +
    places
      .map(
        (place, index) =>
          '<label><input type="radio" name="place" value="' +
          esc(place) +
          '"' +
          ((current || places[0]) === place ? " checked" : "") +
          (index === 0 ? " required" : "") +
          "><span>" +
          placeIcon(place) +
          esc(place) +
          "</span></label>",
      )
      .join("") +
    "</fieldset></div>"
  );
}

export function lineEditor(s, lines) {
  const entries = foodOptions(s);
  const units = Object.fromEntries(s.foods.map((f) => [f.id, f.unit]));
  return (
    '<div id="lines">' +
    lines.map((l) => foodLine(entries, units, l)).join("") +
    '</div><template id="line">' +
    foodLine(entries, units) +
    "</template>" +
    button("line", icon("Plus") + " Ajouter un ingrédient") +
    '<details class="nz-accordion"><summary>Créer un ingrédient</summary><div>' +
    foodFields(s, {}, "new") +
    button("inlineFood", "Créer et ajouter") +
    "</div></details>"
  );
}
export function measured(food, n, factor) {
  requireThat(
    factor === 1 || ["g", "ml"].includes(food.unit),
    "kg et L exigent une unité de base en g ou ml.",
  );
  return round(n * factor);
}
export function readLines(s, form) {
  requireThat(
    !form.elements.newname.value.trim(),
    "Clique sur « Créer et ajouter » ou efface le nom du nouvel ingrédient.",
  );
  return [...form.querySelectorAll(".ingredient")]
    .filter((el) => {
      if (el.querySelector("[name=food]").value) return true;
      requireThat(
        !el.querySelector(".combo-input").value.trim() &&
          el.querySelector("[name=qty]").value === "",
        "Sélectionne un ingrédient ou retire la ligne incomplète.",
      );
      return false;
    })
    .map((el) => {
      const food = find(s.foods, el.querySelector("[name=food]").value);
      const qty = +el.querySelector("[name=qty]").value;
      requireThat(qty > 0, "Indique une quantité pour « " + food.name + " ».");
      return { food: food.id, qty };
    });
}
export function recipeEditor(s, ui) {
  const edit = ui.recipeEdit;
  const r =
    edit &&
    (edit.key
      ? s.recipes.find((x) => x.id === edit.key)
      : {
          count: 2,
          prep: 0,
          time: 0,
          lines: [],
        });
  if (!r)
    return (
      head("Recette") +
      empty("Retourne aux recettes pour créer ou modifier une recette.") +
      button("go", "Recettes", "recettes")
    );
  return (
    button(
      "cancelRecipeEdit",
      icon("ChevronLeft") + " Recettes",
      "",
      "plain back",
    ) +
    head(edit.key ? "Modifier la recette" : "Créer une recette") +
    '<form class="nz-form-panel recipe-form" data-submit="saveRecipe">' +
    '<section class="nz-panel recipe-info"><div class="recipe-head">' +
    input("Nom de la recette", "name", r.name) +
    stepper("Portions", "count", r.count) +
    "</div>" +
    row(
      number("Préparation (min)", "prep", r.prep),
      number("Cuisson (min)", "time", r.time),
    ) +
    photoEditor() +
    "</section>" +
    '<section class="nz-panel recipe-ingredients"><h2>Ingrédients</h2>' +
    lineEditor(s, r.lines.length ? r.lines : [{}]) +
    "</section>" +
    '<section class="nz-panel recipe-steps"><h2>Préparation</h2>' +
    field(
      "Une étape par ligne",
      '<textarea name="steps">' + esc(r.steps) + "</textarea>",
    ) +
    "</section>" +
    '<div class="recipe-actions">' +
    '<div class="nz-alert nz-alert-error" role="alert"></div>' +
    '<div class="nz-save-bar"><div>' +
    (edit.key
      ? link("deleteRecipe", "Supprimer la recette", edit.key, true)
      : "") +
    '</div><div class="nz-save-bar-actions"><button class="nz-button nz-button-primary recipe-save" type="submit">Enregistrer</button></div></div></div></form>'
  );
}
export function dishes(ctx) {
  const { state, modal, commit, ui, actions } = ctx;
  function line() {
    const container = document.querySelector("#lines");
    container.append(document.querySelector("#line").content.cloneNode(true));
    initCombobox(container.lastElementChild.querySelector(".nz-combobox"));
    return container.lastElementChild;
  }
  return {
    line,
    removeLine(_, el) {
      const row = el.closest(".ingredient");
      disposeCombobox(row.querySelector(".nz-combobox"));
      row.remove();
    },
    async extendCatalog() {
      let count;
      await commit((s) => {
        count = addMissingFoods(s);
      });
      ctx.toast(
        count === 1 ? "1 ingrédient ajouté." : count + " ingrédients ajoutés.",
      );
    },
    async fillNutrition() {
      await commit((s) => completeNutrition(s.foods));
      ctx.toast("Valeurs nutritionnelles complétées.");
    },
    async inlineFood(_, el) {
      const form = el.closest("form"),
        v = Object.fromEntries(new FormData(form));
      const f = {
        id: id(),
        name: v.newname.trim(),
        unit: v.newunit,
        aisle: v.newaisle,
        ...readNutrition(v, "new"),
      };
      // No re-render: the form may be a page whose typed values must survive.
      const data = structuredClone(state());
      data.foods.push(f);
      ui.record = await ctx.write(ui.key, ui.record, { data });
      const label = foodLabel(f);
      const template = form.querySelector("template");
      for (const lineEl of [
        ...form.querySelectorAll(".food-line"),
        ...(template?.content.querySelectorAll(".food-line") ?? []),
      ]) {
        const units = JSON.parse(lineEl.dataset.units);
        units[f.id] = f.unit;
        lineEl.dataset.units = JSON.stringify(units);
      }
      for (const combo of [
        ...form.querySelectorAll(".nz-combobox"),
        ...(template?.content.querySelectorAll(".nz-combobox") ?? []),
      ])
        addOption(combo, f.id, label);
      const target = form.querySelector("#lines")
        ? line().querySelector(".nz-combobox")
        : form.querySelector(".nz-combobox");
      addOption(target, f.id, label, true);
      form.elements.newname.value = "";
      form.elements.newkcal.value = "";
      for (const [key] of nutrients) form.elements["new" + key].value = "";
      el.closest("details").open = false;
    },
    food(key) {
      const s = state(),
        f = key ? find(s.foods, key) : {};
      modal(
        "Ingrédient",
        foodFields(s, f),
        (v) =>
          commit((s) => {
            const item = {
              id: key || id(),
              name: v.name,
              unit: v.unit,
              aisle: v.aisle,
              ...readNutrition(v),
            };
            if (key) Object.assign(find(s.foods, key), item);
            else s.foods.push(item);
          }),
        "Enregistrer",
        key ? button("deleteFood", "Supprimer", key) : "",
      );
    },
    deleteFood: (key) =>
      ctx.remove(
        "Supprimer cet ingrédient ?",
        "Les ingrédients utilisés sont protégés.",
        "Supprimer",
        (s) => {
          s.foods = s.foods.filter((f) => f.id !== key);
        },
      ),
    favorite: (key) =>
      commit((s) => {
        const r = find(s.recipes, key);
        r.fav = !r.fav;
      }),
    recipe(key, _, { portions, expanded = false } = {}) {
      const s = state(),
        r = find(s.recipes, key),
        count = portions || s.settings.people;
      const lines = scaled(r, count);
      const ingredients = lines
        .map((l) => {
          const f = find(s.foods, l.food),
            have = available(s, f.id),
            spare = unreserved(s, f.id);
          const reserved = round(have - spare);
          const missing = round(Math.max(0, l.qty - spare));
          return `<li class="need"><span class="nz-row-copy"><strong>${esc(f.name)}</strong><small>En stock · ${qty(have, f.unit)}${reserved ? " · réservé " + qty(reserved, f.unit) : ""}${missing ? " · manque " + qty(missing, f.unit) : ""}</small></span><span class="nz-row-amount">${qty(l.qty, f.unit)}</span></li>`;
        })
        .join("");
      const steps = r.steps
        .split("\n")
        .filter(Boolean)
        .map((step) => `<li>${esc(step)}</li>`);
      const form = modal(
        r.name,
        recipeCover(r) +
          `<div class="nz-metric-strip"><div>${icon("Clock")}<span><strong>${r.prep} min</strong>Préparation</span></div><div>${icon("CookingPot")}<span><strong>${r.time} min</strong>Cuisson</span></div></div>` +
          stepper("Portions", "count", count) +
          (s.settings.nutrition
            ? recipeNutrition(s, lines, count, expanded)
            : "") +
          "<h3>Ingrédients</h3>" +
          rowList([ingredients]) +
          (steps.length
            ? `<h3>Étapes</h3><ol class="steps">${steps.join("")}</ol>`
            : ""),
        undefined,
        undefined,
        undefined,
        {
          footer:
            `<div class="modal-extra">${roundButton("editRecipe", "Pencil", key, "Modifier la recette")}</div>` +
            button("cookRecipe", "Cuisiner maintenant", key) +
            primary("planRecipe", "Planifier", key),
        },
      );
      loadCover(form.querySelector("[data-cover]"), ui.key).catch(() =>
        ctx.toast("Photo indisponible."),
      );
      form.elements.count.onchange = (e) => {
        if (+e.target.value > 0) {
          actions.recipe(key, null, {
            portions: +e.target.value,
            expanded: form.querySelector(".recipe-nutrition")?.open,
          });
        }
      };
    },
    editRecipe(key) {
      ui.recipeEdit = { key: key || null };
      actions.go(key ? "editer-recette/" + key : "editer-recette");
    },
    cancelRecipeEdit() {
      actions.go("recettes");
    },
    async saveRecipe(v, form) {
      const edit = ui.recipeEdit;
      requireThat(edit, "Modification de recette indisponible.");
      const recipeId = edit.key || id();
      await commit(
        (s) => {
          const existing = edit.key ? find(s.recipes, edit.key) : null;
          const recipe = {
            name: v.name,
            steps: v.steps,
            count: +v.count,
            prep: +v.prep,
            time: +v.time,
            lines: readLines(s, form),
          };
          if (existing) Object.assign(existing, recipe);
          else s.recipes.push({ ...recipe, id: recipeId, fav: false });
        },
        undefined,
        photoChange(form, recipeId),
      );
      ui.recipeEdit = null;
      actions.go("recettes");
    },
    importRecipes() {
      pickJson(ctx, async (data) => {
        let result;
        await commit((s) => {
          result = importCatalog(s, data);
        });
        ctx.toast(
          "Import terminé · " +
            result.addedRecipes +
            " recette(s) ajoutée(s)" +
            (result.skippedRecipes
              ? ", " + result.skippedRecipes + " déjà présente(s)"
              : "") +
            ".",
        );
      });
    },
    async deleteRecipe(key) {
      if (
        !(await askDanger(
          "Supprimer la recette ?",
          "Sa photo locale sera supprimée aussi. Les préparations sont conservées.",
          "Supprimer",
        ))
      )
        return;
      await commit((s) => {
        s.recipes = s.recipes.filter((r) => r.id !== key);
      });
      actions.go("recettes");
    },
    lot(key) {
      const s = state(),
        l = key ? find(s.lots, key) : {},
        selected = key ? find(s.foods, l.food) : null,
        unknown = Boolean(key && l.qty === null);
      const form = modal(
        "Réserve",
        '<div class="reserve-form">' +
          (key ? "" : combo("Ingrédient", "food", foodOptions(s))) +
          '<div class="reserve-quantity-heading"><label for="reserve-qty">Quantité en stock</label>' +
          checkbox("Quantité inconnue", "unknown", unknown) +
          '</div><div class="nz-input-group">' +
          '<input id="reserve-qty" type="number" name="qty" min="0" step="any" value="' +
          esc(l.qty) +
          '"' +
          (unknown ? " disabled" : "") +
          '><select name="factor" aria-label="Unité"' +
          (unknown ? " disabled" : "") +
          ">" +
          options(reserveUnits(selected), "1") +
          "</select></div>" +
          reservePlaces(s.settings.places, l.place) +
          day("Date facultative", l.until || "", "until", true) +
          (key
            ? '<details class="nz-accordion"><summary>' +
              icon("Trash2") +
              '<span class="nz-accordion-title">Déclarer une perte</span></summary><div>' +
              number(
                "Quantité jetée à déduire (" + selected.unit + ")",
                "waste",
                0,
              ) +
              "</div></details>"
            : "") +
          "</div>",
        (v) =>
          commit((s) => {
            const food = l.food || v.food,
              waste = Number(v.waste || 0),
              quantity = v.unknown ? "" : v.qty;
            requireThat(
              !waste || quantity !== "",
              "Indique la quantité initiale.",
            );
            const qty =
              quantity === ""
                ? null
                : round(
                    measured(find(s.foods, food), +quantity, +v.factor) - waste,
                  );
            if (key) s.lots = s.lots.filter((x) => x.id !== key);
            if (qty !== 0)
              s.lots.push({
                id: key || id(),
                food,
                qty,
                place: v.place,
                until: v.until,
              });
          }),
        "Enregistrer",
        key
          ? button(
              "deleteLot",
              icon("CircleCheck") + " Terminé",
              key,
              "plain",
              "Marquer comme terminé",
            )
          : "",
        { heading: reserveHeading(selected) },
      );
      const quantity = form.elements.qty;
      const factor = form.elements.factor;
      form.elements.unknown.onchange = () => {
        quantity.disabled = factor.disabled = form.elements.unknown.checked;
      };
      if (key) {
        form.elements.waste.addEventListener("invalid", () => {
          form.elements.waste.closest("details").open = true;
        });
      }
      if (!key) {
        const heading = form.parentElement.querySelector(".modal-heading");
        form.elements.food.onchange = () => {
          const value = form.elements.food.value;
          const food = value ? find(state().foods, value) : null;
          heading.querySelector(".reserve-image").innerHTML = food
            ? ingredientThumbnail(food)
            : "";
          heading.querySelector(".reserve-name").textContent =
            food?.name ?? "Ajouter un aliment";
          factor.innerHTML = options(reserveUnits(food), "1");
        };
      }
    },
    deleteLot: (key) =>
      ctx.remove(
        "Marquer cet aliment comme terminé ?",
        "Il sera retiré de la réserve.",
        "Retirer",
        (s) => {
          s.lots = s.lots.filter((l) => l.id !== key);
        },
      ),
    batch(key) {
      const s = state(),
        b = find(s.batches, key);
      modal(
        b.name,
        row(
          select("Emplacement", "place", s.settings.places, b.place),
          day("Date facultative", b.until, "until", true),
        ) +
          number(
            "Portions jetées à déduire · " + free(s, b) + " libres",
            "waste",
            0,
          ),
        (v) =>
          commit((s) =>
            Object.assign(find(s.batches, key), {
              place: v.place,
              until: v.until,
              waste: round(b.waste + Number(v.waste)),
            }),
          ),
        "Enregistrer",
        !expired(b) && free(s, b)
          ? button("planBatch", "Prévoir un repas", key)
          : "",
      );
    },
  };
}
