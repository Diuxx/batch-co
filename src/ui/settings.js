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
  checkbox,
  field,
  esc,
  kcal,
  num,
  fmt,
  icon,
} from "./components.js";
export function settings(s, ui) {
  const goals = summary(s, dateKey()).goals;
  const water = hydrationSummary(s, dateKey());
  const card = (symbol, title, detail, buttons) =>
    '<section class="nz-panel nz-panel-compact"><div class="nz-panel-header">' +
    icon(symbol) +
    "<h2>" +
    title +
    "</h2></div><p>" +
    detail +
    '</p><div class="tools">' +
    buttons +
    "</div></section>";
  return (
    head(
      "Paramètres",
      "",
      "Personnalise tes repas, ton suivi et tes données.",
    ) +
    '<div class="nz-settings-grid"><div class="nz-panel-stack">' +
    card(
      "UserRound",
      "Compte et apparence",
      esc(ui.owner) + " · le thème clair ou sombre se change dans l’en-tête.",
      button("account", "Compte et Drive"),
    ) +
    card(
      "Utensils",
      "Repas et suivi",
      s.settings.people +
        " portions par repas · part personnelle " +
        s.settings.mine +
        "<br>Calories : " +
        (s.settings.nutrition ? "activées" : "désactivées") +
        " · Poids : " +
        (s.settings.weight ? "activé" : "désactivé"),
      button("preferences", "Modifier les préférences") +
        button("go", "Historique et tendances", "tendances"),
    ) +
    card(
      "Droplet",
      "Hydratation",
      water.enabled
        ? `Objectif quotidien · ${num((water.goal * glassMl) / 1000)} L (${water.goal} verre${water.goal > 1 ? "s" : ""})`
        : "Suivi masqué · historique conservé",
      button("waterGoal", "Suivi et objectif") +
        button("waterSchedule", "Rappels sur cet appareil"),
    ) +
    card(
      "Flame",
      "Repères du jour",
      "Cible · " +
        (goals.target ? kcal(goals.target) : "non définie") +
        " &nbsp; Maintien estimé · " +
        (goals.maintenance ? kcal(goals.maintenance) : "non défini"),
      button("goals", "Gérer mes repères"),
    ) +
    card(
      "ShoppingBasket",
      "Réserves et courses",
      "Personnaliser les emplacements et l’ordre des rayons.",
      button("lists", "Organiser les listes"),
    ) +
    '</div><div class="nz-panel-stack">' +
    card(
      "Database",
      "Sauvegarde et restauration",
      "L’export inclut le journal et les pesées. Les photos restent sur cet appareil, hors JSON et Drive. Conserve ce fichier dans un endroit privé.",
      button("export", "Exporter") + button("import", "Importer"),
    ) +
    card(
      "Trash2",
      "Réinitialiser cet espace",
      "Efface les données sur cet appareil, sans modifier Drive. Exporte tes données avant de continuer.",
      button("reset", "Réinitialiser sur cet appareil"),
    ) +
    card(
      "CookingPot",
      "Découvrir la démo",
      "Explore l’application dans un espace de démonstration distinct.",
      ui.key === "demo"
        ? button("guest", "Quitter la démo")
        : button("demo", "Ouvrir la démo"),
    ) +
    "</div></div>"
  );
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
        "Repas et suivi",
        row(
          stepper("Portions par défaut", "people", t.people),
          stepper("Ma part", "mine", t.mine, { min: 0 }),
        ) +
          checkbox(
            "Afficher le matin dans la semaine",
            "breakfast",
            t.breakfast,
          ) +
          checkbox("Suivre mes calories", "nutrition", t.nutrition) +
          checkbox("Suivre mon poids", "weight", t.weight) +
          number(
            "Objectif en kg · facultatif",
            "targetWeight",
            t.targetWeight,
            true,
          ),
        (v) =>
          commit((s) =>
            Object.assign(s.settings, {
              people: +v.people,
              mine: +v.mine,
              breakfast: !!v.breakfast,
              nutrition: !!v.nutrition,
              weight: !!v.weight,
              targetWeight: optional(v.targetWeight),
            }),
          ),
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
        "Repères personnels",
        day("Date d’effet", date) +
          number("Cible quotidienne · kcal", "target", g.target, true) +
          number("Maintien estimé · kcal", "maintenance", g.maintenance, true) +
          "<p>Un champ vide désactive ce repère. Une date passée recalcule les bilans à partir de cette date et jusqu’au repère suivant.</p>",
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
