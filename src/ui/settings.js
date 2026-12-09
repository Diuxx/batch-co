import { dateKey, summary, requireThat } from "../core/model.js";
import {
  head,
  button,
  primary,
  day,
  row,
  number,
  optional,
  checkbox,
  field,
  esc,
  kcal,
  fmt,
} from "./components.js";
export function settings(s, ui) {
  const goals = summary(s, dateKey()).goals;
  const card = (title, detail, buttons) =>
    '<section class="nz-panel nz-panel-compact"><h2>' +
    title +
    "</h2><p>" +
    detail +
    '</p><div class="tools">' +
    buttons +
    "</div></section>";
  return (
    head("Paramètres") +
    '<div class="nz-panel-stack">' +
    card(
      "Repas et suivi",
      s.settings.people +
        " portions par repas · part personnelle " +
        s.settings.mine,
      button("preferences", "Préférences") +
        button("go", "Historique et tendances", "tendances"),
    ) +
    card(
      "Repères du jour",
      "Cible · " +
        (goals.target ? kcal(goals.target) : "non définie") +
        " &nbsp; Maintien estimé · " +
        (goals.maintenance ? kcal(goals.maintenance) : "non défini"),
      button("goals", "Gérer mes repères"),
    ) +
    card(
      "Réserves et courses",
      "Personnaliser les emplacements et l’ordre des rayons.",
      button("lists", "Organiser les listes"),
    ) +
    card(
      "Apparence et compte",
      esc(ui.owner) + " · le thème clair ou sombre se change dans l’en-tête",
      button("account", "Compte et Drive"),
    ) +
    card(
      "Données de cet espace",
      "Le JSON contient aussi le journal et les pesées en clair. Conserve-le dans un endroit privé.",
      button("export", "Exporter") +
        button("import", "Importer") +
        button("backup", "Exporter la copie précédente") +
        button("reset", "Réinitialiser sur cet appareil") +
        button("demo", "Ouvrir la démo"),
    ) +
    "</div>"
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
          number("Portions par défaut", "people", t.people),
          number("Ma part", "mine", t.mine),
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
        number("Poids en kg", "kg", kg) +
          (kg ? button("deleteWeight", "Supprimer", date) : ""),
        (v) => dated("weights", date, { kg: +v.kg }),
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
