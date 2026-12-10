import { summary, add, sum, dateKey } from "../core/model.js";
import {
  dates,
  fmt,
  head,
  button,
  primary,
  small,
  options,
  num,
  kcal,
  empty,
  icon,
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
function plotCalories(rows) {
  const values = rows
    .map((r) => r.amount)
    .filter((v) => v != null);
  if (!values.length) return empty("Aucune valeur sur la période.");
  const low = Math.min(...values, 0),
    high = Math.max(...values, 0);
  const y = (v) => (high === low ? 80 : 145 - (130 * (v - low)) / (high - low));
  const width = 880 / rows.length,
    x = (i) => 10 + width * (i + 0.5);
  const shapes = rows
    .map((r, i) => {
      const px = x(i);
      let shape = "";
      if (r.amount != null)
        shape = `<rect x="${px - width * 0.32}" width="${width * 0.64}" y="${Math.min(y(0), y(r.amount))}" height="${Math.max(2, Math.abs(y(0) - y(r.amount)))}" style="fill:${!r.info.valid ? "var(--color-text-secondary)" : r.amount < 0 ? "var(--color-success)" : "currentColor"}"/>`;
      return (
        shape +
        `<rect x="${px - width / 2}" y="0" height="160" width="${width}" fill="transparent" data-action="openDay" data-key="${r.date}"><title>${fmt(r.date)} · ${r.amount == null ? "Sans bilan" : kcal(r.amount)}</title></rect>`
      );
    })
    .join("");
  return `<small>Échelle · ${num(low)} à ${num(high)} kcal</small><svg class="chart" viewBox="0 0 900 160" preserveAspectRatio="none"><path d="M0 ${y(0)}h900" stroke="currentColor"/>${shapes}</svg><div class="between"><small>${fmt(rows[0].date)}</small><small>${fmt(rows.at(-1).date)}</small></div>`;
}
export function trends(s, ui) {
  const { weight, nutrition, targetWeight } = s.settings;
  const mode = ui.metric;
  const rows = weightSeries(s.weights, ui.date, ui.span).map((point) => {
    const { date } = point;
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
    return { ...point, info, amount, logged };
  });
  const valid = rows.filter((r) => r.info.valid);
  const calories = nutrition
    ? `<section class="nz-panel nz-panel-compact"><div class="between nz-form-panel"><h2>Apports</h2><select id="metric" aria-label="Indicateur">${options(
        [
          ["actual", "Calories enregistrées"],
          ["target", "Écart à la cible"],
          ["maintenance", "Écart au maintien estimé"],
        ],
        mode,
      )}</select></div><p>${valid.length ? "Moyenne · " + kcal(mean(valid.map((r) => r.info.actual))) + " sur " + valid.length + " jours complets" : "Aucune journée complète"}</p><small>Gris · incomplet. Écarts sur jours complets avec repère uniquement. Vert · sous le repère.</small>${plotCalories(rows)}</section>`
    : "";
  const scale = weight
    ? `<section class="nz-panel nz-panel-compact"><div class="between"><h2>Poids</h2>${button("weigh", icon("Scale") + " Pesée", ui.date)}</div><p>Points · pesées &nbsp; Courbe · moyenne sur 7 jours ${targetWeight ? " · objectif " + num(targetWeight) + " kg" : ""}</p>${rows.some((r) => r.kg != null || r.average != null) ? '<div class="weight-chart"><canvas id="weight-chart" role="img" aria-label="Évolution du poids et moyenne sur sept jours. Les valeurs sont disponibles dans le détail par date."></canvas></div>' : empty("Aucune valeur sur la période.")}</section>`
    : "";
  const detail = rows
    .reverse()
    .map(
      (r) =>
        '<div class="purchase">' +
        button(
          "openDay",
          fmt(r.date) +
            " · " +
            (weight && r.kg ? num(r.kg) + " kg · " : "") +
            (nutrition && r.logged
              ? kcal(r.info.actual) +
                (r.info.valid ? "" : " · incomplet") +
                (mode !== "actual" && r.amount != null
                  ? " · écart " + kcal(r.amount)
                  : "")
              : "Ouvrir"),
          r.date,
          "item",
        ) +
        (weight && r.kg
          ? small("weigh", "Pencil", r.date, "Corriger la pesée")
          : "") +
        "</div>",
    )
    .join("");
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
      : "") +
    '<details class="nz-accordion"><summary>Détail par date</summary><div>' +
    detail +
    "</div></details>"
  );
}
