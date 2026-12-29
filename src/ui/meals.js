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
  logMeal,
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
  qty,
  count as counter,
  panel,
  rowList,
  search,
  chips,
  navItem,
} from "./components.js";
import { lineEditor, readLines } from "./dishes.js";
import { refreshStepper } from "./fields.js";
import { ask } from "./question.js";
import { filterItems, searchMatcher } from "./combobox.js";
import { recipeCover, loadCover } from "./photos.js";
import { dishSearchText, recipeEntries, recipeFilters } from "./catalog.js";

function mealChoices(
  s,
  { date, replace, eaten },
  filter = "",
  count,
  query = "",
) {
  const replacedBatch = s.meals.find((m) => m.id === replace)?.batch;
  const custom =
    !filter && !eaten
      ? [
          ["Repas libre", "Repas libre"],
          ["Repas à l’extérieur", "Repas à l’extérieur"],
        ]
      : [];
  const matchesQuery = searchMatcher(query);
  const batches = (filter || eaten ? [] : s.batches)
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
    recipes = recipes.toSorted(
      (a, b) =>
        Number(!!b.fav) - Number(!!a.fav) || a.name.localeCompare(b.name, "fr"),
    );
  return [
    filterItems(custom, query),
    batches,
    recipes.map((r) => ["recipe/" + r.id, r.name, r.fav]),
  ];
}

function mealChoiceRow([value, label, favourite]) {
  const [type, id] = value.split("/");
  const cover = type === "recipe" ? recipeCover({ id, name: label }) : "";
  const heart = favourite
    ? `<span role="img" aria-label="Favori">${icon("HeartFilled")}</span>`
    : "";
  return `<li>${button(
    "selectMeal",
    `${cover}<span class="nz-row-copy"><strong>${esc(label)}</strong></span>${heart}${icon("ChevronRight")}`,
    value,
    "item",
  )}</li>`;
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
      return panel(
        ["Autres repas", "Préparations disponibles", "Recettes"][i],
        entries.length
          ? rowList(entries.map(mealChoiceRow))
          : empty("Aucune recette trouvée.", "BookOpen"),
        counter(entries.length),
      );
    })
    .join("");
  return (
    button(
      "cancelMealSelection",
      icon("ChevronLeft") + " Retour",
      "",
      "plain back",
    ) +
    (selection.eaten
      ? head(
          "Qu’as-tu mangé ?",
          "",
          "Choisis la recette la plus proche. Tu pourras ensuite ajuster ses ingrédients.",
        )
      : head(
          "Choisir un repas",
          "",
          selection.slot + " · " + fmt(selection.date),
        )) +
    `<div class="catalog-filters">${search("Repas ou ingrédient", ui.query)}${chips("filter", "Filtrer les recettes", recipeFilters, ui.filter)}</div>` +
    `<div id="results" class="nz-panel-stack">${results}</div>`
  );
}
const parts = (total, mine, label = "Total à servir") =>
  row(
    stepper(label, "total", total),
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

// Quantities follow the servings. Each row keeps its exact amount per serving,
// so that going back to the first value does not accumulate rounding errors.
function linkQuantities(form) {
  const { total } = form.elements;
  let servings = +total.value;
  const refresh = () => {
    const next = +total.value;
    if (!(next > 0) || next === servings) return;
    for (const input of form.querySelectorAll("#lines [name=qty]")) {
      if (input.value === "") continue;
      let share = Number(input.dataset.share);
      if (round(share * servings) !== +input.value)
        share = +input.value / servings;
      input.dataset.share = share;
      input.value = round(share * next);
    }
    servings = next;
  };
  form.addEventListener("input", refresh);
  form.addEventListener("change", refresh);
}

// Usual slot at the current time, or the evening for a past day.
function eatenSlot(date, now = new Date()) {
  const hour = now.getHours();
  if (date !== dateKey(now) || hour >= 18) return "Soir";
  if (hour < 11) return "Matin";
  return hour < 15 ? "Midi" : "Collation";
}

const hasExtraPortions = ({ count, total }) => +count > +total;

// The reuse choice only makes sense when more is prepared than served.
function linkExtraPortions(form) {
  const { count, total, reuse } = form.elements;
  const refresh = () => {
    const extra = hasExtraPortions({ count: count.value, total: total.value });
    form.querySelector("#extra-portions").hidden = !extra;
    form.querySelector("#later").hidden =
      !extra || reuse.value !== "Choisir un créneau";
  };
  form.addEventListener("input", refresh);
  form.addEventListener("change", refresh);
  refresh();
}

// Anses reports that less than three days is often recommended for cooked dishes.
const fridgeDays = 2;

// Portions picked in the open recipe apply to that recipe only.
const chosenPortions = (el) =>
  Number(el.closest("dialog").querySelector("form").elements.count.value);

export function mealActions(ctx) {
  const { state, ui, modal, commit, actions } = ctx;
  function schedule(
    date,
    slot,
    choice,
    replace = "",
    origin = "",
    portions = 0,
  ) {
    const s = state(),
      { people, mine } = s.settings;
    const [type, key] = choice.split("/");
    const recipe = type === "recipe" && find(s.recipes, key);
    const batch = type === "batch" && find(s.batches, key);
    const count = recipe ? portions || people : batch ? free(s, batch) : people;
    const total = Math.min(people, count);
    const extra = recipe
      ? stepper("Portions à préparer", "count", count) +
        '<div hidden id="extra-portions">' +
        select("Portions supplémentaires", "reuse", [
          "Garder en réserve",
          "Demain midi",
          "Choisir un créneau",
        ]) +
        '</div><div hidden id="later">' +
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
          if (
            !recipe ||
            !hasExtraPortions(v) ||
            v.reuse === "Garder en réserve"
          )
            return;
          const tomorrow = v.reuse === "Demain midi",
            rest = free(s, b, v.date);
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
    linkSolo(form, people === 1 && total === 1);
    if (recipe) linkExtraPortions(form);
  }
  function logEaten({ date, slot, origin }, recipe) {
    const s = state(),
      { people, mine } = s.settings;
    const form = modal(
      "J’ai mangé…",
      input("Nom du plat", "name", recipe.name) +
        when(date, slot) +
        parts(people, mine, "Total servi") +
        "<h3>Ingrédients pour le total servi</h3><p>Ajoute, retire ou corrige : la recette d’origine ne change pas. Les quantités connues dans tes réserves seront déduites.</p>" +
        lineEditor(s, scaled(recipe, people)),
      async (v, form) => {
        await commit(
          (s) =>
            logMeal(s, recipe, {
              date: v.date,
              slot: v.slot,
              name: v.name,
              lines: readLines(s, form),
              total: +v.total,
              mine: +v.mine,
            }),
          v.date,
        );
        ui.mealSelection = null;
        actions.go(origin);
      },
      "Enregistrer le repas",
    );
    form.elements.date.max = dateKey();
    linkSolo(form, people === 1 && mine === 1);
    linkQuantities(form);
  }
  function pick(date, slot, replace = "", eaten = false) {
    ui.mealSelection = {
      date,
      slot,
      replace,
      origin: ctx.current(),
      eaten,
    };
    ui.query = "";
    ui.filter = "";
    const { origin, ...rest } = ui.mealSelection;
    actions.go(
      "choisir-repas/" +
        [
          rest.date,
          rest.slot,
          rest.replace,
          origin,
          ...(eaten ? ["mange"] : []),
        ]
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
      ) +
      `<div class="until-field">${day("À consommer jusqu’au · facultatif", "", "until", true)}${button("suggestUntil", `${fridgeDays} jours au frigo`)}</div>`;
    const form = modal(
      dish.name,
      fields +
        "<h3>Ingrédients réellement utilisés</h3><p>Modifier le rendement ne change pas ces quantités.</p>" +
        lineEditor(s, b ? b.lines : scaled(recipe, count)) +
        checkbox(
          "J’ai utilisé les compléments absents du stock ou de quantité inconnue",
          "missing",
        ) +
        (combine ? parts(m.total, m.mine) : ""),
      (v, form) => {
        requireThat(
          !v.until || v.until >= v.date,
          "La date limite précède la préparation.",
        );
        return commit((s) => {
          const current = b
            ? find(s.batches, b.id)
            : newBatch(s, recipe, v.date, +v.count);
          Object.assign(current, {
            date: v.date,
            count: +v.count,
            place: v.place,
            until: v.until,
            grams: optional(v.grams),
            lines: readLines(s, form),
          });
          cook(s, current, !!v.missing);
          if (combine) serve(s, find(s.meals, m.id), +v.total, +v.mine);
        });
      },
      combine ? "Cuisiné et servi" : "Confirmer la préparation",
    );
    if (combine) linkSolo(form, s.settings.people === 1 && m.total === m.mine);
  }
  return {
    addMeal: (key) => pick(...key.split("/")),
    logMeal: (date) => pick(date, eatenSlot(date), "", true),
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
      if (selection.eaten) {
        logEaten(selection, find(state().recipes, choice.split("/")[1]));
        return;
      }
      schedule(
        selection.date,
        selection.slot,
        choice,
        selection.replace,
        selection.origin,
      );
    },
    planBatch: (key) => schedule(ui.date, "Midi", "batch/" + key),
    planRecipe: (key, el) =>
      schedule(ui.date, "Soir", "recipe/" + key, "", "", chosenPortions(el)),
    cookRecipe: (key, el) =>
      prepare(find(state().recipes, key), null, false, chosenPortions(el)),
    suggestUntil(_, el) {
      const { date, until } = el.closest("form").elements;
      requireThat(date.value, "Indique d’abord la date de préparation.");
      until.value = add(date.value, fridgeDays);
      until.dispatchEvent(new Event("change", { bubbles: true }));
    },
    cook: (key) => prepare(null, find(state().meals, key), false),
    combined: (key) => prepare(null, find(state().meals, key), true),
    meal(key) {
      const s = state(),
        m = find(s.meals, key),
        b = m.batch && find(s.batches, m.batch);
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
      const date = fmt(m.date, {
        weekday: "long",
        day: "numeric",
        month: "short",
      });
      const heading = `<span class="modal-heading">${cover}<span class="nz-row-copy"><small>${esc(date)} · ${esc(slot)}</small>${esc(m.name)}<small>${qty(m.total, "portion")} · ma part ${num(m.mine)}</small></span></span>`;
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
      const links = [
        recipe &&
          navItem("recipe", "BookOpen", "Voir la recette actuelle", recipe.id),
        navItem(
          "move",
          "CalendarDays",
          "Modifier le créneau" + (m.done ? "" : " ou les portions"),
          key,
        ),
        !m.done && navItem("replace", "ArrowLeftRight", "Remplacer", key),
        navItem(
          "removeMeal",
          "CircleMinus",
          m.done
            ? "Annuler le service et retirer"
            : "Passer ou retirer le repas",
          key,
          true,
        ),
      ];
      const form = modal(
        m.name,
        `<div class="modal-primary">${main}</div><div class="nz-nav-list">${links.filter(Boolean).join("")}</div>`,
        undefined,
        undefined,
        undefined,
        { heading },
      );
      const photo = form.parentElement.querySelector("h2 [data-cover]");
      if (photo)
        loadCover(photo, ui.key).catch(() => ctx.toast("Photo indisponible."));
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
          '<div id="shortcuts" class="nz-control-row" role="group" aria-label="Ma part">' +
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
    async replace(key) {
      const m = find(state().meals, key);
      const shared = dependents(m).trim();
      if (!shared || (await ask("Remplacer ce repas ?", shared, "Remplacer")))
        pick(m.date, m.slot, key);
    },
    removeMeal(key) {
      const m = find(state().meals, key);
      return ctx.remove(
        m.done ? "Annuler le service ?" : "Retirer ce repas ?",
        (m.done
          ? "Les portions éventuelles seront restituées."
          : "Le créneau sera libéré.") + dependents(m),
        "Retirer",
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
