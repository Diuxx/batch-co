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
function plot(rows, weight) {
  const values = rows
    .flatMap((r) => (weight ? [r.kg, r.average] : [r.amount]))
    .filter((v) => v != null);
  if (!values.length) return empty("Aucune valeur sur la période.");
  const low = Math.min(...values, weight ? Infinity : 0),
    high = Math.max(...values, weight ? -Infinity : 0);
  const y = (v) => (high === low ? 80 : 145 - (130 * (v - low)) / (high - low));
  const width = 880 / rows.length,
    x = (i) => 10 + width * (i + 0.5);
  let path = "",
    connected = false;
  const shapes = rows
    .map((r, i) => {
      const px = x(i);
      let shape = "";
      if (weight) {
        if (r.average != null)
          path += (connected ? " L" : " M") + px + " " + y(r.average);
        connected = r.average != null;
        if (r.kg != null)
          shape = `<circle cx="${px}" cy="${y(r.kg)}" r="4" fill="currentColor"/>`;
      } else if (r.amount != null)
        shape = `<rect x="${px - width * 0.32}" width="${width * 0.64}" y="${Math.min(y(0), y(r.amount))}" height="${Math.max(2, Math.abs(y(0) - y(r.amount)))}" style="fill:${!r.info.valid ? "var(--color-text-secondary)" : r.amount < 0 ? "var(--color-success)" : "currentColor"}"/>`;
      return (
        shape +
        `<rect x="${px - width / 2}" y="0" height="160" width="${width}" fill="transparent" data-action="openDay" data-key="${r.date}"><title>${fmt(r.date)} · ${weight ? (r.kg ? num(r.kg) + " kg" : "Sans pesée") : r.amount == null ? "Sans bilan" : kcal(r.amount)}</title></rect>`
      );
    })
    .join("");
  return `<small>Échelle · ${num(low)} à ${num(high)} ${weight ? "kg" : "kcal"}</small><svg class="chart" viewBox="0 0 900 160" preserveAspectRatio="none">${weight ? '<path d="' + path + '" fill="none" style="stroke:var(--color-accent)" stroke-width="3"/>' : '<path d="M0 ' + y(0) + 'h900" stroke="currentColor"/>'}${shapes}</svg><div class="between"><small>${fmt(rows[0].date)}</small><small>${fmt(rows.at(-1).date)}</small></div>`;
}
export function trends(s, ui) {
  const { weight, nutrition, targetWeight } = s.settings;
  const mode = ui.metric;
  const rows = Array.from({ length: ui.span }, (_, i) => {
    const date = add(ui.date, i - ui.span + 1),
      info = summary(s, date);
    const kg = s.weights.find((w) => w.date === date)?.kg;
    const start = add(date, -6),
      average = mean(
        s.weights
          .filter((w) => w.date >= start && w.date <= date)
          .map((w) => w.kg),
      );
    const logged = s.meals.some((m) => m.date === date && m.done);
    const amount =
      mode === "actual"
        ? logged
          ? info.actual
          : null
        : info.valid && info.goals[mode]
          ? info.actual - info.goals[mode]
          : null;
    return { date, info, kg, average, amount, logged };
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
      )}</select></div><p>${valid.length ? "Moyenne · " + kcal(mean(valid.map((r) => r.info.actual))) + " sur " + valid.length + " jours complets" : "Aucune journée complète"}</p><small>Gris · incomplet. Écarts sur jours complets avec repère uniquement. Vert · sous le repère.</small>${plot(rows, false)}</section>`
    : "";
  const scale = weight
    ? `<section class="nz-panel nz-panel-compact"><div class="between"><h2>Poids</h2>${button("weigh", icon("Scale") + " Pesée", ui.date)}</div><p>Points · pesées &nbsp; Courbe · moyenne sur 7 jours ${targetWeight ? " · objectif " + num(targetWeight) + " kg" : ""}</p>${plot(rows, true)}</section>`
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
