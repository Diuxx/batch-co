import { loadReminders } from "../services/water-reminders.js";
import { glassMl, hydrationSummary } from "../core/hydration.js";
import { dateKey, summary, requireThat } from "../core/model.js";
import {
  head,
  button,
  small,
  primary,
  day,
  row,
  number,
  stepper,
  optional,
  toggle,
  select,
  field,
  esc,
  kcal,
  num,
  fmt,
  icon,
} from "./components.js";
const profileArt = `<svg class="settings-art" viewBox="0 0 190 120" preserveAspectRatio="xMaxYMax meet" aria-hidden="true">
<circle cx="128" cy="103" r="95" fill="#c7e4c9"/>
<g fill="#418462"><path d="M93 99Q8 89 18 40Q67 39 93 99"/><path d="M93 99Q43 60 72 9Q113 27 93 99"/><path d="M149 93Q148 33 202 37Q211 77 149 93"/></g>
<path d="M31 53L85 94 76 24M159 82l28-35" stroke="#a1d29e" stroke-width="2" fill="none"/>
<g transform="rotate(32 123 67)"><path d="M120 43Q76 3 107 7L121 27Q112-8 131 0L129 26Q145-6 153 12L129 45" fill="#236445"/><path d="M96 53Q94 29 123 30Q151 30 149 56L128 138Q123 150 118 138Z" fill="#f8a341"/><path d="M97 56h17m17 18h13m-39 13h11" stroke="#ce651c" stroke-width="4"/></g>
<path d="M43 120C23 92 44 66 70 72C103 59 123 95 102 125" fill="#ec7354"/><path d="M70 73l-21-6 13 10-10 9 19-6 14 7-6-11 13-9-18 5-6-14z" fill="#24583d"/>
<path d="M128 120Q139 71 195 76V120" fill="#70ac61"/><path d="M144 120l42-35m-25 21 24-2m-13-7 2-13" stroke="#cee5a6" stroke-width="2" fill="none"/>
</svg>`;

function setting(action, symbol, title, detail, tone = "", key = "") {
  return button(
    action,
    `<span class="settings-icon">${icon(symbol)}</span>
    <span>${title}<small>${esc(detail)}</small></span>
    ${icon("ChevronRight")}`,
    key,
    "plain settings-row " + tone,
  );
}

function waterDetail(water, key) {
  if (!water.enabled) return "Suivi masqué · historique conservé";
  const liters = num((water.goal * glassMl) / 1000);
  const glasses = water.goal > 1 ? "verres" : "verre";
  let detail = `${liters} L · ${water.goal} ${glasses}`;
  try {
    if (loadReminders(key).enabled) detail += " · Rappels actifs";
  } catch (error) {
    console.warn("Water reminder settings unavailable", error);
    detail += " · Rappels indisponibles";
  }
  return detail;
}

export function settings(s, ui) {
  const today = dateKey();
  const { target } = summary(s, today).goals;
  const { people, mine, nutrition, weight, nickname } = s.settings;
  const tracking = [nutrition && "Calories", weight && "Poids"]
    .filter(Boolean)
    .join(" · ");
  const daily = [
    setting(
      "preferences",
      "Utensils",
      "Portions par repas",
      `${num(people)} au total · ${num(mine)} pour moi`,
      "settings-meal",
    ),
    setting(
      "goal",
      "Target",
      "Objectif calorique",
      target == null ? "Cible non définie" : kcal(target) + " par jour",
      "settings-goal",
      today,
    ),
    setting(
      "waterGoal",
      "Droplet",
      "Hydratation",
      waterDetail(hydrationSummary(s, today), ui.key),
      "settings-water",
    ),
    setting(
      "tracking",
      "ChartColumn",
      "Suivi et historique",
      tracking || "Suivi désactivé",
      "settings-tracking",
    ),
    setting(
      "organization",
      "ShoppingBasket",
      "Réserves et courses",
      "Emplacements et ordre des rayons",
    ),
  ];
  const profile = button(
    "account",
    `<span><strong>${esc(nickname || ui.owner)}</strong><small>Compte et Drive →</small></span>${profileArt}`,
    "",
    "plain settings-profile",
  );
  const space = [
    setting(
      "backup",
      "Database",
      "Sauvegarde et restauration",
      "Exporter ou importer un fichier JSON",
    ),
    ui.key === "demo"
      ? setting(
          "guest",
          "CookingPot",
          "Quitter la démo",
          "Revenir à l’espace invité",
          "settings-meal",
        )
      : setting(
          "discoverDemo",
          "CookingPot",
          "Découvrir la démo",
          "Dans un espace séparé",
          "settings-meal",
        ),
    setting(
      "reset",
      "Trash2",
      "Réinitialiser cet espace",
      "Les données Drive sont conservées",
      "settings-reset",
    ),
  ];
  return (
    head("Paramètres") +
    `
    <div class="nz-settings-grid settings">
      <section><h2>Mon quotidien</h2>
        <div class="nz-panel settings-list">${daily.join("")}</div>
      </section>
      <section><h2>Mon espace</h2>
        ${profile}
        <div class="nz-panel settings-list">${space.join("")}</div>
      </section>
    </div>`
  );
}

function moveFirst(items, value) {
  const index = items.indexOf(value);
  requireThat(index >= 0, "Sélection inconnue.");
  if (index > 0) items.unshift(...items.splice(index, 1));
}

export function preferences(ctx) {
  const { modal, state, commit } = ctx;
  function dated(key, date, entry) {
    return commit((s) => {
      s[key] = s[key].filter((x) => x.date !== date);
      if (entry) s[key].push({ date, ...entry });
    });
  }
  return {
    preferences() {
      const t = state().settings;
      modal(
        "Portions par repas",
        row(
          stepper("Portions au total", "people", t.people),
          stepper("Ma part", "mine", t.mine, { min: 0 }),
        ) +
          toggle("Afficher le matin dans la semaine", "breakfast", t.breakfast),
        (v) =>
          commit((s) => {
            requireThat(
              +v.mine <= +v.people,
              "Ta part dépasse le nombre de portions.",
            );
            Object.assign(s.settings, {
              people: +v.people,
              mine: +v.mine,
              breakfast: !!v.breakfast,
            });
          }),
      );
    },
    tracking() {
      const t = state().settings;
      modal(
        "Suivi et historique",
        toggle("Suivre mes calories", "nutrition", t.nutrition) +
          toggle("Suivre mon poids", "weight", t.weight) +
          number(
            "Objectif en kg · facultatif",
            "targetWeight",
            t.targetWeight,
            true,
          ) +
          button("go", "Voir les tendances", "tendances"),
        (v) =>
          commit((s) =>
            Object.assign(s.settings, {
              nutrition: !!v.nutrition,
              weight: !!v.weight,
              targetWeight: optional(v.targetWeight),
            }),
          ),
      );
    },
    organization() {
      const { places, aisles } = state().settings;
      modal(
        "Réserves et courses",
        select("Emplacement par défaut", "place", places, places[0]) +
          select("Premier rayon", "aisle", aisles, aisles[0]) +
          button("lists", "Organiser toutes les listes"),
        (v) =>
          commit((s) => {
            moveFirst(s.settings.places, v.place);
            moveFirst(s.settings.aisles, v.aisle);
          }),
      );
    },
    backup() {
      modal(
        "Sauvegarde et restauration",
        "<p>Le fichier JSON contient ton journal et tes pesées. Garde-le dans un endroit privé.</p><p>Les photos restent sur cet appareil, y compris avec Drive.</p>" +
          button("export", "Exporter en JSON") +
          button("import", "Importer un fichier"),
      );
    },
    discoverDemo() {
      modal(
        "Découvrir la démo",
        "<p>Explore un planning d’exemple sans modifier tes repas. Les données de la démo sont réinitialisées à chaque ouverture.</p>" +
          primary("demo", "Ouvrir la démo"),
      );
    },
    goals() {
      modal(
        "Repères datés",
        primary("goal", "Ajouter ou modifier un repère", dateKey()) +
          state()
            .goals.toSorted((a, b) => b.date.localeCompare(a.date))
            .map((g) =>
              button(
                "goal",
                g.date +
                  " · cible " +
                  (g.target ?? "—") +
                  " · maintien " +
                  (g.maintenance ?? "—"),
                g.date,
                "item",
              ),
            )
            .join(""),
      );
    },
    goal(date) {
      const g = summary(state(), date).goals;
      modal(
        "Objectif calorique",
        day("Date d’effet", date) +
          number("Cible quotidienne · kcal", "target", g.target, true) +
          number("Maintien estimé · kcal", "maintenance", g.maintenance, true) +
          "<p>Un champ vide désactive ce repère. Une date passée recalcule les bilans à partir de cette date et jusqu’au repère suivant.</p>" +
          button("goals", "Voir les repères datés"),
        (v) =>
          dated("goals", v.date, {
            target: optional(v.target),
            maintenance: optional(v.maintenance),
          }),
      );
    },
    weigh(date) {
      const kg = state().weights.find((w) => w.date === date)?.kg;
      modal(
        "Pesée · " + fmt(date),
        number("Poids en kg", "kg", kg),
        (v) => dated("weights", date, { kg: +v.kg }),
        "Enregistrer",
        kg ? small("deleteWeight", "Trash2", date, "Supprimer") : "",
      );
    },
    deleteWeight: (date) =>
      ctx.remove("Supprimer la pesée ?", (s) => {
        s.weights = s.weights.filter((w) => w.date !== date);
      }),
    lists() {
      const fields = ["places", "aisles"].map((key, i) =>
        field(
          i ? "Rayons" : "Emplacements",
          '<textarea name="' +
            key +
            '">' +
            esc(state().settings[key].join("\n")) +
            "</textarea>",
        ),
      );
      modal(
        "Organisation",
        "<p>Une entrée par ligne, dans l’ordre souhaité. Conserve les noms utilisés.</p>" +
          fields.join(""),
        (v) =>
          commit((s) => {
            for (const key of ["places", "aisles"])
              s.settings[key] = v[key]
                .split("\n")
                .map((x) => x.trim())
                .filter(Boolean);
            requireThat(
              [...s.lots, ...s.batches].every((x) =>
                s.settings.places.includes(x.place),
              ),
              "Un emplacement supprimé est encore utilisé.",
            );
            requireThat(
              [...s.foods, ...s.cart, ...s.extras].every((x) =>
                s.settings.aisles.includes(x.aisle),
              ),
              "Un rayon supprimé est encore utilisé.",
            );
          }),
      );
    },
  };
}
