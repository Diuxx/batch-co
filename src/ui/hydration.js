import { dateKey } from "../core/model.js";
import {
  changeGlass,
  configureHydration,
  glassMl,
  hydrationSummary,
} from "../core/hydration.js";
import { button, checkbox, icon, num, primary, stepper } from "./components.js";

const liters = (ml) => num(ml / 1000) + " L";
const glass = `<svg viewBox="0 0 32 40" aria-hidden="true">
<path class="water-level" d="M4 13 Q10 10 16 13 T28 13 L25 35 Q25 37 22 37 H10 Q7 37 7 35Z"/>
<path d="M3 4H29L25 35Q25 37 22 37H10Q7 37 7 35Z M9 10L11 25"/></svg>`;

function glassRow({ goal, count }) {
  if (goal > 16)
    return `<progress aria-label="Objectif d’eau" max="${goal}" value="${Math.min(count, goal)}"></progress>`;
  const buttons = Array.from({ length: goal }, (_, i) => {
    const full = i < count;
    const label = full ? "rempli, retirer 25 cl" : "vide, ajouter 25 cl";
    return button(
      "water",
      glass,
      full ? "-1" : "1",
      "plain water-glass" + (full ? " filled" : ""),
      `Verre ${i + 1} ${label}`,
    );
  });
  return `<div class="water-glasses" style="--columns:${goal > 8 ? Math.ceil(goal / 2) : goal}">${buttons.join("")}</div>`;
}

export function hydrationPanel(s, date) {
  const info = hydrationSummary(s, date);
  if (!info.enabled) return "";
  const { ml, count, goal, remainingMl, percent } = info;
  const today = dateKey();
  const target = liters(goal * glassMl);
  const detail =
    count > goal
      ? ` · +${((count - goal) * glassMl) / 10} cl`
      : remainingMl
        ? ` · Encore ${remainingMl / 10} cl`
        : "";
  const header = `<div class="between"><h2>${icon("Droplet")} Hydratation</h2>${date === today ? button("waterGoal", icon("Settings2") + " Objectif", "", "nz-control-sm") : `<small>Objectif · ${target}</small>`}</div>`;
  if (date > today)
    return `<section class="nz-panel nz-panel-compact water">${header}<small>Saisie disponible le jour même.</small></section>`;
  return `<section class="nz-panel nz-panel-compact water">${header}
 <div aria-live="polite" aria-atomic="true">
 <div class="between"><span><strong class="nz-kpi-value">${liters(ml)}</strong> / ${target}</span><span class="nz-badge">${count >= goal ? "Objectif atteint" : percent + " %"}</span></div>
 <small>${count} verre${count > 1 ? "s" : ""} sur ${goal}${detail}</small></div>
 ${glassRow(info)}
 <div class="water-actions">
 <button class="nz-button nz-button-secondary" data-action="water" data-key="-1" aria-label="Retirer un verre de 25 cl" ${count ? "" : "disabled"}>${icon("Minus")}</button>
 ${primary("water", icon("Plus") + " Ajouter un verre · 25 cl", "1")}</div></section>`;
}

export function waterActions({ state, modal, commit, ui }) {
  return {
    waterGoal() {
      const { enabled, goal } = hydrationSummary(state(), dateKey());
      const form = modal(
        "Hydratation",
        checkbox("Afficher le suivi de l’eau", "enabled", enabled) +
          stepper("Objectif quotidien en verres de 25 cl", "glasses", goal, {
            min: 1,
            step: 1,
          }) +
          '<output for="glasses" aria-live="polite"></output><small>À partir d’aujourd’hui. Les jours précédents restent inchangés.</small>',
        (v) => commit((s) => configureHydration(s, !!v.enabled, +v.glasses)),
      );
      const input = form.elements.glasses;
      input.id = "glasses";
      const update = () => {
        form.querySelector("output").textContent = input.validity.valid
          ? liters(+input.value * glassMl) + " par jour"
          : "Choisis un nombre entier positif.";
      };
      input.oninput = update;
      update();
    },
    async water(delta, date, now) {
      const focus = [...document.querySelectorAll(".water button")].indexOf(
        document.activeElement,
      );
      await commit((s) => changeGlass(s, date, delta, now));
      if (date !== ui.date) return;
      const panel = document.querySelector(".water");
      if (!panel) return;
      const target = panel.querySelectorAll("button")[focus];
      if (target)
        (target.disabled
          ? panel.querySelector(".nz-button-primary")
          : target
        ).focus({ preventScroll: true });
      if (delta === 1)
        Array.from(panel.querySelectorAll(".filled"))
          .at(-1)
          ?.classList.add("poured");
    },
  };
}
