import {
  createElement,
  CookingPot,
  Droplet,
  Settings2,
  Plus,
  Minus,
  Sun,
  CalendarDays,
  BookOpen,
  Refrigerator,
  ShoppingBasket,
  Settings,
  UserRound,
  ChevronLeft,
  ChevronRight,
  Check,
  Heart,
  Clock,
  Utensils,
  ChartLine,
  Target,
  ChartColumn,
  Scale,
  Moon,
  Cloud,
  RefreshCw,
  SlidersHorizontal,
  ChevronDown,
  Leaf,
  Flame,
  Search,
  Trash2,
  Pencil,
  PackageCheck,
  Database,
  FileJson,
  Download,
  History,
  LockKeyhole,
  Store,
  X,
  ArrowLeftRight,
  CircleMinus,
  CircleCheck,
  Snowflake,
  Archive,
  MapPin,
  GripVertical,
  LayoutGrid,
  Undo2,
} from "lucide";
import { dateOf, add, dateKey, slots } from "../core/model.js";
const symbols = {
  CookingPot,
  Droplet,
  Settings2,
  Plus,
  Minus,
  Sun,
  CalendarDays,
  BookOpen,
  Refrigerator,
  ShoppingBasket,
  Settings,
  UserRound,
  ChevronLeft,
  ChevronRight,
  Check,
  Heart,
  Clock,
  Utensils,
  ChartLine,
  Target,
  ChartColumn,
  Scale,
  Moon,
  Cloud,
  RefreshCw,
  SlidersHorizontal,
  ChevronDown,
  Leaf,
  Flame,
  Search,
  Trash2,
  Pencil,
  PackageCheck,
  Database,
  FileJson,
  Download,
  History,
  LockKeyhole,
  Store,
  X,
  ArrowLeftRight,
  CircleMinus,
  CircleCheck,
  Snowflake,
  Archive,
  MapPin,
  GripVertical,
  LayoutGrid,
  Undo2,
};
export const icon = (name) => {
  const filled = name.endsWith("Filled");
  const svg = createElement(symbols[filled ? name.slice(0, -6) : name], {
    class: filled ? "nz-icon nz-icon-filled" : "nz-icon",
    "aria-hidden": "true",
  });
  return svg.outerHTML;
};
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
const buttonStyles = {
  primary: "nz-button-primary",
  square: "nz-button-secondary nz-icon-button",
  plain: "nz-button-ghost",
  item: "nz-button-secondary nz-list-row",
  append: "nz-button-ghost nz-icon-button nz-control-sm",
};
const buttonClass = (style) => {
  const tokens = style ? style.split(" ").filter(Boolean) : [];
  const needsDefault = !tokens.some((t) => t in buttonStyles);
  return ["nz-button", needsDefault ? "nz-button-secondary" : ""]
    .concat(tokens.map((t) => buttonStyles[t] ?? t))
    .filter(Boolean)
    .join(" ");
};
export const button = (action, label, key = "", style = "", title = "") =>
  `<button type="button" data-action="${action}" data-key="${esc(key)}" class="${buttonClass(style)}" ${title ? 'aria-label="' + esc(title) + '" title="' + esc(title) + '"' : ""}>${label}</button>`;
export const small = (action, symbol, key, title) =>
  button(action, icon(symbol), key, "square", title);
export const primary = (action, label, key = "") =>
  button(action, label, key, "primary");
const badgeStyles = { mint: "nz-badge-success", gold: "nz-badge-warning" };
export const badge = (label, style = "") =>
  `<span class="nz-badge ${badgeStyles[style] ?? ""}">${esc(label)}</span>`;
export const empty = (message) => `<p class="empty">${message}</p>`;
export const dishIcon = (dish) =>
  `<span class="dish-icon">${icon(dish ? "CookingPot" : "Utensils")}</span>`;
export const head = (title, tools = "", sub = "") =>
  `<div class="nz-page-header"><div><h1>${title}</h1>${sub ? "<p>" + sub + "</p>" : ""}</div><div class="nz-page-actions nz-form-panel">${tools}</div></div>`;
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
// Portion counter: [-] value [+]. The step buttons are handled by the `step` action.
export const stepper = (
  label,
  name,
  value = "",
  { min = 0.000001, step = null } = {},
) =>
  `<div class="stepper-field"><span class="nz-field-label">${esc(label)}</span>
    <div class="nz-stepper" role="group" aria-label="${esc(label)}">
      <button type="button" class="nz-button nz-button-secondary nz-icon-button" data-decrement aria-label="Diminuer">−</button>
      <input type="number" aria-label="${esc(label)}" name="${name}" value="${esc(value)}" min="${min}" step="${step ?? "any"}" data-step="${step ?? 0.5}" inputmode="${step === 1 ? "numeric" : "decimal"}" required>
      <button type="button" class="nz-button nz-button-secondary nz-icon-button" data-increment aria-label="Augmenter">+</button>
    </div></div>`;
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
// The hidden input carries the selection; custom text is optional.
export const combo = (
  label,
  name,
  items,
  current = "",
  {
    required = true,
    placeholder = "Rechercher…",
    bare = false,
    allowCustom = false,
  } = {},
) => {
  const entries = items.map((i) => (Array.isArray(i) ? i : [i, i]));
  const selected = entries.find(([v]) => v === current);
  const text = (extra = "") =>
    `<input type="text" class="combo-input" role="combobox" aria-autocomplete="list" aria-expanded="false" autocomplete="off" placeholder="${esc(placeholder)}" value="${esc(selected?.[1])}" ${required ? "required" : ""} ${extra}>`;
  return (
    `<div class="nz-combobox" data-items="${esc(JSON.stringify(entries))}"${allowCustom ? ' data-allow-custom="true"' : ""}>` +
    (bare ? text(`aria-label="${esc(label)}"`) : field(label, text())) +
    `<input type="hidden" name="${name}" value="${esc(selected?.[0])}">` +
    '<wa-popup placement="bottom-start" flip shift sync="width" auto-size="vertical" auto-size-padding="8">' +
    `<ul role="listbox" aria-label="${esc(label)}" hidden></ul></wa-popup><small role="status"></small></div>`
  );
};
// One ingredient row: searchable name, quantity and the unit of the chosen
// food. `units` maps a food id to its unit and is kept on the row so the unit
// follows the selection (see the change listener in app.js).
export const foodLine = (entries, units, line = {}) =>
  `<div class="ingredient food-line" data-units="${esc(JSON.stringify(units))}">` +
  '<div class="food-field">' +
  combo("Ingrédient", "food", entries, line.food, {
    required: false,
    bare: true,
  }) +
  '<span class="food-qty">' +
  `<input type="number" name="qty" aria-label="Quantité" min="0" step="any" value="${esc(line.qty)}">` +
  `<span class="food-unit">${esc(units[line.food])}</span></span></div>` +
  small("removeLine", "X", "", "Retirer") +
  "</div>";
export const toggle = (label, name, on = false) =>
  `<label class="nz-switch"><span>${esc(label)}</span><input type="checkbox" role="switch" name="${name}" ${on ? "checked" : ""}></label>`;
export const checkbox = (label, name, on = false) =>
  `<label class="nz-choice"><input type="checkbox" name="${name}" ${on ? "checked" : ""}>${esc(label)}</label>`;
export const row = (...fields) =>
  '<div class="fields">' + fields.join("") + "</div>";
export const when = (d, slot) =>
  row(day("Date", d), select("Repas", "slot", slots, slot));
export const optional = (v) => (v === "" ? null : Number(v));

export function placeIcon(place) {
  const symbols = {
    Frigo: "Refrigerator",
    Congélateur: "Snowflake",
    Placard: "Archive",
  };
  return icon(Object.hasOwn(symbols, place) ? symbols[place] : "MapPin");
}
