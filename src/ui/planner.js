import {
  slots,
  dateKey,
  add,
  monday,
  find,
  energy,
  summary,
  mealsFor,
} from "../core/model.js";
import {
  icon,
  esc,
  num,
  kcal,
  qty,
  photo,
  button,
  primary,
  badge,
  dates,
  fmt,
  head,
  small,
} from "./components.js";
function mealCard(s, m, daily) {
  const b = m.batch && find(s.batches, m.batch);
  const first =
    b &&
    mealsFor(s, b)
      .filter((x) => x.date === b.date)
      .sort((x, y) => slots.indexOf(x.slot) - slots.indexOf(y.slot))[0];
  let note = qty(m.total, "portion"),
    style = "";
  if (m.done) {
    note = "Servi · ma part " + num(m.mine);
    style = "mint";
  } else if (b?.ready) {
    note = "Réchauffer " + qty(m.total, "portion") + " · " + fmt(b.date);
    style = "mint";
  } else if (b && m.id !== first?.id) {
    note = "Restes du " + fmt(b.date) + " · " + qty(m.total, "portion");
    style = "mint";
  } else if (b) note = "Préparer " + num(b.count) + " · servir " + num(m.total);
  let detail = badge(note, style);
  if (daily && s.settings.nutrition) detail += " " + badge(kcal(energy(s, m)));
  return button(
    "meal",
    photo(b) +
      "<span><strong>" +
      esc(m.name) +
      "</strong>" +
      detail +
      "</span>",
    m.id,
    "meal",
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
  const cooking = s.batches.filter((b) => days.includes(b.date)).length;
  const rows = days
    .map((d) => {
      const cells = shown
        .map((slot) => {
          const entries = meals.filter((m) => m.slot === slot && m.date === d);
          const addButton = button(
            "addMeal",
            icon("Utensils") + (entries.length ? "" : "Ajouter"),
            d + "/" + slot,
            entries.length ? "append" : "dashed",
            "Ajouter · " + slot + " du " + fmt(d),
          );
          return (
            '<div class="slot"><span class="mobile-label">' +
            slot +
            "</span><div>" +
            entries.map((m) => mealCard(s, m)).join("") +
            addButton +
            "</div></div>"
          );
        })
        .join("");
      return (
        '<div class="week-row ' +
        (d === dateKey() ? "now" : "") +
        '">' +
        button(
          "openDay",
          fmt(d, { weekday: "short" }) + " <b>" + Number(d.slice(-2)) + "</b>",
          d,
          "day-label",
        ) +
        cells +
        "</div>"
      );
    })
    .join("");
  return (
    head(
      "Ma semaine",
      dates(start) +
        primary("go", icon("ShoppingBasket") + " Voir les courses", "courses"),
      meals.length + " repas au planning · " + cooking + " préparations",
    ) +
    '<section class="calendar" style="--columns:' +
    shown.length +
    '"><div class="week-row labels"><span>Jour</span>' +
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
export function today(s, ui) {
  const d = ui.date,
    info = summary(s, d),
    target = info.goals.target,
    closed = s.complete.includes(d);
  const percent = (n) => Math.min(100, (n / target) * 100);
  const bar = target
    ? `<div class="track" role="progressbar" aria-label="Progression vers la cible" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${Math.round(percent(info.actual))}"><i style="width:${percent(info.forecast)}%"></i><b style="width:${percent(info.actual)}%"></b></div><p>Cible · ${kcal(target)}</p>`
    : "";
  const calories = s.settings.nutrition
    ? `<section class="nz-panel nz-panel-compact accent"><h2>${icon("Flame")} Mon journal</h2><strong class="nz-kpi-value">${kcal(info.actual)}</strong> enregistrées ${info.partial ? badge("Total partiel", "gold") : ""}${bar}<p>Projection · ${kcal(info.forecast)} ${info.forecastPartial ? "(partielle)" : ""}</p><p>${info.valid ? "Journée complète<br>" + balance(info) : closed ? "Bilan indisponible · valeurs manquantes" : ""}</p>${button("go", "Voir les tendances", "tendances")}${button("complete", closed ? "Rouvrir la journée" : "Journée complète")}</section>`
    : "";
  const weight = s.weights
    .filter((w) => w.date <= d)
    .sort((a, b) => b.date.localeCompare(a.date))[0];
  const scale = s.settings.weight
    ? `<section class="nz-panel nz-panel-compact"><h2>${icon("Scale")} Poids</h2><p>${weight ? num(weight.kg) + " kg · " + fmt(weight.date) : "Aucune pesée à cette date"}</p>${button("weigh", "Saisir mon poids", d)}${button("go", "Historique", "tendances")}</section>`
    : "";
  const meals = s.meals.filter((m) => m.date === d);
  const next = slots.flatMap((slot) =>
    meals.filter((m) => m.slot === slot && !m.done),
  )[0];
  const sections = slots
    .map(
      (slot, i) =>
        `<section class="nz-panel nz-panel-compact"><div class="between"><h2>${["Petit-déjeuner", "Déjeuner", "Dîner", "Collations"][i]}</h2>${small("addMeal", "Utensils", d + "/" + slot, "Ajouter un repas")}</div>${meals
          .filter((m) => m.slot === slot)
          .map(
            (m) =>
              mealCard(s, m, true) +
              (next === m ? primary("meal", "Confirmer le repas", m.id) : ""),
          )
          .join("")}</section>`,
    )
    .join("");
  return (
    head(
      d === dateKey() ? "Aujourd’hui" : "Ma journée",
      dates(d, false) + primary("journal", icon("Pencil") + " Ajouter au journal"),
    ) +
    '<div class="split"><aside class="nz-panel-stack">' +
    calories +
    scale +
    '</aside><div class="nz-panel-stack">' +
    sections +
    "</div></div>"
  );
}
