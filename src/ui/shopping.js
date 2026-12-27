import {
  shopping,
  monday,
  checkItem,
  id,
  find,
  requireThat,
  stock,
} from "../core/model.js";
import {
  button,
  primary,
  dates,
  esc,
  qty,
  icon,
  empty,
  head,
  number,
  row,
  select,
  combo,
  round,
  checkToggle,
  panel,
  count,
  progress,
  rowList,
} from "./components.js";
import { openStorage } from "./storage.js";
import { foodOptions } from "./dishes.js";

const matchingFoods = (foods, name) =>
  foods.filter((food) => food.name.toLowerCase() === name.trim().toLowerCase());

export function courses(s, ui) {
  const week = monday(ui.date),
    items = shopping(s, week);
  const checked = items.filter((i) => i.checked);
  function row(item) {
    const name = esc(item.name);
    const copy = `<span class="nz-row-copy"><strong>${name}</strong>${item.inCart ? `<small>En plus des ${qty(item.inCart, item.unit)} au panier</small>` : ""}</span><span class="nz-row-amount">${qty(item.qty, item.unit)}</span>`;
    if (item.verify)
      return `<li>${button("detail", copy + icon("ChevronRight"), item.key, "item")}</li>`;
    return `<li class="purchase">${checkToggle("check", item.key, item.name, !!item.checked)}${copy}${round("detail", "ChevronRight", item.key, "Détail de " + item.name)}</li>`;
  }
  const group = (title, rows) =>
    rows.length
      ? panel(esc(title), rowList(rows.map(row)), count(rows.length))
      : "";
  const aisles = new Set([...s.settings.aisles, ...items.map((i) => i.aisle)]);
  return (
    head(
      "Mes courses",
      dates(week) + primary("extra", icon("Plus") + " Ajouter un article"),
    ) +
    '<div class="nz-panel-stack">' +
    (items.length
      ? `<div class="nz-panel nz-panel-compact"><div class="between"><strong>${checked.length} sur ${items.length} cochés</strong>${checked.length ? primary("unpack", icon("PackageCheck") + " Ranger mes achats") : ""}</div>${progress("Articles cochés", checked.length, items.length)}</div>`
      : empty(
          "Rien à acheter pour les préparations de cette semaine.",
          "ShoppingBasket",
        )) +
    group(
      "À vérifier chez moi",
      items.filter((i) => i.verify),
    ) +
    [...aisles]
      .map((a) =>
        group(
          a,
          items.filter((i) => !i.checked && !i.verify && i.aisle === a),
        ),
      )
      .join("") +
    group("Dans le panier", checked) +
    "</div>"
  );
}
export function shoppingActions(ctx) {
  const { ui, state, modal, commit } = ctx;
  const week = () => monday(ui.date);
  const lookup = (key) => shopping(state(), week()).find((i) => i.key === key);
  // Without an item, the form adds a new article to the week.
  function articleForm(item) {
    const s = state();
    const form = modal(
      item ? "Modifier l’article" : "Ajouter un article",
      combo("Article", "food", foodOptions(s), item?.food, {
        placeholder: "Cherche ou saisis un article",
        allowCustom: true,
      }) +
        '<small id="article-status" role="status" aria-live="polite"></small>' +
        '<div id="custom" hidden>' +
        row(
          select("Unité", "unit", ["unité", "boîte", "g", "ml"], item?.unit),
          select("Rayon", "aisle", s.settings.aisles, item?.aisle),
        ) +
        "</div>" +
        number("Quantité à acheter", "qty", item?.qty ?? 1) +
        "<p>Les articles ajoutés peuvent être rangés dans tes réserves.</p>",
      (v) =>
        commit((s) => {
          const name = form.querySelector(".combo-input").value.trim();
          requireThat(
            v.food || (name && name.length <= 160),
            "Saisis un nom de 160 caractères maximum.",
          );
          const matches = v.food ? [] : matchingFoods(s.foods, name);
          requireThat(
            matches.length <= 1,
            "Plusieurs articles portent ce nom. Sélectionne une unité dans la liste.",
          );
          let f = v.food ? find(s.foods, v.food) : matches[0];
          if (!f) {
            f = { id: id(), name, unit: v.unit, aisle: v.aisle, kcal: null };
            s.foods.push(f);
          }
          const article = {
            food: f.id,
            name: f.name,
            unit: f.unit,
            aisle: f.aisle,
            qty: +v.qty,
          };
          if (item) Object.assign(find(s.extras, item.id), article);
          else s.extras.push({ id: id(), week: week(), ...article });
        }),
    );
    const text = form.querySelector(".combo-input");
    const custom = form.querySelector("#custom");
    const status = form.querySelector("#article-status");
    const update = (typing = false) => {
      const name = text.value.trim();
      const matches = matchingFoods(state().foods, name);
      const selected = !typing && form.elements.food.value;
      custom.hidden = !!selected || !name || matches.length > 0;
      status.textContent =
        selected || !name
          ? ""
          : matches.length > 1
            ? "Plusieurs articles portent ce nom. Sélectionne une unité dans la liste."
            : matches.length === 1
              ? "Article existant dans le dictionnaire."
              : "Article inexistant : il sera ajouté au dictionnaire.";
    };
    text.oninput = () => update(true);
    form.elements.food.onchange = () => update();
    // Previously saved free articles have no dictionary entry to select.
    if (item && !item.food) {
      text.value = item.name;
      update();
    }
  }
  return {
    async check(key) {
      const date = week(),
        item = lookup(key),
        previousCart = structuredClone(state().cart);
      await commit((s) => checkItem(s, date, item));
      ctx.close();
      ctx.toast(item.checked ? "Retiré du panier" : "Dans le panier", () =>
        commit((s) => {
          s.cart = previousCart;
        }),
      );
    },
    detail(key) {
      const item = lookup(key);
      const amount = (label, value) =>
        `<div><dt>${esc(label)}</dt><dd>${qty(value, item.unit)}</dd></div>`;
      const verify =
        item.verify && !ui.offline
          ? stock(state(), item.food)
              .filter((l) => l.qty === null)
              .map((l) => button("lot", "Vérifier · " + esc(l.place), l.id))
              .join("")
          : "";
      modal(
        item.name,
        '<dl class="nz-summary-list">' +
          item.needs.map((n) => amount(n.name, n.qty)).join("") +
          (item.needs.length ? amount("Stock connu", item.have) : "") +
          (item.inCart ? amount("Déjà au panier", item.inCart) : "") +
          amount(item.checked ? "Au panier" : "À acheter", item.qty) +
          "</dl>" +
          verify,
        undefined,
        undefined,
        undefined,
        {
          footer:
            (item.id
              ? `<div class="modal-extra">${round("deleteExtra", "Trash2", key, "Supprimer l’article")}</div>` +
                button("editExtra", icon("Pencil") + " Modifier", key)
              : "") +
            primary(
              "check",
              item.checked ? "Décocher" : "Mettre au panier",
              key,
            ),
        },
      );
    },
    extra: () => articleForm(),
    editExtra: (key) => articleForm(lookup(key)),
    deleteExtra: (key) =>
      ctx.remove(
        "Supprimer cet article ?",
        "Il sera retiré de la liste de courses.",
        "Supprimer",
        (s) => {
          s.extras = s.extras.filter((e) => e.id !== key);
        },
      ),
    unpack: () => openStorage(ctx, week()),
  };
}
