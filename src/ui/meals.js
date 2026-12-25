import {
  dateKey,
  add,
  slots,
  find,
  free,
  mealsFor,
  preparationDate,
  isPending,
  expired,
  newBatch,
  plan,
  cook,
  serve,
  removeMeal,
  reopen,
  requireThat,
  round,
  scaled,
} from "../core/model.js";
import {
  row,
  when,
  day,
  input,
  select,
  number,
  stepper,
  checkbox,
  button,
  primary,
  esc,
  optional,
  fmt,
  num,
  head,
  icon,
  dishIcon,
  empty,
  options,
} from "./components.js";
import { lineEditor, readLines } from "./dishes.js";
import { refreshStepper } from "./fields.js";
import { filterItems, searchMatcher } from "./combobox.js";
import { recipeCover, loadCover } from "./photos.js";
import { dishSearchText, recipeEntries, recipeFilters } from "./catalog.js";

function mealChoices(
  s,
  { date, replace, includeCustom },
  filter = "",
  count,
  query = "",
) {
  const replacedBatch = s.meals.find((m) => m.id === replace)?.batch;
  const custom =
    includeCustom && !filter
      ? [
          ["Repas libre", "Repas libre"],
          ["Repas à l’extérieur", "Repas à l’extérieur"],
        ]
      : [];
  const matchesQuery = searchMatcher(query);
  const batches = (filter ? [] : s.batches)
    .filter((b) => {
      const start = preparationDate(s, b);
      return (
        start &&
        start <= date &&
        !expired(b, date) &&
        b.id !== replacedBatch &&
        free(s, b) > 0
      );
    })
    .filter((b) => !query || matchesQuery(dishSearchText(s, b)))
    .sort((a, b) => Number(b.ready) - Number(a.ready))
    .map((b) => [
      "batch/" + b.id,
      (b.ready ? "Prêt" : "Prévu") +
        " · " +
        b.name +
        " · " +
        num(free(s, b)) +
        " portions",
    ]);
  let recipes = recipeEntries(s, filter, count, query).map(({ r }) => r);
  if (filter !== "suggest")
    recipes = recipes.toSorted((a, b) => a.name.localeCompare(b.name, "fr"));
  return [
    filterItems(custom, query),
    batches,
    recipes.map((r) => ["recipe/" + r.id, r.name]),
  ];
}

function mealChoiceRow([value, label]) {
  const [type, id] = value.split("/");
  const cover = type === "recipe" ? recipeCover({ id, name: label }) : "";
  return button(
    "selectMeal",
    `${cover}<span class="nz-row-copy"><strong>${esc(label)}</strong></span>${icon("ChevronRight")}`,
    value,
    "plain nz-list-row nz-list-row-detail food-row",
  );
}

export function mealSelection(s, ui) {
  const selection = ui.mealSelection;
  if (!selection)
    return (
      head("Choisir un repas") +
      empty("Retourne au planning pour choisir un repas.") +
      button("go", "Ma semaine", "semaine")
    );
  const groups = mealChoices(
    s,
    selection,
    ui.filter,
    s.settings.people,
    ui.query,
  );
  const results = groups
    .map((entries, i) => {
      if (!entries.length && i !== 2) return "";
      const rows = entries.map(mealChoiceRow).join("");
      return `<section class="food-group"><h2>${["Autres repas", "Préparations disponibles", "Recettes"][i]}</h2>${rows || empty("Aucune recette trouvée.")}</section>`;
    })
    .join("");
  return (
    `<div class="food-page">${button("cancelMealSelection", icon("ChevronLeft") + " Retour", "", "plain")}` +
    head("Choisir un repas", "", selection.slot + " · " + fmt(selection.date)) +
    `<div class="filters nz-view-toolbar nz-form-panel"><input id="query" type="search" aria-label="Rechercher un repas" placeholder="Repas ou ingrédient" autocomplete="off" value="${esc(ui.query)}"><select id="filter" aria-label="Filtrer les recettes">${options([["", "Tous les repas"], ...recipeFilters.slice(1)], ui.filter)}</select></div>` +
    `<div id="results">${results}</div></div>`
  );
}
const parts = (total, mine) =>
  row(
    stepper("Total à servir", "total", total),
    stepper("Ma part", "mine", mine, { min: 0 }),
  );
function linkSolo(form, solo) {
  if (!solo) return;
  const { total, mine } = form.elements;
  total
    .closest(".fields")
    .insertAdjacentHTML(
      "afterend",
      checkbox("Je mange seul · lier les quantités", "solo", true),
    );
  total.oninput = () => {
    if (form.elements.solo.checked) {
      mine.value = total.value;
      refreshStepper(mine);
    }
  };
  mine.oninput = () => {
    if (form.elements.solo.checked) {
      total.value = mine.value;
      refreshStepper(total);
    }
  };
  form.elements.solo.onchange = total.oninput;
}

function mealDetailRow(action, symbol, label, key, destructive = false) {
  return button(
    action,
    icon(symbol) + "<span>" + label + "</span>" + icon("ChevronRight"),
    key,
    "plain nz-list-row meal-detail-row" + (destructive ? " destructive" : ""),
  );
}

// Portions picked in the open recipe apply to that recipe only.
const chosenPortions = (el) => Number(el.closest("form").elements.count.value);

export function mealActions(ctx) {
  const { state, ui, modal, commit, actions } = ctx;
  function schedule(date, slot, choice, replace = "", origin = "", portions = 0) {
    const s = state(),
      { people, mine } = s.settings;
    const [type, key] = choice.split("/");
    const recipe = type === "recipe" && find(s.recipes, key);
    const batch = type === "batch" && find(s.batches, key);
    const count = recipe ? portions || people : batch ? free(s, batch) : people;
    const total = Math.min(people, count);
    const extra = recipe
      ? stepper("Portions à préparer", "count", count) +
        select("Portions supplémentaires", "reuse", [
          "Garder en réserve",
          "Demain midi",
          "Choisir un créneau",
        ]) +
        '<div hidden id="later">' +
        row(
          day("Autre jour", add(date, 1), "later"),
          select("Créneau", "laterSlot", slots, "Midi"),
        ) +
        "</div>"
      : "";
    const title = (recipe || batch)?.name || type;
    const custom =
      !recipe && !batch
        ? input("Nom", "name", type === "Repas à l’extérieur" ? type : "") +
          number("kcal par portion · facultatif", "kcal", "", true)
        : "";
    const form = modal(
      title,
      when(date, slot) + custom + parts(total, Math.min(mine, total)) + extra,
      async (v) => {
        await commit((s) => {
          requireThat(
            !batch || !expired(batch, v.date),
            "Date du plat dépassée.",
          );
          if (replace) removeMeal(s, find(s.meals, replace));
          const b = recipe
            ? newBatch(s, recipe, v.date, +v.count)
            : batch
              ? find(s.batches, key)
              : null;
          const m = plan(
            s,
            v.date,
            v.slot,
            b,
            +v.total,
            +v.mine,
            v.name,
            custom ? optional(v.kcal) : null,
          );
          if (!recipe || v.reuse === "Garder en réserve") return;
          const tomorrow = v.reuse === "Demain midi",
            rest = free(s, b, v.date);
          requireThat(rest > 0, "Prévois plus de portions que tu en sers.");
          plan(
            s,
            tomorrow ? add(v.date, 1) : v.later,
            tomorrow ? "Midi" : v.laterSlot,
            b,
            rest,
            Math.min(rest, m.mine),
          );
        }, v.date);
        if (origin) {
          ui.mealSelection = null;
          actions.go(origin);
        }
      },
      "Planifier",
    );
    if (recipe)
      form.elements.reuse.onchange = (e) =>
        (form.querySelector("#later").hidden =
          e.target.value !== "Choisir un créneau");
    linkSolo(form, people === 1 && total === 1);
  }
  function pick(date, slot, replace = "", includeCustom = true) {
    ui.mealSelection = {
      date,
      slot,
      replace,
      includeCustom,
      origin: ctx.current(),
    };
    ui.query = "";
    ui.filter = "";
    const { origin, ...rest } = ui.mealSelection;
    actions.go(
      "choisir-repas/" +
        [rest.date, rest.slot, rest.replace, rest.includeCustom ? 1 : 0, origin]
          .map((part) => encodeURIComponent(part ?? ""))
          .join("/"),
    );
  }
  function dependents(m) {
    if (!m.batch) return "";
    const b = find(state().batches, m.batch);
    if (b.ready) return "";
    const others = mealsFor(state(), b).filter((x) => x !== m);
    return others.length
      ? " Préparation partagée avec " +
          others.map((x) => fmt(x.date) + " " + x.slot).join(", ") +
          ". Elle suivra le premier créneau restant."
      : "";
  }
  function prepare(recipe, m, combine, portions = 0) {
    const s = state(),
      b = m && find(s.batches, m.batch),
      dish = b || recipe;
    const count = b ? b.count : portions || s.settings.people;
    const today = dateKey();
    const preparedOn = !b
      ? today
      : m.date < today
        ? m.date
        : preparationDate(s, b, today);
    const fields =
      row(
        day("Préparé le", preparedOn),
        stepper("Portions obtenues", "count", count),
      ) +
      row(
        number("Poids final en g · facultatif", "grams", "", true),
        select("Emplacement", "place", s.settings.places),
      );
    const form = modal(
      dish.name,
      fields +
        "<h2>Ingrédients réellement utilisés</h2><p>Modifier le rendement ne change pas ces quantités.</p>" +
        lineEditor(s, b ? b.lines : scaled(recipe, count)) +
        checkbox(
          "J’ai utilisé les compléments absents du stock ou de quantité inconnue",
          "missing",
        ) +
        (combine ? parts(m.total, m.mine) : ""),
      (v, form) =>
        commit((s) => {
          const current = b
            ? find(s.batches, b.id)
            : newBatch(s, recipe, v.date, +v.count);
          Object.assign(current, {
            date: v.date,
            count: +v.count,
            place: v.place,
            grams: optional(v.grams),
            lines: readLines(s, form),
          });
          cook(s, current, !!v.missing);
          if (combine) serve(s, find(s.meals, m.id), +v.total, +v.mine);
        }),
      combine ? "Cuisiné et servi" : "Confirmer la préparation",
    );
    if (combine) linkSolo(form, s.settings.people === 1 && m.total === m.mine);
  }
  return {
    addMeal: (key) => pick(...key.split("/")),
    addDayMeal: (key) => pick(...key.split("/"), "", false),
    cancelMealSelection() {
      const origin = ui.mealSelection?.origin ?? "semaine";
      ui.mealSelection = null;
      actions.go(origin);
    },
    selectMeal(choice) {
      const selection = ui.mealSelection;
      requireThat(selection, "Sélection de repas indisponible.");
      requireThat(
        mealChoices(state(), selection)
          .flat()
          .some(([value]) => value === choice),
        "Ce repas n’est plus disponible.",
      );
      schedule(
        selection.date,
        selection.slot,
        choice,
        selection.replace,
        selection.origin,
      );
    },
    addFreeMeal: (key) => schedule(...key.split("/"), "Repas libre"),
    addOutsideMeal: (key) => schedule(...key.split("/"), "Repas à l’extérieur"),
    planBatch: (key) => schedule(ui.date, "Midi", "batch/" + key),
    planRecipe: (key, el) =>
      schedule(ui.date, "Soir", "recipe/" + key, "", "", chosenPortions(el)),
    cookRecipe: (key, el) =>
      prepare(find(state().recipes, key), null, false, chosenPortions(el)),
    cook: (key) => prepare(null, find(state().meals, key), false),
    combined: (key) => prepare(null, find(state().meals, key), true),
    meal(key) {
      const s = state(),
        m = find(s.meals, key),
        b = m.batch && find(s.batches, m.batch);
      if (ctx.current() === "jour") {
        const recipe = b && s.recipes.find((r) => r.id === b.recipe);
        const cover = b
          ? recipeCover(recipe ?? { id: b.recipe, name: b.name })
          : dishIcon(null);
        const slot = {
          Matin: "Petit-déjeuner",
          Midi: "Déjeuner",
          Soir: "Dîner",
          Collation: "Collation",
        }[m.slot];
        const heading =
          '<span class="meal-detail-heading">' +
          cover +
          '<span class="meal-detail-heading-text"><span class="meal-detail-date">' +
          esc(fmt(m.date, { weekday: "long", day: "numeric", month: "short" })) +
          " · " +
          esc(slot) +
          '</span><span class="meal-detail-title">' +
          esc(m.name) +
          '</span><span class="meal-detail-portions">' +
          num(m.total) +
          " portions · ma part " +
          num(m.mine) +
          "</span></span></span>";
        const main =
          b && !b.ready
            ? primary("combined", icon("Utensils") + " Cuisiné et servi", key) +
              button("cook", icon("CookingPot") + " Cuisiner seulement", key)
            : primary(
                "serve",
                icon("Utensils") +
                  (m.done ? " Corriger la portion" : " Confirmer ma portion"),
                key,
              );
        const body =
          '<div class="meal-detail-actions"><div class="meal-detail-primary">' +
          main +
          '</div><div class="meal-detail-links">' +
          (recipe
            ? mealDetailRow(
                "recipe",
                "BookOpen",
                "Voir la recette actuelle",
                recipe.id,
              )
            : "") +
          mealDetailRow(
            "move",
            "CalendarDays",
            "Modifier le créneau" + (!m.done ? " ou les portions" : ""),
            key,
          ) +
          (!m.done
            ? mealDetailRow("replace", "ArrowLeftRight", "Remplacer", key)
            : "") +
          mealDetailRow(
            "removeMeal",
            "CircleMinus",
            m.done
              ? "Annuler le service et retirer"
              : "Passer ou retirer le repas",
            key,
            true,
          ) +
          "</div></div>";
        const form = modal(
          m.name,
          body,
          undefined,
          undefined,
          undefined,
          heading,
        );
        const photo = form.parentElement.querySelector(
          "[slot=label] [data-cover]",
        );
        if (photo)
          loadCover(photo, ui.key).catch(() => ctx.toast("Photo indisponible."));
        return;
      }
      const main =
        b && !b.ready
          ? primary("combined", "Cuisiné et servi", key) +
            button("cook", "Cuisiner seulement", key)
          : primary(
              "serve",
              m.done ? "Corriger la portion" : "Confirmer ma portion",
              key,
            );
      modal(
        m.name,
        "<p>" +
          fmt(m.date) +
          " · " +
          m.slot +
          " · " +
          num(m.total) +
          " portions · ma part " +
          num(m.mine) +
          '</p><div class="stack">' +
          main +
          (b && s.recipes.some((r) => r.id === b.recipe)
            ? button("recipe", "Voir la recette actuelle", b.recipe)
            : "") +
          button(
            "move",
            "Modifier le créneau" + (!m.done ? " ou les portions" : ""),
            key,
          ) +
          (!m.done ? button("replace", "Remplacer", key) : "") +
          button(
            "removeMeal",
            m.done
              ? "Annuler le service et retirer"
              : "Passer ou retirer le repas",
            key,
          ) +
          "</div>",
      );
    },
    serve(key) {
      const s = state(),
        m = find(s.meals, key),
        b = m.batch && find(s.batches, m.batch);
      const measure = b?.grams
        ? select("Mesure", "measure", ["Portions", "Grammes"])
        : "";
      const form = modal(
        m.name,
        measure +
          parts(m.total, m.mine) +
          '<div id="shortcuts">' +
          [0.5, 1, 1.5].map((n) => button("portion", num(n), n)).join("") +
          "</div>" +
          (!b
            ? number("kcal par portion · facultatif", "kcal", m.kcal, true)
            : ""),
        (v) =>
          commit((s) => {
            const meal = find(s.meals, key);
            requireThat(
              !b || m.done || !expired(b, m.date),
              "Date du plat dépassée. Vérifie tes réserves.",
            );
            const factor = v.measure === "Grammes" ? b.count / b.grams : 1;
            if (!b) meal.kcal = optional(v.kcal);
            serve(s, meal, round(+v.total * factor), round(+v.mine * factor));
          }),
      );
      if (measure)
        form.elements.measure.onchange = (e) => {
          const grams = e.target.value === "Grammes";
          for (const field of ["total", "mine"]) {
            const input = form.elements[field];
            input.dataset.step = grams ? "1" : "0.5";
            input.value = round(
              +input.value * (grams ? b.grams / b.count : b.count / b.grams),
            );
            refreshStepper(input);
          }
          form.querySelector("#shortcuts").hidden = grams;
        };
      linkSolo(form, s.settings.people === 1 && m.total === m.mine);
    },
    portion(value, el) {
      const { mine, total } = el.closest("form").elements;
      mine.value = value;
      mine.dispatchEvent(new Event("input"));
      if (+total.value < +value) total.value = value;
      refreshStepper(total);
    },
    move(key) {
      const m = find(state().meals, key),
        b = m.batch && find(state().batches, m.batch);
      const adjust = b && !b.ready;
      modal(
        m.name,
        when(m.date, m.slot) +
          (m.done ? "" : parts(m.total, m.mine)) +
          (adjust
            ? stepper("Portions à préparer en tout", "count", b.count)
            : "") +
          "<p>" +
          esc(dependents(m)) +
          "</p>",
        (v) =>
          commit((s) => {
            requireThat(
              !b?.ready || m.done || !expired(b, v.date),
              "Date du plat dépassée.",
            );
            const current = find(s.meals, key);
            reopen(s, m.date);
            reopen(s, v.date);
            Object.assign(current, { date: v.date, slot: v.slot });
            if (!m.done)
              Object.assign(current, { total: +v.total, mine: +v.mine });
            if (adjust)
              Object.assign(find(s.batches, b.id), {
                lines: scaled(b, +v.count),
                count: +v.count,
                date: mealsFor(s, b)
                  .map((x) => x.date)
                  .sort()[0],
              });
          }, v.date),
      );
    },
    replace(key) {
      const m = find(state().meals, key);
      if (!dependents(m) || confirm("Remplacer ce repas ?" + dependents(m)))
        pick(m.date, m.slot, key);
    },
    removeMeal(key) {
      const m = find(state().meals, key);
      return ctx.remove(
        (m.done
          ? "Annuler le service et restituer les portions éventuelles ?"
          : "Retirer ce repas ?") + dependents(m),
        (s) => removeMeal(s, find(s.meals, key)),
      );
    },
    complete: () =>
      commit((s) => {
        const d = ui.date;
        if (s.complete.includes(d)) {
          reopen(s, d);
          return;
        }
        requireThat(
          !s.meals.some((m) => m.date === d && isPending(m)),
          "Confirme ou passe les repas encore prévus.",
        );
        requireThat(
          s.meals.some((m) => m.date === d && m.done && m.mine > 0),
          "Enregistre un repas avant de clôturer la journée.",
        );
        s.complete.push(d);
      }),
  };
}
