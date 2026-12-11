// Generic week/month calendar picker. See new-element.md: the Nicolabz
// Design System has no date-picker/calendar component, so this is
// implemented locally with existing tokens and the shared
// `nz-button`/`nz-icon-button` controls. Pure rendering only; see
// core/model.js (monthGrid, weekOf, addMonths) for the date math and
// src/ui/app.js for the action wiring (date/calendarNav/calendarDay/now).
import {
  monthGrid,
  weekOf,
  addMonths,
  add,
  dateKey,
  dateOf,
} from "../core/model.js";
import { button, small, esc, fmt } from "./components.js";
const weekdays = ["Lun", "Mar", "Mer", "Jeu", "Ven", "Sam", "Dim"];
const monthLabel = (d) =>
  dateOf(d).toLocaleDateString("fr-FR", { month: "long", year: "numeric" });
function dayButton(d, today, selected, dim) {
  const classes = [
    "square",
    "nz-control-sm",
    "calendar-day",
    dim ? "outside" : "",
    d === today ? "today" : "",
    d === selected ? "selected" : "",
  ]
    .filter(Boolean)
    .join(" ");
  return button(
    "calendarDay",
    String(Number(d.slice(-2))),
    d,
    classes,
    fmt(d, { weekday: "long", day: "numeric", month: "long", year: "numeric" }),
  );
}
export function calendar(anchor, selected, mode = "week") {
  const today = dateKey();
  const [prevAnchor, nextAnchor] =
    mode === "month"
      ? [addMonths(anchor, -1), addMonths(anchor, 1)]
      : [add(anchor, -7), add(anchor, 7)];
  const nav =
    '<div class="calendar-nav">' +
    small("calendarNav", "ChevronLeft", mode + ":" + prevAnchor, "Précédent") +
    "<strong>" +
    esc(monthLabel(anchor)) +
    "</strong>" +
    small("calendarNav", "ChevronRight", mode + ":" + nextAnchor, "Suivant") +
    "</div>";
  const toggle =
    '<div class="calendar-toggle" role="group" aria-label="Affichage du calendrier">' +
    button(
      "calendarNav",
      "Semaine",
      "week:" + anchor,
      "calendar-toggle-option" + (mode === "week" ? " active" : ""),
    ) +
    button(
      "calendarNav",
      "Mois",
      "month:" + anchor,
      "calendar-toggle-option" + (mode === "month" ? " active" : ""),
    ) +
    "</div>";
  const head =
    '<div class="calendar-grid calendar-weekdays">' +
    weekdays.map((w) => "<span>" + w + "</span>").join("") +
    "</div>";
  const body =
    mode === "month"
      ? (() => {
          const grid = monthGrid(anchor);
          return grid.weeks
            .map(
              (week) =>
                '<div class="calendar-grid">' +
                week
                  .map((d) =>
                    dayButton(
                      d,
                      today,
                      selected,
                      dateOf(d).getMonth() !== grid.month,
                    ),
                  )
                  .join("") +
                "</div>",
            )
            .join("");
        })()
      : '<div class="calendar-grid">' +
        weekOf(anchor)
          .map((d) => dayButton(d, today, selected, false))
          .join("") +
        "</div>";
  return (
    '<div class="calendar-picker">' +
    nav +
    toggle +
    head +
    body +
    button("now", "Aujourd’hui") +
    "</div>"
  );
}
