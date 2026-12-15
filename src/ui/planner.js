import { hydrationPanel } from "./hydration.js";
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
  small,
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
  const cooking = s.batches.filter((b) =>
    days.includes(preparationDate(s, b)),
  ).length;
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
      dates(start),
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
    closed = info.closed;
  const percent = (n) => Math.min(100, (n / target) * 100);
  const bar = target
    ? `<div class="nz-progress nz-progress-dual" role="progressbar"
        aria-label="Progression vers la cible" aria-valuemin="0" aria-valuemax="100"
        aria-valuenow="${Math.round(percent(info.actual))}"
        aria-valuetext="${kcal(info.actual)} enregistrées, projection ${kcal(info.forecast)}, cible ${kcal(target)}"
        style="--nz-progress-value:${percent(info.actual)}%; --nz-progress-forecast:${percent(info.forecast)}%">
        <span class="nz-progress-forecast" aria-hidden="true"></span>
        <span class="nz-progress-fill" aria-hidden="true"></span>
      </div><p>Cible · ${kcal(target)}</p>`
    : "";
  const weight = s.weights
    .filter((w) => w.date <= d)
    .sort((a, b) => b.date.localeCompare(a.date))[0];
  const calories = s.settings.nutrition
    ? `<strong class="nz-kpi-value">${kcal(info.actual)}</strong> enregistrées ${info.partial ? badge("Total partiel", "gold") : ""}${bar}<p>Projection · ${kcal(info.forecast)} ${info.forecastPartial ? "(partielle)" : ""}</p><p>${info.valid ? "Journée complète<br>" + balance(info) : closed ? "Bilan indisponible · valeurs manquantes" : d < dateKey() ? "Journée non confirmée" : ""}</p>`
    : "";
  const overview =
    s.settings.nutrition || s.settings.weight
      ? `<section class="nz-panel nz-panel-compact${s.settings.nutrition ? " accent" : ""}"><div class="between"><h2>${icon(s.settings.nutrition ? "Flame" : "Scale")} Bilan du jour</h2>${s.settings.weight ? `<small>${weight ? "Poids · " + num(weight.kg) + " kg · " + fmt(weight.date) : "Aucune pesée à cette date"}</small>` : ""}</div>${calories}<div class="journal-actions">${small("go", "ChartLine", "tendances", "Voir les tendances")}${s.settings.weight ? button("weigh", "Saisir mon poids", d) : ""}${s.settings.nutrition && d <= dateKey() ? button("complete", s.complete.includes(d) ? "Rouvrir la journée" : icon("Check") + " Journée complète") : ""}</div></section>`
      : "";
  const meals = s.meals.filter((m) => m.date === d);
  const next = slots.flatMap((slot) =>
    meals.filter((m) => m.slot === slot && isPending(m)),
  )[0];
  const sections = slots
    .map(
      (slot, i) =>
        `<section class="nz-panel nz-panel-compact"><div class="between"><h2>${["Petit-déjeuner", "Déjeuner", "Dîner", "Collations"][i]}</h2><div class="nz-control-row">${small("addDayMeal", "Utensils", d + "/" + slot, "Ajouter un repas")}${small("addFreeMeal", "Pencil", d + "/" + slot, "Repas libre")}${small("addOutsideMeal", "Store", d + "/" + slot, "Repas à l’extérieur")}</div></div>${meals
          .filter((m) => m.slot === slot)
          .map(
            (m) =>
              mealCard(s, m, true) +
              (next === m ? primary("meal", "Confirmer le repas", m.id) : ""),
          )
          .join("")}</section>`,
    )
    .join("");
  const nickname = esc(s.settings.nickname || "Invité");
  const greeting = (title) => title + ", " + nickname;
  return (
    head(
      greeting(d === dateKey() ? "Aujourd’hui" : "Ta journée"),
      dates(d, false),
    ) +
    '<div class="split"><aside class="nz-panel-stack">' +
    overview +
    hydrationPanel(s, d) +
    '</aside><div class="nz-panel-stack">' +
    sections +
    "</div></div>"
  );
}
