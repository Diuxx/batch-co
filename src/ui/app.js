import { waterReminders } from "./water-reminders.js";
import { waterActions } from "./hydration.js";
import { initPhotoEditor, loadCover, disposePhotoEditor } from "./photos.js";
import "@awesome.me/webawesome/dist/components/popup/popup.js";
import "../nz/styles/fonts.css";
import "../nz/styles/theme.css";
import "../nz/styles/typography.css";
import "../nz/styles/components.css";
import "../nz/styles/icons.css";
import "../nz/styles/decorations.css";
import "../nz/styles/layout.css";
import "../nz/components.js";
import "../nz/select-menu.js";
import { initializeCalendar } from "../nz/calendar.cjs";
import "../style.css";
import { write } from "../services/storage.js";
import { requestPersistentStorage } from "../services/persistence.js";
import { dateKey, add, requireThat } from "../core/model.js";
import { avatar, button, icon, esc, navItem, round } from "./components.js";
import { askDanger } from "./question.js";
import {
  initializeOverlayHistory,
  navigate,
  overlayOpened,
} from "./overlay-history.js";
import { today, week } from "./planner.js";
import { bindReserveMoves, reserves, recipes, ingredients } from "./catalog.js";
import { courses, shoppingActions } from "./shopping.js";
import { trends } from "./trends.js";
import { createWeightChart, updateWeightChartTheme } from "./weight-chart.js";
import {
  createCalorieChart,
  updateCalorieChartTheme,
} from "./calorie-chart.js";
import { settings, preferences } from "./settings.js";
import { mealActions, mealSelection } from "./meals.js";
import { dishes, recipeEditor } from "./dishes.js";
import { initFields } from "./fields.js";
import { profile } from "./profile.js";
import {
  endBackgroundPreview,
  initializeBackground,
} from "./background/background.js";

const pages = {
  jour: today,
  semaine: week,
  recettes: recipes,
  ingredients,
  "editer-recette": recipeEditor,
  "choisir-repas": mealSelection,
  reserves,
  courses,
  tendances: trends,
  parametres: settings,
};
const navigation = [
  ["jour", "Sun", "Jour"],
  ["semaine", "CalendarDays", "Semaine"],
  ["recettes", "BookOpen", "Recettes"],
  ["reserves", "Refrigerator", "Réserves"],
  ["courses", "ShoppingBasket", "Courses"],
];
const ui = {
  date: dateKey(),
  span: 7,
  metric: "actual",
  calendarMode: "week",
  persistence: "checking",
};
const state = () => ui.record.data;
const main = document.querySelector("main"),
  dialog = document.querySelector("#dialog"),
  notice = document.querySelector("#notice");
// Page on screen, with the page it returns to when it has one.
let shown = {};
// The open dialog holds input that closing it would lose.
let unsaved = false;
let busy = false,
  weightChart,
  calorieChart;
function toast(message, undo, variant = "info") {
  const revision = ui.record?.revision;
  const profile = ui.key;
  window.nicolabzComponents.showToast(notice, message, {
    duration: 5500,
    replace: true,
    variant,
    dismissLabel: "Fermer",
    action: undo && {
      label: "Annuler",
      onClick: () =>
        run(async () => {
          requireThat(
            profile === ui.key && revision === ui.record?.revision,
            "Les données ont changé. Annulation impossible.",
          );
          await undo();
        }),
    },
  });
}
function report(error) {
  const alert = (dialog.open ? dialog : main).querySelector("[role=alert]");
  const message =
    error.code === "SYNC_CONFLICT"
      ? "Drive a changé. Relance la synchronisation."
      : error.message;
  if (alert) {
    alert.textContent = message;
    alert.scrollIntoView({ block: "nearest" });
  } else toast(message, undefined, "error");
}
async function run(task) {
  if (busy) {
    toast("Opération en cours. Réessaie dans un instant.");
    return;
  }
  busy = true;
  try {
    await task();
  } catch (error) {
    report(error);
  } finally {
    busy = false;
  }
}
function close() {
  if (dialog.open) dialog.close();
}
async function dismiss() {
  if (
    unsaved &&
    !(await askDanger(
      "Fermer sans enregistrer ?",
      "Les modifications seront perdues.",
      "Fermer",
    ))
  )
    return;
  close();
}
function markUnsaved() {
  if (dialog.querySelector('[type="submit"]')) unsaved = true;
}
dialog.addEventListener("input", markUnsaved);
dialog.addEventListener("change", markUnsaved);
dialog.addEventListener("click", (event) => {
  if (
    event.target.closest(
      '[data-action="removeLine"], [data-action="removeTime"]',
    )
  )
    markUnsaved();
});
dialog.addEventListener("cancel", (event) => {
  // A file field also emits this event, which bubbles.
  if (event.target !== dialog || !unsaved) return;
  event.preventDefault();
  dismiss().catch(report);
});
dialog.addEventListener("close", () => {
  unsaved = false;
});
/**
 * Fills and opens the shared dialog. `footer` replaces the default Cancel and
 * Save actions; `extra` adds a secondary action before them.
 */
function modal(
  title,
  body,
  save,
  label = "Enregistrer",
  extra = "",
  { heading = esc(title), footer = "" } = {},
) {
  const actions = save
    ? (extra ? `<div class="modal-extra">${extra}</div>` : "") +
      button("close", "Annuler") +
      `<button class="nz-button nz-button-primary" type="submit" form="dialog-form">${label}</button>`
    : footer;
  dialog.innerHTML =
    `<div class="nz-dialog-header"><h2 id="dialog-title" tabindex="-1" autofocus>${heading}</h2>${round("dismiss", "X", "", "Fermer")}</div>` +
    `<form class="nz-form-panel" id="dialog-form">${body}<div class="nz-alert nz-alert-error" role="alert"></div></form>` +
    (actions ? `<footer class="nz-dialog-actions">${actions}</footer>` : "");
  const form = dialog.querySelector("form");
  initFields(form);
  unsaved = false;
  form.onsubmit = (e) => {
    e.preventDefault();
    if (save)
      run(async () => {
        await save(Object.fromEntries(new FormData(form)), form);
        if (form.isConnected) close();
      });
  };
  if (dialog.open) dialog.querySelector("h2").focus();
  else dialog.showModal();
  overlayOpened();
  reminders.schedule();
  return form;
}
function current() {
  if (ui.offline) return "courses";
  const [route, key] = location.hash.slice(1).split("/");
  // The recipe editor lives in the URL so that a refresh keeps the same page.
  if (route === "editer-recette" && ui.recipeEdit?.key !== (key || null))
    ui.recipeEdit = { key: key || null };
  if (route === "choisir-repas" && !ui.mealSelection) restoreMealSelection();
  return Object.hasOwn(pages, route) ? route : "jour";
}
// The meal choice is encoded in the URL as date/slot/replace/origin, followed
// by "mange" when the meal has already been eaten.
function restoreMealSelection() {
  const parts = location.hash.slice(1).split("/").slice(1);
  if (parts.length !== 4 && parts.length !== 5) return;
  const [date, slot, replace, origin, eaten] = parts.map(decodeURIComponent);
  if (!date || !slot) return;
  ui.mealSelection = {
    date,
    slot,
    replace,
    origin: origin || "semaine",
    eaten: eaten === "mange",
  };
}
/** The state of the account and its data, worded by the design system where it covers the case. */
function describeStorage() {
  const states = window.nicolabzComponents.syncStates;
  if (ui.saving === "drive")
    return {
      ...states.syncing,
      detail: "Synchronisation manuelle avec Drive en cours.",
    };
  if (ui.saving === "local")
    return {
      ...states.syncing,
      detail: "Enregistrement sur cet appareil en cours.",
    };
  if (ui.offline || !navigator.onLine)
    return {
      ...states.offline,
      detail: "Données enregistrées sur cet appareil ; Drive est inaccessible.",
    };
  if (ui.key === "demo")
    return {
      label: "Mode démo",
      tone: null,
      detail: "Données de démonstration enregistrées sur cet appareil.",
    };
  if (!ui.key?.startsWith("user:"))
    return {
      ...states.local,
      detail: "Données enregistrées sur cet appareil.",
    };
  if (ui.driveConnected === null)
    return {
      ...states.unavailable,
      detail:
        "Données locales conservées ; la connexion Drive n’a pas pu être vérifiée.",
    };
  if (!ui.driveConnected)
    return {
      ...states.driveRequired,
      detail: "Données locales ; Drive n’est pas autorisé.",
    };
  // Not "synced": synchronization is manual, so local changes may be newer.
  return {
    ...states.connected,
    detail: "Drive autorisé ; la synchronisation est manuelle.",
  };
}
function renderStorageStatus() {
  const status = document.querySelector("#storage-status");
  if (!ui.record && !ui.saving) {
    status.hidden = true;
    return;
  }
  const { label, tone, detail } = describeStorage();
  status.hidden = false;
  status.dataset.state = tone ?? "";
  document.querySelector("#storage-status-label").textContent = label;
  const mode = document.querySelector("#profile-storage-mode");
  if (mode) mode.textContent = label + " · " + detail;
  const persistence = document.querySelector("#profile-persistence");
  if (persistence) {
    const messages = {
      checking: "Vérification de la protection du stockage local…",
      granted: "Stockage persistant activé. Conserve une sauvegarde externe.",
      denied:
        "Stockage persistant non accordé. Exporte régulièrement tes données.",
      unsupported:
        "Stockage persistant non disponible. Exporte régulièrement tes données.",
      error:
        "Protection du stockage impossible à vérifier. Exporte régulièrement tes données.",
    };
    persistence.textContent = messages[ui.persistence];
  }
}
function googleItems() {
  if (!ui.key.startsWith("user:"))
    return navItem("login", "UserRound", "Connexion Google");
  const drive =
    ui.driveConnected === null
      ? navItem("checkDrive", "RefreshCw", "Revérifier la connexion")
      : ui.driveConnected
        ? navItem("sync", "RefreshCw", "Synchroniser")
        : navItem("consent", "Cloud", "Autoriser Google Drive");
  return drive + navItem("confirmLogout", "LogOut", "Se déconnecter de Google");
}
function renderAccountMenu() {
  const name = String(ui.owner);
  document.querySelector("#account-panel").innerHTML =
    '<div class="nz-profile-heading"><strong>' +
    esc(name) +
    '</strong><small id="profile-storage-mode"></small><small id="profile-persistence"></small></div><hr>' +
    (ui.offline ? "" : navItem("go", "Settings", "Paramètres", "parametres")) +
    (ui.offline || ui.logoutPending ? "" : googleItems()) +
    (ui.offline
      ? navItem("connect", "RefreshCw", "Revérifier la session") +
        navItem("guest", "LogOut", "Fermer cet espace")
      : "");
  renderStorageStatus();
  document.querySelector(".nz-profile-trigger").innerHTML = avatar(
    name,
    ui.picture,
  );
}
async function withSaving(kind, operation) {
  const previous = ui.saving;
  ui.saving = kind;
  renderStorageStatus();
  try {
    return await operation();
  } finally {
    ui.saving = previous;
    renderStorageStatus();
  }
}
const writeRecord = (key, previous, changes) =>
  withSaving("local", () => write(key, previous, changes));
const coverObserver = new IntersectionObserver(
  (entries) => {
    for (const { target, isIntersecting } of entries) {
      if (!isIntersecting || !target.isConnected) continue;
      coverObserver.unobserve(target);
      loadCover(target, ui.key).catch(() => toast("Photo indisponible."));
    }
  },
  { rootMargin: "250px" },
);
let releaseTargets;
function bindResults(view) {
  releaseTargets?.();
  releaseTargets =
    view === "reserves"
      ? bindReserveMoves(main.querySelector("#results"), ctx)
      : null;
  observeCovers();
}
function observeCovers() {
  coverObserver.disconnect();
  for (const cover of main.querySelectorAll("[data-cover]"))
    coverObserver.observe(cover);
}
function render() {
  if (!ui.record) return;
  const view = current();
  const parentOf = {
    ingredients: "recettes",
    "editer-recette": "recettes",
    "choisir-repas": ui.mealSelection?.origin ?? "semaine",
  };
  const active = parentOf[view] ?? view;
  shown = { view, parent: parentOf[view] };
  if (view === "courses")
    sessionStorage.setItem("batch:date:" + ui.key, ui.date);
  document.querySelector(".nz-top-nav").innerHTML = navigation
    .filter(([key]) => !ui.offline || key === "courses")
    .map(
      ([key, symbol, title]) =>
        '<a class="nz-nav-link" href="#' +
        key +
        '" ' +
        (active === key ? 'aria-current="page"' : "") +
        ">" +
        icon(symbol) +
        "<span>" +
        title +
        "</span></a>",
    )
    .join("");
  renderAccountMenu();
  const banner = ui.logoutPending
    ? "Déconnexion Google non confirmée. " + button("logout", "Réessayer")
    : ui.offline
      ? "Courses hors ligne · " + button("connect", "Vérifier ma session")
      : "";
  if (weightChart) {
    weightChart.destroy();
    weightChart = null;
  }
  if (calorieChart) {
    calorieChart.destroy();
    calorieChart = null;
  }
  disposePhotoEditor(main);
  main.innerHTML =
    (banner
      ? '<div class="nz-alert nz-alert-warning banner">' + banner + "</div>"
      : "") + pages[view](state(), ui);
  initFields(main);
  bindResults(view);
  const editor = main.querySelector(".recipe-form");
  if (editor) initPhotoEditor(editor, ui.key, ui.recipeEdit.key).catch(report);
  const canvas = document.querySelector("#weight-chart");
  if (canvas)
    weightChart = createWeightChart(
      canvas,
      state().weights,
      ui.date,
      ui.span,
      (date) => run(() => actions.openDay(date)),
    );
  const calorieCanvas = document.querySelector("#calorie-chart");
  if (calorieCanvas)
    calorieChart = createCalorieChart(
      calorieCanvas,
      state(),
      ui.date,
      ui.span,
      ui.metric,
      (date) => run(() => actions.openDay(date)),
    );
  for (const key of ["query", "metric", "span"]) {
    const control = document.getElementById(key);
    if (!control) continue;
    control.addEventListener(key === "query" ? "input" : "change", (event) => {
      const { value } = event.target;
      ui[key] = key === "span" ? Number(value) : value;
      if (key !== "query") {
        render();
        if (key === "span")
          main.querySelector("#span input:checked").focus({
            preventScroll: true,
          });
        return;
      }
      const template = document.createElement("template");
      template.innerHTML = pages[view](state(), ui);
      document
        .querySelector("#results")
        .replaceWith(template.content.querySelector("#results"));
      bindResults(view);
    });
  }
  reminders.schedule();
}
async function commit(change, date, photo) {
  const data = structuredClone(state());
  change(data);
  ui.record = await writeRecord(ui.key, ui.record, { data, photo });
  if (date) ui.date = date;
  render();
}
async function remove(title, detail, label, change) {
  if (await askDanger(title, detail, label)) {
    await commit(change);
    close();
  }
}
function go(view) {
  close();
  if (location.hash === "#" + view) render();
  else navigate(view);
}
function showToday() {
  const row = main.querySelector(".week-row.now");
  if (!row) return;
  const { top, bottom } = row.getBoundingClientRect();
  const { scrollPaddingBottom } = getComputedStyle(document.documentElement);
  const visibleEnd = innerHeight - (parseFloat(scrollPaddingBottom) || 0);
  if (top < 0 || bottom > visibleEnd)
    row.scrollIntoView({ block: "start", behavior: "instant" });
}
const calendarBounds = { min: "1900-01-01", max: "2199-12-31" };
function setDate(date) {
  if (date < calendarBounds.min || date > calendarBounds.max) return;
  ui.date = date;
  render();
}
function openCalendar() {
  const form = modal("Choisir une date", '<div class="nz-calendar"></div>');
  const container = form.querySelector(".nz-calendar");
  const calendar = initializeCalendar(container, {
    value: ui.date,
    mode: ui.calendarMode,
    locale: "fr-FR",
    ...calendarBounds,
  });
  container.addEventListener("nz-calendar-change", (event) => {
    setDate(event.detail.value);
    close();
  });
  // Selecting the current date again does not emit a change event.
  container.addEventListener("click", (event) => {
    if (
      dialog.open &&
      event.target.closest("[data-date], .nz-calendar-toolbar button")
    )
      close();
  });
  dialog.addEventListener(
    "close",
    () => {
      ui.calendarMode = calendar.getMode();
      calendar.destroy();
    },
    { once: true },
  );
}
const actions = {
  filter(key) {
    ui.filter = key;
    render();
    const chip = main.querySelector('.nz-chip[aria-pressed="true"]');
    chip.focus({ preventScroll: true });
    chip.scrollIntoView({ block: "nearest", inline: "center" });
  },
  filterReserve(place) {
    ui.filter = place;
    render();
    const bar = main.querySelector(".reserve-targets");
    bar.querySelector('[aria-pressed="true"]').focus({ preventScroll: true });
    bar.scrollIntoView({ block: "nearest" });
  },
  close,
  dismiss,
  go,
  shift: (n) => setDate(add(ui.date, +n)),
  date: openCalendar,
  thisWeek() {
    setDate(dateKey());
    showToday();
    main.querySelector(".now .day-label").focus({ preventScroll: true });
  },
  openDay(d) {
    setDate(d);
    go("jour");
  },
};
const ctx = {
  startupStatus(message) {
    if (!ui.record) main.textContent = message;
  },
  run,
  ui,
  state,
  modal,
  commit,
  close,
  toast,
  render,
  current,
  remove,
  actions,
  write: writeRecord,
  withSaving,
  renderAccountMenu,
};
const account = profile(ctx);
const reminders = waterReminders(ctx, dialog);
Object.assign(
  actions,
  dishes(ctx),
  mealActions(ctx),
  shoppingActions(ctx),
  preferences(ctx),
  waterActions(ctx),
  reminders.actions,
  account,
);
document.querySelector("[data-theme-moon]").innerHTML = icon("Moon");
document.querySelector("[data-theme-sun]").innerHTML = icon("Sun");
window.nicolabzTheme.initializeToggle(
  document.querySelector("[data-theme-toggle]"),
);
window.nicolabzSelectMenu.initializeSelectMenus();
initializeBackground();
window.nicolabzComponents.initializeDropdown(
  document.querySelector("#account-menu"),
);
// Serialize rapid taps inside the existing exclusive action runner.
const glassQueue = [];
function queueGlass(delta) {
  if (reminders.rollDay()) render();
  const now = new Date();
  const entry = { profile: ui.key, date: ui.date, delta, now };
  if (glassQueue.length) {
    glassQueue.push(entry);
    return;
  }
  run(async () => {
    glassQueue.push(entry);
    try {
      while (glassQueue.length) {
        const item = glassQueue[0];
        requireThat(item.profile === ui.key && !ui.offline, "Profil modifié.");
        await actions.water(item.delta, item.date, item.now);
        glassQueue.shift();
      }
    } finally {
      glassQueue.length = 0;
    }
  });
}
document.addEventListener("click", (e) => {
  const el = e.target.closest("[data-action]");
  if (!el) return;
  if (
    ui.offline &&
    ![
      "close",
      "dismiss",
      "account",
      "guest",
      "connect",
      "shift",
      "date",
      "detail",
      "check",
      "unpack",
      "extra",
      "editExtra",
      "deleteExtra",
    ].includes(el.dataset.action)
  )
    return;
  if (el.dataset.action === "water") return queueGlass(+el.dataset.key);
  run(() => actions[el.dataset.action](el.dataset.key, el));
});
document.addEventListener("change", (e) => {
  const line = e.target.closest?.(".food-line");
  if (!line || e.target.name !== "food") return;
  line.querySelector(".food-unit").textContent =
    JSON.parse(line.dataset.units)[e.target.value] ?? "";
});
document.addEventListener("submit", (e) => {
  const form = e.target.closest("form[data-submit]");
  if (!form) return;
  e.preventDefault();
  run(() =>
    actions[form.dataset.submit](Object.fromEntries(new FormData(form)), form),
  );
});
function dirtyRecipe() {
  return main.querySelector(".recipe-form[data-dirty]");
}
function markRecipeDirty(event) {
  const form = event.target.closest(".recipe-form");
  if (form) form.dataset.dirty = "true";
}
main.addEventListener("input", markRecipeDirty);
main.addEventListener("change", markRecipeDirty);
main.addEventListener(
  "click",
  (event) => {
    if (event.target.closest('[data-action="removeLine"]'))
      markRecipeDirty(event);
  },
  true,
);
window.addEventListener("beforeunload", (event) => {
  if (!dirtyRecipe()) return;
  event.preventDefault();
  event.returnValue = true;
});
history.scrollRestoration = "manual";
initializeOverlayHistory([dialog, document.querySelector("#question")]);
const markVisited = () => history.replaceState({ visited: true }, "");
window.addEventListener("hashchange", async (event) => {
  const recipe = dirtyRecipe();
  if (recipe) {
    // Stay on the recipe while the question is open.
    const destination = location.hash;
    history.replaceState(null, "", event.oldURL);
    const leave = await askDanger(
      "Quitter sans enregistrer ?",
      "Les modifications de la recette seront perdues.",
      "Quitter",
    );
    if (!leave) return;
    delete recipe.dataset.dirty;
    navigate(destination.slice(1));
    return;
  }
  if (!ui.record) return;
  ui.views[shown.view] = {
    query: ui.query,
    filter: ui.filter,
    top: window.scrollY,
  };
  // Going back restores the page as it was. Opening it anew starts fresh.
  const view = current();
  const returning = history.state?.visited || shown.parent === view;
  const saved = returning ? ui.views[view] : undefined;
  ui.filter = saved?.filter ?? "";
  ui.query = saved?.query ?? "";
  endBackgroundPreview();
  close();
  markVisited();
  render();
  window.scrollTo({ top: saved?.top ?? 0, behavior: "instant" });
  if (!saved && view === "semaine") showToday();
});
window.addEventListener("storage", (e) => {
  if (
    (e.key === "batch:pending-logout" && ui.logoutPending) ||
    (["batch:google", "batch:offline"].includes(e.key) &&
      ui.key?.startsWith("user:"))
  )
    location.reload();
});
window.addEventListener("focus", () => {
  if (!busy && !ui.offline) account.refresh().catch(report);
});
window.addEventListener("offline", renderStorageStatus);
window.addEventListener("nicolabz-theme-change", () => {
  if (weightChart) updateWeightChartTheme(weightChart);
  if (calorieChart) updateCalorieChartTheme(calorieChart);
});
window.addEventListener("online", () => {
  renderStorageStatus();
  if (!busy) run(account.refresh);
});
window.addEventListener("pageshow", (e) => {
  if (e.persisted) location.reload();
});
if (!history.state?.overlay) markVisited();
account
  .start()
  .then(() => {
    if (current() === "semaine") showToday();
  })
  .catch((error) => {
    main.textContent =
      "Impossible d’ouvrir cet espace. Les données sont conservées. " +
      error.message;
  });
async function enablePersistentStorage() {
  try {
    ui.persistence = await requestPersistentStorage(navigator.storage);
  } catch (error) {
    ui.persistence = "error";
    console.warn("Could not request persistent storage:", error);
  }
  renderStorageStatus();
}
enablePersistentStorage();
if ("serviceWorker" in navigator && location.port !== "8083")
  navigator.serviceWorker
    .register("./sw.js")
    .catch(() => toast("Installation hors ligne impossible."));
