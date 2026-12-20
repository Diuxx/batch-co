import { changeGlass } from "../core/hydration.js";
import { dateKey, requireThat } from "../core/model.js";
import { reminderPlan } from "../core/water-reminders.js";
import {
  loadReminders,
  saveReminders,
  claimReminder,
  reminderKey,
} from "../services/water-reminders.js";
import { read } from "../services/storage.js";
import { button, toggle, primary, small } from "./components.js";

function timeField(value = "") {
  return `<div class="water-time"><input type="time" aria-label="Heure du rappel" name="time" value="${value}" required>${small("removeTime", "Trash2", "", "Retirer cet horaire")}</div>`;
}

export function waterReminders(ctx, dialog) {
  const { ui, state, render, modal, commit, toast, current } = ctx;
  const banner = document.querySelector("#water-reminder");
  let day = dateKey(),
    timer,
    active,
    generation = 0;

  function dismiss() {
    active = null;
    banner.hidden = true;
    banner.replaceChildren();
  }
  function available() {
    return (
      !document.hidden &&
      !dialog.open &&
      !ui.offline &&
      !ui.logoutPending &&
      current() !== "editer-recette"
    );
  }
  function rollDay() {
    const today = dateKey();
    if (day === today || dialog.open || !ui.record) return false;
    const follow = ui.date === day && current() === "jour";
    day = today;
    if (follow) ui.date = today;
    return current() === "jour";
  }
  async function refresh() {
    const token = ++generation;
    clearTimeout(timer);
    if (!ui.record || !available()) {
      dismiss();
      return;
    }
    if (rollDay()) {
      render();
      return;
    }
    const key = ui.key,
      date = dateKey(),
      now = new Date();
    const { slot, next } = reminderPlan(state(), loadReminders(key), now);
    timer = setTimeout(schedule, Math.max(1, next.getTime() - Date.now()));
    if (
      active &&
      active.key === key &&
      active.date === date &&
      active.slot === slot
    )
      return;
    dismiss();
    if (!slot) return;
    // A background tab may still hold a stale profile revision.
    const stored = await read(key);
    const ready = () =>
      token === generation &&
      key === ui.key &&
      available() &&
      dateKey() === date &&
      stored?.revision === ui.record.revision;
    if (!ready() || !(await claimReminder(key, date, slot, ready)) || !ready())
      return;
    active = { key, date, slot };
    banner.innerHTML =
      '<span>Aujourd’hui · Pense à noter ton eau.</span><div class="tools">' +
      primary("drinkNow", "+ 25 cl") +
      button("ignoreWater", "Ignorer") +
      "</div>";
    banner.hidden = false;
  }
  function schedule() {
    refresh().catch((error) => {
      dismiss();
      console.warn("Water reminder unavailable", error);
      toast("Impossible de vérifier les rappels d’eau.");
    });
  }
  document.addEventListener("visibilitychange", schedule);
  window.addEventListener("focus", schedule);
  window.addEventListener("storage", (e) => {
    if (e.key === reminderKey(ui.key)) schedule();
  });
  dialog.addEventListener("wa-after-hide", schedule);
  dialog.addEventListener("wa-show", schedule);

  return {
    schedule,
    rollDay,
    actions: {
      waterSchedule() {
        requireThat(
          navigator.locks,
          "Les rappels nécessitent un navigateur compatible en contexte sécurisé.",
        );
        const key = ui.key;
        const { enabled, times } = loadReminders(key);
        modal(
          "Rappels d’eau",
          toggle("Activer sur cet appareil", "enabled", enabled) +
            "<small>Uniquement quand Batch & Co est ouvert à l’écran et le suivi actif. Aucun rappel après l’objectif ou dans les 30 minutes suivant un verre.</small>" +
            '<div class="stack" id="water-times">' +
            times.map(timeField).join("") +
            "</div>",
          (v, form) => {
            requireThat(ui.key === key, "Profil modifié.");
            saveReminders(key, !!v.enabled, new FormData(form).getAll("time"));
            render();
          },
          "Enregistrer",
          button("addTime", "Ajouter un horaire"),
        );
      },
      addTime() {
        const list = dialog.querySelector("#water-times");
        list.insertAdjacentHTML("beforeend", timeField());
        list.lastElementChild.querySelector("input").focus();
      },
      removeTime(_, el) {
        el.closest(".water-time").remove();
      },
      ignoreWater: dismiss,
      async drinkNow(_, el) {
        const now = new Date();
        requireThat(
          active &&
            banner.contains(el) &&
            active.key === ui.key &&
            active.date === dateKey(now) &&
            reminderPlan(state(), loadReminders(ui.key), now).slot ===
              active.slot &&
            available(),
          "Ce rappel a expiré.",
        );
        await commit((s) => changeGlass(s, active.date, 1, now));
        dismiss();
        toast("25 cl ajoutés aujourd’hui.");
      },
    },
  };
}
