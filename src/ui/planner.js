import { hydrationPanel } from "./hydration.js";
import { landscape } from "./landscape.js";
import { recipeCover } from "./photos.js";
import {
  slots,
  dateKey,
  add,
  monday,
  find,
  energy,
  summary,
  mealsFor,
  preparationDate,
  expired,
  isPending,
} from "../core/model.js";
import {
  icon,
  esc,
  num,
  kcal,
  qty,
  dishIcon,
  button,
  primary,
  badge,
  dates,
  fmt,
  head,
  round,
  panel,
} from "./components.js";
function mealCard(s, m, daily) {
  const b = m.batch && find(s.batches, m.batch);
  const recipe =
    b &&
    (s.recipes.find((r) => r.id === b.recipe) ?? {
      id: b.recipe,
      name: b.name,
    });
  const cookingDate = b && preparationDate(s, b);
  const first =
    b &&
    mealsFor(s, b)
      .filter((x) => x.date === cookingDate)
      .sort((x, y) => slots.indexOf(x.slot) - slots.indexOf(y.slot))[0];
  let note = qty(m.total, "portion"),
    style = "";
  if (m.done) {
    note = "Servi · ma part " + num(m.mine);
    style = "mint";
  } else if (!isPending(m)) {
    note = "Non servi";
  } else if (b?.ready && expired(b, m.date)) {
    note = "Date dépassée · à remplacer";
    style = "gold";
  } else if (b?.ready) {
    note = "Réchauffer " + qty(m.total, "portion") + " · " + fmt(b.date);
    style = "mint";
  } else if (b && m.id !== first?.id) {
    note = "Restes du " + fmt(cookingDate) + " · " + qty(m.total, "portion");
    style = "mint";
  } else if (b) note = "Préparer " + num(b.count) + " · servir " + num(m.total);
  let detail = badge(note, style);
  if (daily && s.settings.nutrition && (m.done || isPending(m)))
    detail += " " + badge(kcal(energy(s, m)));
  return button(
    "meal",
    (recipe ? recipeCover(recipe) : dishIcon(null)) +
      '<span class="nz-row-copy"><strong>' +
      esc(m.name) +
      '</strong><span class="badges">' +
      detail +
      "</span></span>",
    m.id,
    "item meal",
  );
}
export function week(s, ui) {
  const start = monday(ui.date),
    days = Array.from({ length: 7 }, (_, i) => add(start, i));
  const meals = s.meals.filter((m) => days.includes(m.date));
  const shown = slots.filter(
    (slot) =>
      ["Midi", "Soir"].includes(slot) ||
      (slot === "Matin" && s.settings.breakfast) ||
      meals.some((m) => m.slot === slot),
  );
  const cooking = s.batches.filter((b) =>
    days.includes(preparationDate(s, b)),
  ).length;
  const rows = days
    .map((d) => {
      const cells = shown
        .map((slot) => {
          const entries = meals.filter((m) => m.slot === slot && m.date === d);
          const target = d + "/" + slot;
          const title = "Ajouter · " + slot + " du " + fmt(d);
          const addButton = entries.length
            ? round("addMeal", "Plus", target, title)
            : button(
                "addMeal",
                icon("Plus") + "Ajouter",
                target,
                "plain slot-add",
                title,
              );
          return (
            '<div class="slot"><span class="mobile-label">' +
            slot +
            "</span>" +
            (entries.length
              ? '<div class="slot-meals">' +
                entries.map((m) => mealCard(s, m)).join("") +
                "</div>"
              : "") +
            addButton +
            "</div>"
          );
        })
        .join("");
      return (
        '<div class="nz-panel nz-panel-compact week-row' +
        (d === dateKey() ? " now" : "") +
        '">' +
        button(
          "openDay",
          fmt(d, { weekday: "short" }) + " <b>" + Number(d.slice(-2)) + "</b>",
          d,
          "plain day-label",
        ) +
        cells +
        "</div>"
      );
    })
    .join("");
  return (
    head(
      "Ma semaine",
      button("thisWeek", "Aujourd’hui") + dates(start),
      meals.length + " repas au planning · " + cooking + " préparations",
    ) +
    '<section class="planner" style="--columns:' +
    shown.length +
    '"><div class="week-row labels" aria-hidden="true"><span>Jour</span>' +
    shown.map((slot) => "<span>" + slot + "</span>").join("") +
    "</div>" +
    rows +
    "</section>"
  );
}
export function balance(info) {
  const results = [];
  for (const [key, label] of [
    ["target", "cible"],
    ["maintenance", "maintien estimé"],
  ]) {
    if (!info.goals[key]) continue;
    const diff = Math.round(info.actual - info.goals[key]);
    const text =
      key === "maintenance"
        ? diff > 0
          ? "Surplus estimé"
          : "Déficit estimé"
        : diff > 0
          ? "Au-dessus de la cible"
          : "Sous la cible";
    results.push(
      diff
        ? text + " · " + kcal(Math.abs(diff))
        : "À hauteur du repère · " + label,
    );
  }
  return results.join("<br>");
}
const weighing = (weight) =>
  weight
    ? ["Poids · " + fmt(weight.date), num(weight.kg) + " kg"]
    : ["Poids", "Aucune pesée"];
function dayStatus(info, date) {
  if (info.valid) return "Journée complète<br>" + balance(info);
  if (info.closed) return "Bilan indisponible · valeurs manquantes";
  if (date < dateKey()) return "Journée non confirmée";
  const left = Math.round(info.goals.target - info.actual);
  if (!info.goals.target || info.partial) return "";
  if (!left) return "Cible atteinte";
  return left > 0
    ? "Encore " + kcal(left) + " jusqu’à la cible"
    : kcal(-left) + " au-dessus de la cible";
}
function dayScene(info, date, { weighing, trends, actions }) {
  const { target } = info.goals;
  // Without a target, the sun follows the share of the projection already eaten.
  const progress = (n) => Math.min(1, n / (target || info.forecast || 1));
  const status = dayStatus(info, date);
  const metrics = [
    [
      "Projection" + (info.forecastPartial ? " (partielle)" : ""),
      kcal(info.forecast),
    ],
    target && ["Cible", kcal(target)],
    weighing,
  ].filter(Boolean);
  return `<section class="nz-scene day-scene">
    ${landscape(progress(info.actual), progress(info.forecast))}
    <div class="nz-panel-header"><h2>${icon("Flame")} Bilan du jour</h2>${trends}</div>
    <p class="nz-scene-label">Calories enregistrées</p>
    <p class="nz-scene-value">${kcal(info.actual)}</p>
    ${info.partial ? `<span class="nz-scene-level">Total partiel</span>` : ""}
    ${status ? `<p class="day-status">${status}</p>` : ""}
    <dl class="nz-scene-metrics">${metrics.map(([label, value]) => `<div><dt>${label}</dt><dd>${value}</dd></div>`).join("")}</dl>
    ${actions}</section>`;
}
export function today(s, ui) {
  const d = ui.date,
    info = summary(s, d),
    target = info.goals.target,
    closed = info.closed;
  const weight = s.weights
    .filter((w) => w.date <= d)
    .sort((a, b) => b.date.localeCompare(a.date))[0];
  const actions = `<div class="nz-control-row">${s.settings.weight ? button("weigh", "Saisir mon poids", d) : ""}${s.settings.nutrition && d <= dateKey() ? button("complete", closed ? "Rouvrir la journée" : icon("Check") + " Journée complète") : ""}</div>`;
  const trends = round("go", "ChartLine", "tendances", "Voir les tendances");
  let overview = "";
  if (s.settings.nutrition)
    overview = dayScene(info, d, {
      weighing: s.settings.weight && weighing(weight),
      trends,
      actions,
    });
  else if (s.settings.weight)
    overview = panel(
      icon("Scale") + " Bilan du jour",
      `<p class="nz-kpi-caption">${weight ? weighing(weight).join(" · ") : "Aucune pesée à cette date"}</p>${actions}`,
      trends,
    );
  const meals = s.meals.filter((m) => m.date === d);
  // Only today's next meal can be confirmed: a future one is not eaten yet.
  const next =
    d === dateKey() &&
    slots.flatMap((slot) =>
      meals.filter((m) => m.slot === slot && isPending(m)),
    )[0];
  const titles = ["Petit-déjeuner", "Déjeuner", "Dîner", "Collations"];
  const sections = slots
    .map((slot, i) =>
      panel(
        titles[i],
        meals
          .filter((m) => m.slot === slot)
          .map(
            (m) =>
              mealCard(s, m, true) +
              (next === m ? primary("meal", "Confirmer le repas", m.id) : ""),
          )
          .join(""),
        button(
          "addMeal",
          icon("Plus") + " Ajouter",
          d + "/" + slot,
          "",
          "Ajouter · " + titles[i],
        ),
      ),
    )
    .join("");
  const nickname = esc(s.settings.nickname || "Invité");
  const greeting = (title) => title + ", " + nickname;
  return (
    head(
      greeting(d === dateKey() ? "Aujourd’hui" : "Ta journée"),
      dates(d, false) +
        (d <= dateKey()
          ? primary("logMeal", icon("Utensils") + " J’ai mangé…", d)
          : ""),
    ) +
    '<div class="day-layout"><aside class="nz-panel-stack">' +
    overview +
    hydrationPanel(s, d) +
    '</aside><div class="nz-panel-stack">' +
    sections +
    "</div></div>"
  );
}
