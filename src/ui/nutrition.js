import { nutrients, reference } from "../core/nutrition.js";
import { nutrientTotal } from "../core/model.js";
import { esc, kcal, num, number, optional } from "./components.js";

export const unitLabel = {
  g: "100 g",
  ml: "100 ml",
  unité: "1 unité",
  boîte: "1 boîte",
};

export function nutritionFields(food, prefix) {
  const ref = food.id && reference(food);
  const basis = unitLabel[food.unit] ?? "100 g, 100 ml, 1 unité ou 1 boîte";
  const source = ref
    ? `<small>Référence indicative ${esc(ref.source ?? "Ciqual 2025")} · ${esc(ref.label)} (n° ${esc(ref.code)})${food.unit === "g" ? "" : " · " + basis + " ≈ " + num(ref.grams) + " g"}</small>`
    : "";
  const fields = nutrients
    .map(([key, label, unit]) =>
      number(
        label + " (" + unit + ")",
        prefix + key,
        food.nutrients?.[key],
        true,
      ),
    )
    .join("");
  return (
    number("kcal pour " + basis, prefix + "kcal", food.kcal, true) +
    source +
    `<details class="nz-accordion"><summary>Valeurs nutritionnelles</summary>
      <div><p>Pour ${basis}. Laisse vide si la valeur est inconnue.</p>
      <div class="nutrient-fields">${fields}</div></div></details>`
  );
}

export function readNutrition(values, prefix = "") {
  const result = {};
  for (const [key] of nutrients) {
    const value = optional(values[prefix + key] ?? "");
    if (value !== null) result[key] = value;
  }
  return { kcal: optional(values[prefix + "kcal"] ?? ""), nutrients: result };
}

const formatAmount = new Intl.NumberFormat("fr-FR", {
  maximumFractionDigits: 2,
});

export function recipeNutrition(s, lines, count, expanded) {
  const energy = nutrientTotal(s, lines, "kcal");
  const rows = [["kcal", "Énergie", "kcal"], ...nutrients]
    .map(([key, label, unit]) => {
      const { total, missing } =
        key === "kcal" ? energy : nutrientTotal(s, lines, key);
      function cell(divisor) {
        if (total === null) return "—";
        const amount = total / divisor;
        return (
          (amount > 0 && amount < 0.01
            ? "&lt; 0,01"
            : formatAmount.format(amount)) + (missing ? "*" : "")
        );
      }
      return `<tr><th scope="row">${label} (${unit})</th><td class="nz-table-align-end">${cell(1)}</td><td class="nz-table-align-end">${cell(count)}</td></tr>`;
    })
    .join("");
  const summary = energy.missing
    ? "Calories à compléter"
    : kcal(energy.total) +
      " au total · " +
      kcal(energy.total / count) +
      " par portion";
  return `<p>${summary}</p>
    <details class="nz-accordion recipe-nutrition" ${expanded ? "open" : ""}>
      <summary>Valeurs nutritionnelles</summary>
      <div><small>Estimations avant cuisson. * Somme partielle, données manquantes. — Valeur inconnue.</small>
      <div class="nz-table-container"><table class="nz-table nz-table-compact">
        <thead><tr><th scope="col">Apports</th><th scope="col" class="nz-table-align-end">Plat</th><th scope="col" class="nz-table-align-end">Par portion</th></tr></thead>
        <tbody>${rows}</tbody>
      </table></div></div>
    </details>`;
}
