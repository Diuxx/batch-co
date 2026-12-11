import { summary, add, sum } from "../core/model.js";
import {
  dates,
  fmt,
  head,
  button,
  options,
  num,
  kcal,
  empty,
  icon,
  esc,
} from "./components.js";
const mean = (values) => (values.length ? sum(values) / values.length : null);
export function weightSeries(weights, endDate, span) {
  return Array.from({ length: span }, (_, i) => {
    const date = add(endDate, i - span + 1);
    const start = add(date, -6);
    return {
      date,
      kg: weights.find((weight) => weight.date === date)?.kg ?? null,
      average: mean(
        weights
          .filter((weight) => weight.date >= start && weight.date <= date)
          .map((weight) => weight.kg),
      ),
    };
  });
}
export function calorieSeries(s, endDate, span, mode) {
  return Array.from({ length: span }, (_, i) => {
    const date = add(endDate, i - span + 1);
    const info = summary(s, date);
    const logged = s.meals.some((m) => m.date === date && m.done);
    const amount =
      mode === "actual"
        ? logged
          ? info.actual
          : null
        : info.valid && info.goals[mode]
          ? info.actual - info.goals[mode]
          : null;
    return { date, info, amount, logged };
  });
}
export function trends(s, ui) {
  const { weight, nutrition, targetWeight } = s.settings;
  const mode = ui.metric;
  const rows = calorieSeries(s, ui.date, ui.span, mode);
  const weights = weightSeries(s.weights, ui.date, ui.span);
  const valid = rows.filter((r) => r.info.valid);
  const calorieLabel = rows
    .filter((r) => r.amount != null)
    .map(
      (r) =>
        fmt(r.date) +
        " : " +
        kcal(r.amount) +
        (r.info.valid ? "" : " incomplet"),
    )
    .join(" ; ");
  const weightLabel = weights
    .filter((r) => r.kg != null || r.average != null)
    .map((r) =>
      [
        fmt(r.date),
        r.kg != null ? "pesée " + num(r.kg) + " kg" : "",
        r.average != null ? "moyenne " + num(r.average) + " kg" : "",
      ]
        .filter(Boolean)
        .join(" : "),
    )
    .join(" ; ");
  const calories = nutrition
    ? `<section class="nz-panel nz-panel-compact"><div class="between nz-form-panel"><h2>Apports</h2><select id="metric" aria-label="Indicateur">${options(
        [
          ["actual", "Calories enregistrées"],
          ["target", "Écart à la cible"],
          ["maintenance", "Écart au maintien estimé"],
        ],
        mode,
      )}</select></div><p>${valid.length ? "Moyenne · " + kcal(mean(valid.map((r) => r.info.actual))) + " sur " + valid.length + " jours complets" : "Aucune journée complète"}</p><small>Gris · incomplet. Écarts sur jours complets avec repère uniquement. Vert · sous le repère.</small>${calorieLabel ? `<div class="trend-chart"><canvas id="calorie-chart" role="img" aria-label="${esc("Évolution des apports : " + calorieLabel)}"></canvas></div>` : empty("Aucune valeur sur la période.")}</section>`
    : "";
  const scale = weight
    ? `<section class="nz-panel nz-panel-compact"><div class="between"><h2>Poids</h2>${button("weigh", icon("Scale") + " Pesée", ui.date)}</div><p>Points · pesées &nbsp; Courbe · moyenne sur 7 jours ${targetWeight ? " · objectif " + num(targetWeight) + " kg" : ""}</p>${weightLabel ? `<div class="trend-chart"><canvas id="weight-chart" role="img" aria-label="${esc("Évolution du poids et moyenne sur sept jours : " + weightLabel)}"></canvas></div>` : empty("Aucune valeur sur la période.")}</section>`
    : "";
  return (
    head(
      "Tendances",
      '<select id="span" aria-label="Période">' +
        options(
          [
            ["7", "7 jours"],
            ["30", "30 jours"],
            ["90", "3 mois · 90 jours"],
          ],
          String(ui.span),
        ) +
        "</select>" +
        dates(ui.date, false),
      "Période se terminant le " + fmt(ui.date),
    ) +
    (scale || calories
      ? '<div class="nz-panel-stack">' + scale + calories + "</div>"
      : "")
  );
}
