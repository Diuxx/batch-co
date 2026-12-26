import { summary, add, sum } from "../core/model.js";
import {
  dates,
  fmt,
  head,
  button,
  panel,
  segmented,
  selectField,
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
  const chart = (id, label, legend) =>
    label
      ? `<div class="trend-chart"><canvas id="${id}" role="img" aria-label="${esc(label)}"></canvas></div>
        <ul class="nz-legend">${legend.map(([style, text]) => `<li><span class="nz-dot ${style}"></span><span>${text}</span></li>`).join("")}</ul>`
      : empty("Aucune valeur sur la période.", "ChartLine");
  const average = valid.length
    ? `Moyenne · ${kcal(mean(valid.map((r) => r.info.actual)))} sur ${valid.length} jours complets`
    : "Aucune journée complète";
  const calories = nutrition
    ? panel(
        "Apports",
        `<p>${average}</p>${chart(
          "calorie-chart",
          calorieLabel && "Évolution des apports : " + calorieLabel,
          mode === "actual"
            ? [
                ["dot-accent", "Jour complet"],
                ["", "Jour incomplet"],
              ]
            : [
                ["dot-accent", "Au-dessus du repère"],
                ["nz-tone-1", "Sous le repère"],
              ],
        )}`,
        selectField(
          'id="metric" aria-label="Indicateur"',
          [
            ["actual", "Calories enregistrées"],
            ["target", "Écart à la cible"],
            ["maintenance", "Écart au maintien estimé"],
          ],
          mode,
        ),
        "nz-form-panel",
      )
    : "";
  const scale = weight
    ? panel(
        "Poids",
        (targetWeight ? `<p>Objectif · ${num(targetWeight)} kg</p>` : "") +
          chart(
            "weight-chart",
            weightLabel &&
              "Évolution du poids et moyenne sur sept jours : " + weightLabel,
            [
              ["nz-tone-3", "Pesées"],
              ["dot-accent", "Moyenne sur 7 jours"],
            ],
          ),
        button("weigh", icon("Scale") + " Pesée", ui.date),
      )
    : "";
  return (
    head(
      "Tendances",
      segmented(
        "Période",
        "span",
        [
          ["7", "7 jours"],
          ["30", "30 jours"],
          ["90", "90 jours"],
        ],
        String(ui.span),
        'id="span"',
      ) + dates(ui.date, false),
      "Période se terminant le " + fmt(ui.date),
    ) +
    (scale || calories
      ? '<div class="nz-panel-stack">' + scale + calories + "</div>"
      : "")
  );
}
