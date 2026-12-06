import {
  createElement,
  CookingPot,
  Sun,
  CalendarDays,
  BookOpen,
  Refrigerator,
  ShoppingBasket,
  Settings,
  UserRound,
  ChevronLeft,
  ChevronRight,
  Plus,
  Check,
  Heart,
  Clock,
  Utensils,
  ChartLine,
  Scale,
  Moon,
  Cloud,
  Leaf,
  Flame,
  Search,
  Trash2,
  Pencil,
  PackageCheck,
  X,
} from "lucide";
import { dateOf, add, dateKey, slots } from "../core/model.js";
const symbols = {
  CookingPot,
  Sun,
  CalendarDays,
  BookOpen,
  Refrigerator,
  ShoppingBasket,
  Settings,
  UserRound,
  ChevronLeft,
  ChevronRight,
  Plus,
  Check,
  Heart,
  Clock,
  Utensils,
  ChartLine,
  Scale,
  Moon,
  Cloud,
  Leaf,
  Flame,
  Search,
  Trash2,
  Pencil,
  PackageCheck,
  X,
};
export const icon = (name) =>
  createElement(symbols[name], { width: 18, height: 18, "aria-hidden": "true" })
    .outerHTML;
export const esc = (str) =>
  String(str ?? "").replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ],
  );
export const fmt = (d, options = { day: "numeric", month: "short" }) =>
  dateOf(d).toLocaleDateString("fr-FR", options);
export const num = (n) =>
  Number(n).toLocaleString("fr-FR", { maximumFractionDigits: 3 });
export const kcal = (n) =>
  n == null ? "kcal inconnues" : num(Math.round(n)) + " kcal";
export const qty = (q, unit) =>
  q === null
    ? "Quantité inconnue"
    : num(q) +
      " " +
      unit +
      (q >= 2 && ["boîte", "unité", "portion"].includes(unit) ? "s" : "");
export const button = (action, label, key = "", style = "", title = "") =>
  `<button type="button" data-action="${action}" data-key="${esc(key)}" class="${style}" ${title ? 'aria-label="' + esc(title) + '" title="' + esc(title) + '"' : ""}>${label}</button>`;
export const small = (action, symbol, key, title) =>
  button(action, icon(symbol), key, "square", title);
export const primary = (action, label, key = "") =>
  button(action, label, key, "primary");
export const badge = (label, style = "") =>
  `<span class="badge ${style}">${esc(label)}</span>`;
export const empty = (message) => `<p class="empty">${message}</p>`;
export const photo = (d) =>
  d?.photo
    ? `<img class="photo" alt="" src="${d.photo.length === 1 ? "photos/" + d.photo + ".webp" : esc(d.photo)}">`
    : `<span class="photo placeholder">${icon(d ? "CookingPot" : "Utensils")}</span>`;
export const head = (title, tools = "", sub = "") =>
  `<div class="heading"><div><h1>${title}</h1>${sub ? "<p>" + sub + "</p>" : ""}</div><div class="tools">${tools}</div></div>`;
export function dates(d, weekly = true) {
  const caption = weekly
    ? fmt(d) +
      " - " +
      fmt(add(d, 6), { day: "numeric", month: "short", year: "numeric" })
    : fmt(d, {
        weekday: "short",
        day: "numeric",
        month: "short",
        year: "numeric",
      });
  return `<div class="dates">${small("shift", "ChevronLeft", weekly ? -7 : -1, "Précédent")}${button("date", caption, d, "plain")}${small("shift", "ChevronRight", weekly ? 7 : 1, "Suivant")}</div>`;
}
export const field = (label, control) =>
  `<label>${esc(label)}${control}</label>`;
export const input = (
  label,
  name,
  value = "",
  type = "text",
  attrs = "required",
) =>
  field(
    label,
    `<input type="${type}" name="${name}" value="${esc(value)}" ${attrs}>`,
  );
export const number = (label, name, value = "", optional = false) =>
  input(
    label,
    name,
    value,
    "number",
    'min="0" step="any" ' + (optional ? "" : "required"),
  );
export const day = (
  label,
  value = dateKey(),
  name = "date",
  optional = false,
) =>
  input(
    label,
    name,
    value,
    "date",
    'min="1900-01-01" max="2199-12-31" ' + (optional ? "" : "required"),
  );
export const options = (items, current) =>
  items
    .map((item) => {
      const [v, label] = Array.isArray(item) ? item : [item, item];
      return `<option value="${esc(v)}" ${v === current ? "selected" : ""}>${esc(label)}</option>`;
    })
    .join("");
export const select = (label, name, items, current) =>
  field(label, `<select name="${name}">${options(items, current)}</select>`);
export const checkbox = (label, name, on = false) =>
  `<label class="check"><input type="checkbox" name="${name}" ${on ? "checked" : ""}>${esc(label)}</label>`;
export const row = (...fields) =>
  '<div class="fields">' + fields.join("") + "</div>";
export const when = (d, slot) =>
  row(day("Date", d), select("Repas", "slot", slots, slot));
export const optional = (v) => (v === "" ? null : Number(v));
