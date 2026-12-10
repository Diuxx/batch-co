import {
  dateKey,
  add,
  slots,
  find,
  free,
  mealsFor,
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
  combo,
  number,
  checkbox,
  button,
  primary,
  esc,
  optional,
  fmt,
  num,
} from "./components.js";
import { lineEditor, readLines } from "./dishes.js";
const parts = (total, mine) =>
  row(
    number("Total à servir", "total", total),
    number("Ma part", "mine", mine),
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
    if (form.elements.solo.checked) mine.value = total.value;
  };
  mine.oninput = () => {
    if (form.elements.solo.checked) total.value = mine.value;
  };
  form.elements.solo.onchange = total.oninput;
}
export function mealActions(ctx) {
  const { state, ui, modal, commit, actions } = ctx;
  function schedule(date, slot, choice, replace = "") {
    const s = state(),
      { people, mine } = s.settings;
    const [type, key] = choice.split("/");
    const recipe = type === "recipe" && find(s.recipes, key);
    const batch = type === "batch" && find(s.batches, key);
    const count = recipe ? ui.count || people : batch ? free(s, batch) : people;
    const total = Math.min(people, count);
    const extra = recipe
      ? number("Portions à préparer", "count", count) +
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
      when(date, slot) +
        custom +
        parts(total, Math.min(mine, total)) +
        extra,
      (v) =>
        commit((s) => {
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
            rest = free(s, b);
          requireThat(rest > 0, "Prévois plus de portions que tu en sers.");
          plan(
            s,
            tomorrow ? add(v.date, 1) : v.later,
            tomorrow ? "Midi" : v.laterSlot,
            b,
            rest,
            Math.min(rest, m.mine),
          );
        }, v.date),
      "Planifier",
    );
    if (recipe)
      form.elements.reuse.onchange = (e) =>
        (form.querySelector("#later").hidden =
          e.target.value !== "Choisir un créneau");
    linkSolo(form, people === 1 && total === 1);
  }
  function pick(date, slot, replace = "", includeCustom = true) {
    const s = state();
    const choices = s.batches
      .filter(
        (b) =>
          free(s, b) > 0 &&
          b.date <= date &&
          b.id !== (replace ? find(s.meals, replace).batch : ""),
      )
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
    choices.push(
      ...s.recipes.map((r) => ["recipe/" + r.id, "Recette · " + r.name]),
    );
    if (includeCustom) choices.push("Repas libre", "Repas à l’extérieur");
    if (!choices.length) {
      modal(
        slot + " · " + fmt(date),
        "<p>Aucune recette ou préparation disponible.</p>",
      );
      return;
    }
    modal(
      slot + " · " + fmt(date),
      combo("Choisir un repas", "choice", choices, [choices[0]].flat()[0]),
      (v) => schedule(date, slot, v.choice, replace),
      "Continuer",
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
  function prepare(recipe, m, combine) {
    const s = state(),
      b = m && find(s.batches, m.batch),
      dish = b || recipe;
    const count = b ? b.count : ui.count || s.settings.people;
    const fields =
      row(
        day("Préparé le", b?.date ?? dateKey()),
        number("Portions obtenues", "count", count),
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
    addFreeMeal: (key) => schedule(...key.split("/"), "Repas libre"),
    addOutsideMeal: (key) => schedule(...key.split("/"), "Repas à l’extérieur"),
    planBatch: (key) => schedule(ui.date, "Midi", "batch/" + key),
    planRecipe: (key) => schedule(ui.date, "Soir", "recipe/" + key),
    cookRecipe: (key) => prepare(find(state().recipes, key)),
    cook: (key) => prepare(null, find(state().meals, key), false),
    combined: (key) => prepare(null, find(state().meals, key), true),
    meal(key) {
      const s = state(),
        m = find(s.meals, key),
        b = m.batch && find(s.batches, m.batch);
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
            const factor = v.measure === "Grammes" ? b.count / b.grams : 1;
            if (!b) meal.kcal = optional(v.kcal);
            serve(s, meal, round(+v.total * factor), round(+v.mine * factor));
          }),
      );
      if (measure)
        form.elements.measure.onchange = (e) => {
          const grams = e.target.value === "Grammes";
          for (const field of ["total", "mine"])
            form.elements[field].value = round(
              +form.elements[field].value *
                (grams ? b.grams / b.count : b.count / b.grams),
            );
          form.querySelector("#shortcuts").hidden = grams;
        };
      linkSolo(form, s.settings.people === 1 && m.total === m.mine);
    },
    portion(value, el) {
      const { mine, total } = el.closest("form").elements;
      mine.value = value;
      mine.dispatchEvent(new Event("input"));
      if (+total.value < +value) total.value = value;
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
            ? number("Portions à préparer en tout", "count", b.count)
            : "") +
          "<p>" +
          esc(dependents(m)) +
          "</p>",
        (v) =>
          commit((s) => {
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
          !s.meals.some((m) => m.date === d && !m.done),
          "Confirme ou passe les repas encore prévus.",
        );
        requireThat(
          s.meals.some((m) => m.date === d && m.mine > 0),
          "Enregistre un repas avant de clôturer la journée.",
        );
        s.complete.push(d);
      }),
  };
}
