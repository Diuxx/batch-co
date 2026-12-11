import {
  id,
  find,
  scaled,
  calories,
  available,
  free,
  requireThat,
  round,
} from "../core/model.js";
import {
  input,
  number,
  stepper,
  select,
  row,
  esc,
  qty,
  kcal,
  button,
  primary,
  small,
  day,
  optional,
  field,
  photo,
  icon,
  combo,
  foodLine,
  badge,
  empty,
  head,
} from "./components.js";
import { addOption } from "./combobox.js";
import { importCatalog } from "../core/recipe-import.js";
const MAX_IMPORT_BYTES = 5 * 1024 * 1024;
export const foodOptions = (s) =>
  s.foods.map((f) => [f.id, f.name + " · " + f.unit]);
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
    number(
      "kcal pour 100 g, 100 ml, 1 unité ou 1 boîte",
      prefix + "kcal",
      f.kcal,
      true,
    )
  );
}
export function lineEditor(s, lines) {
  const entries = s.foods.map((f) => [f.id, f.name]);
  const units = Object.fromEntries(s.foods.map((f) => [f.id, f.unit]));
  return (
    '<div id="lines">' +
    lines.map((l) => foodLine(entries, units, l)).join("") +
    '</div><template id="line">' +
    foodLine(entries, units) +
    "</template>" +
    button("line", icon("Leaf") + " Ajouter un ingrédient") +
    "<details><summary>Créer un ingrédient</summary>" +
    foodFields(s, {}, "new") +
    button("inlineFood", "Créer et ajouter") +
    "</details>"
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
    .filter((el) => el.querySelector("[name=food]").value)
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
    '<div class="food-page">' +
    button("cancelRecipeEdit", icon("ChevronLeft") + " Recettes", "", "plain") +
    head(edit.key ? "Modifier la recette" : "Créer une recette") +
    '<form class="nz-form-panel recipe-form" data-submit="saveRecipe">' +
    '<section class="recipe-info"><div class="recipe-head">' +
    input("Nom de la recette", "name", r.name) +
    stepper("Portions", "count", r.count) +
    "</div>" +
    row(
      number("Préparation (min)", "prep", r.prep),
      number("Cuisson (min)", "time", r.time),
    ) +
    "</section>" +
    '<section class="recipe-ingredients"><h2>Ingrédients</h2>' +
    lineEditor(s, r.lines.length ? r.lines : [{}]) +
    "</section>" +
    '<section class="recipe-steps"><h2>Préparation</h2>' +
    field(
      "Une étape par ligne",
      '<textarea name="steps">' + esc(r.steps) + "</textarea>",
    ) +
    "</section>" +
    '<div class="recipe-actions">' +
    '<div class="nz-alert nz-alert-error" role="alert"></div>' +
    '<div class="nz-control-row">' +
    (edit.key ? button("deleteRecipe", "Supprimer la recette", edit.key) : "") +
    '<button class="nz-button nz-button-primary recipe-save" type="submit">Enregistrer la recette</button></div></div></form></div>'
  );
}
export function dishes(ctx) {
  const { state, modal, commit, ui, actions } = ctx;
  function line() {
    const container = document.querySelector("#lines");
    container.append(document.querySelector("#line").content.cloneNode(true));
    return container.lastElementChild;
  }
  return {
    line,
    removeLine: (_, el) => el.closest(".ingredient").remove(),
    async inlineFood(_, el) {
      const form = el.closest("form"),
        v = Object.fromEntries(new FormData(form));
      const f = {
        id: id(),
        name: v.newname.trim(),
        unit: v.newunit,
        aisle: v.newaisle,
        kcal: optional(v.newkcal),
      };
      // No re-render: the form may be a page whose typed values must survive.
      const data = structuredClone(state());
      data.foods.push(f);
      ui.record = await ctx.write(ui.key, ui.record, { data });
      const label = f.name;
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
        ...form.querySelectorAll(".combo"),
        ...(template?.content.querySelectorAll(".combo") ?? []),
      ])
        addOption(combo, f.id, label);
      const target = form.querySelector("#lines")
        ? line().querySelector(".combo")
        : form.querySelector(".combo");
      addOption(target, f.id, label, true);
      form.elements.newname.value = "";
      form.elements.newkcal.value = "";
      el.closest("details").open = false;
    },
    food(key) {
      const s = state(),
        f = key ? find(s.foods, key) : {};
      modal(
        "Ingrédient",
        foodFields(s, f) + (key ? button("deleteFood", "Supprimer", key) : ""),
        (v) =>
          commit((s) => {
            const item = {
              id: key || id(),
              name: v.name,
              unit: v.unit,
              aisle: v.aisle,
              kcal: optional(v.kcal),
            };
            if (key) Object.assign(find(s.foods, key), item);
            else s.foods.push(item);
          }),
      );
    },
    deleteFood: (key) =>
      ctx.remove(
        "Supprimer cet ingrédient ? Les ingrédients utilisés sont protégés.",
        (s) => {
          s.foods = s.foods.filter((f) => f.id !== key);
        },
      ),
    favorite: (key) =>
      commit((s) => {
        const r = find(s.recipes, key);
        r.fav = !r.fav;
      }),
    recipe(key) {
      const s = state(),
        r = find(s.recipes, key),
        count = ui.count || s.settings.people;
      const lines = scaled(r, count),
        energy = calories(s, lines);
      const ingredients = lines
        .map((l) => {
          const f = find(s.foods, l.food),
            have = available(s, f.id);
          return (
            "<li>" +
            esc(f.name) +
            " · <strong>" +
            qty(l.qty, f.unit) +
            "</strong><small>En stock · " +
            qty(have, f.unit) +
            " · manque " +
            qty(Math.max(0, l.qty - have), f.unit) +
            "</small></li>"
          );
        })
        .join("");
      const form = modal(
        r.name,
        photo(r) +
          "<p>Préparation · " +
          r.prep +
          " min &nbsp; Cuisson · " +
          r.time +
          " min</p>" +
          stepper("Portions", "count", count) +
          (s.settings.nutrition
            ? "<p>" +
              kcal(energy) +
              " au total · " +
              kcal(energy === null ? null : energy / count) +
              " par portion</p>"
            : "") +
          "<ul>" +
          ingredients +
          "</ul><ol>" +
          r.steps
            .split("\n")
            .filter(Boolean)
            .map((t) => "<li>" + esc(t) + "</li>")
            .join("") +
          '</ol><div class="sticky">' +
          primary("planRecipe", "Planifier", key) +
          button("cookRecipe", "Cuisiner maintenant", key) +
          small("editRecipe", "Pencil", key, "Modifier") +
          "</div>",
      );
      form.elements.count.onchange = (e) => {
        if (+e.target.value > 0) {
          ui.count = +e.target.value;
          ctx.render();
          actions.recipe(key);
        }
      };
    },
    editRecipe(key) {
      ui.recipeEdit = { key: key || null };
      actions.go(key ? "editer-recette/" + key : "editer-recette");
    },
    cancelRecipeEdit() {
      ui.recipeEdit = null;
      actions.go("recettes");
    },
    async saveRecipe(v, form) {
      const edit = ui.recipeEdit;
      requireThat(edit, "Modification de recette indisponible.");
      await commit((s) => {
        const existing = edit.key ? find(s.recipes, edit.key) : null;
        const recipe = {
          name: v.name,
          photo: existing?.photo ?? "",
          steps: v.steps,
          count: +v.count,
          prep: +v.prep,
          time: +v.time,
          lines: readLines(s, form),
        };
        if (existing) Object.assign(existing, recipe);
        else s.recipes.push({ ...recipe, id: id(), fav: false });
      });
      ui.recipeEdit = null;
      actions.go("recettes");
    },
    importRecipes() {
      const picker = document.createElement("input");
      picker.type = "file";
      picker.accept = ".json,application/json";
      picker.onchange = async () => {
        const file = picker.files[0];
        if (!file) return;
        ctx.toast("Import de « " + file.name + " » en cours…");
        try {
          requireThat(file.size <= MAX_IMPORT_BYTES, "Limite de 5 Mio.");
          let data;
          try {
            data = JSON.parse(await file.text());
          } catch {
            throw Error("Ce fichier n’est pas un JSON valide.");
          }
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
        } catch (error) {
          ctx.toast("Import impossible · " + error.message);
        }
      };
      picker.click();
    },
    async deleteRecipe(key) {
      if (!confirm("Supprimer la recette ? Les préparations sont conservées."))
        return;
      ui.recipeEdit = null;
      await commit((s) => {
        s.recipes = s.recipes.filter((r) => r.id !== key);
      });
      actions.go("recettes");
    },
    lot(key) {
      const s = state(),
        l = key ? find(s.lots, key) : {};
      const food = key
        ? "<h2>" +
          esc(find(s.foods, l.food).name) +
          " · " +
          find(s.foods, l.food).unit +
          "</h2>"
        : combo("Ingrédient", "food", foodOptions(s)) +
          "<details><summary>Créer un ingrédient</summary>" +
          foodFields(s, {}, "new") +
          button("inlineFood", "Créer et ajouter") +
          "</details>";
      modal(
        "Réserve",
        food +
          row(
            number("Quantité · vide si inconnue", "qty", l.qty, true),
            select("Mesure", "factor", [
              ["1", "Unité de base"],
              ["1000", "kg / L"],
            ]),
          ) +
          row(
            select("Emplacement", "place", s.settings.places, l.place),
            day("Date facultative", l.until || "", "until", true),
          ) +
          (key
            ? number("Quantité jetée à déduire (base)", "waste", 0) +
              button("deleteLot", "Marquer comme terminé", key)
            : ""),
        (v) =>
          commit((s) => {
            requireThat(
              !v.newname?.trim(),
              "Crée le nouvel ingrédient avant de continuer.",
            );
            const food = l.food || v.food,
              waste = Number(v.waste || 0);
            requireThat(
              !waste || v.qty !== "",
              "Indique la quantité initiale.",
            );
            const qty =
              v.qty === ""
                ? null
                : round(
                    measured(find(s.foods, food), +v.qty, +v.factor) - waste,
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
      );
    },
    deleteLot: (key) =>
      ctx.remove("Retirer cette réserve ?", (s) => {
        s.lots = s.lots.filter((l) => l.id !== key);
      }),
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
          ) +
          (free(s, b) ? button("planBatch", "Prévoir un repas", key) : ""),
        (v) =>
          commit((s) =>
            Object.assign(find(s.batches, key), {
              place: v.place,
              until: v.until,
              waste: round(b.waste + Number(v.waste)),
            }),
          ),
      );
    },
  };
}
