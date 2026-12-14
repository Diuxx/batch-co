import {
  shopping,
  monday,
  checkItem,
  id,
  find,
  requireThat,
  unpack,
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
  small,
} from "./components.js";
import { foodOptions } from "./dishes.js";

const matchingFoods = (foods, name) =>
  foods.filter((food) => food.name.toLowerCase() === name.trim().toLowerCase());

export function courses(s, ui) {
  const week = monday(ui.date),
    items = shopping(s, week);
  const checked = items.filter((i) => i.checked);
  function group(title, rows) {
    if (!rows.length) return "";
    return (
      '<section class="nz-panel nz-panel-compact"><h2>' +
      esc(title) +
      "</h2>" +
      rows
        .map((item) => {
          const action = item.verify ? "detail" : "check";
          const content =
            '<span class="box">' +
            (item.checked ? icon("Check") : "") +
            "</span><strong>" +
            esc(item.name) +
            "</strong><span>" +
            qty(item.qty, item.unit) +
            "</span>";
          return (
            '<div class="purchase">' +
            button(
              action,
              content,
              item.key,
              item.checked ? "item checked" : "item",
            ) +
            small(
              "detail",
              "ChevronRight",
              item.key,
              "Détail de " + item.name,
            ) +
            "</div>"
          );
        })
        .join("") +
      "</section>"
    );
  }
  const aisles = new Set([...s.settings.aisles, ...items.map((i) => i.aisle)]);
  return (
    head(
      "Mes courses",
      dates(week) +
        primary("extra", icon("ShoppingBasket") + " Ajouter un article"),
    ) +
    '<div class="nz-panel-stack">' +
    (items.length
      ? `<div class="nz-panel nz-panel-compact accent"><div class="between"><strong>${checked.length} sur ${items.length} cochés</strong>${checked.length ? primary("unpack", icon("PackageCheck") + " Ranger mes achats") : ""}</div><progress value="${checked.length}" max="${items.length}"></progress></div>`
      : empty("Rien à acheter pour les préparations de cette semaine.")) +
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
    group("Dans le panier · toucher pour décocher", checked) +
    "</div>"
  );
}
export function shoppingActions(ctx) {
  const { ui, state, modal, commit } = ctx;
  const week = () => monday(ui.date);
  const lookup = (key) => shopping(state(), week()).find((i) => i.key === key);
  return {
    async check(key) {
      const date = week(),
        item = lookup(key);
      await commit((s) => checkItem(s, date, item));
      ctx.close();
      ctx.toast(item.checked ? "Retiré du panier" : "Dans le panier", () =>
        commit((s) => checkItem(s, date, { ...item, checked: !item.checked })),
      );
    },
    detail(key) {
      const item = lookup(key);
      const details = item.needs
        .map(
          (n) => "<p>" + esc(n.name) + " · " + qty(n.qty, item.unit) + "</p>",
        )
        .join("");
      const verify =
        item.verify && !ui.offline
          ? stock(state(), item.food)
              .filter((l) => l.qty === null)
              .map((l) => button("lot", "Vérifier · " + esc(l.place), l.id))
              .join("")
          : "";
      modal(
        item.name,
        details +
          (details
            ? "<p>Stock connu · " + qty(item.have, item.unit) + "</p>"
            : "") +
          verify +
          "<h2>" +
          qty(item.qty, item.unit) +
          "</h2>" +
          primary(
            "check",
            item.checked ? "Décocher" : "Mettre au panier",
            key,
          ) +
          (item.id ? button("deleteExtra", "Supprimer", key) : ""),
      );
    },
    extra() {
      const s = state();
      const form = modal(
        "Ajouter un article",
        combo("Article", "food", foodOptions(s), "", {
          placeholder: "Cherche ou saisis un article",
          allowCustom: true,
        }) +
          '<small id="article-status" role="status" aria-live="polite"></small>' +
          '<div id="custom" hidden>' +
          row(
            select("Unité", "unit", ["unité", "boîte", "g", "ml"]),
            select("Rayon", "aisle", s.settings.aisles),
          ) +
          "</div>" +
          number("Quantité à acheter", "qty", 1) +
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
            s.extras.push({
              id: id(),
              week: week(),
              food: f.id,
              name: f.name,
              unit: f.unit,
              aisle: f.aisle,
              qty: +v.qty,
            });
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
    },
    deleteExtra: (key) =>
      ctx.remove("Supprimer cet article ?", (s) => {
        s.extras = s.extras.filter((e) => e.id !== key);
      }),
    unpack() {
      const s = state(),
        items = s.cart.filter((c) => c.week === week());
      const body = items
        .map(
          (c) =>
            "<h2>" +
            esc(c.name) +
            "</h2>" +
            (c.food
              ? row(
                  number("Acheté · " + c.unit, c.key, c.qty),
                  select("Emplacement", "place" + c.key, s.settings.places),
                )
              : "<p>Article libre · retirer de la liste</p>"),
        )
        .join("");
      modal(
        "Ranger mes achats",
        body,
        (v) =>
          commit((s) =>
            unpack(
              s,
              week(),
              new Map(
                items.map((c) => [
                  c.key,
                  { qty: +v[c.key], place: v["place" + c.key] },
                ]),
              ),
            ),
          ),
        "Confirmer les quantités",
      );
    },
  };
}
