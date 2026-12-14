import { requireThat, unpack } from "../core/model.js";
import { storageDraft } from "../core/storage.js";
import { ingredientThumbnail } from "./catalog-images.js";
import { esc, icon, placeIcon } from "./components.js";

function product(item) {
  const name = esc(item.name);
  return `<div class="storage-row" data-product="${item.key}">
    <span class="storage-grip" aria-hidden="true">${icon("GripVertical")}</span>
    <label>${ingredientThumbnail(item) || icon("ShoppingBasket")}<strong>${name}</strong>
      <input type="checkbox" class="nz-checkbox" aria-label="Sélectionner ${name}"></label>
    <label class="storage-amount"><input type="number" inputmode="decimal" min="0.000001" max="100000000" step="any" required
      name="${item.key}" value="${item.qty}" aria-label="Quantité de ${name} en ${esc(item.unit)}">${esc(item.unit)}</label>
  </div>`;
}

function destination(place) {
  return `<button type="button" class="nz-button nz-button-secondary" data-place="${esc(place)}">
    ${placeIcon(place)}<strong>${esc(place)}</strong><small></small></button>`;
}

export function openStorage({ state, modal, commit }, week) {
  const {
    cart,
    lots,
    settings: { places },
  } = state();
  const basket = cart.filter((item) => item.week === week);
  const items = basket.filter((item) => item.food);
  const draft = storageDraft(items, lots, places);
  const free = basket.filter((item) => !item.food);
  const body = `<div class="storage">
    <div class="between"><strong role="status"></strong>
      <button type="button" class="nz-button nz-button-secondary" data-undo>${icon("Undo2")} Annuler le déplacement</button></div>
    <progress max="${items.length || 1}" value="0"></progress>
    <button type="button" class="nz-button nz-button-secondary" data-auto></button>
    <button type="button" class="nz-button app-ghost" data-back>${icon("ChevronLeft")} Retour à la liste</button>
    <div class="between"><h2></h2><button type="button" class="nz-button app-ghost" data-all></button></div>
    <small data-help></small>
    ${items.map(product).join("")}
    ${free.length ? `<p>Retirés de la liste sans ajout en réserve · ${free.map((i) => esc(i.name)).join(", ")}</p>` : ""}
  </div>`;
  function save(values) {
    requireThat(
      draft.count() === items.length,
      "Choisis un emplacement pour chaque produit.",
    );
    const entries = new Map(
      basket.map(({ key }) => [
        key,
        { qty: Number(values[key]), place: draft.place(key) },
      ]),
    );
    return commit((s) => unpack(s, week, entries));
  }
  const form = modal(
    "Ranger mes achats",
    body,
    save,
    "Enregistrer le rangement",
    "",
    "",
    { fixedActions: true },
  );
  const footer = form.nextElementSibling;
  footer.insertAdjacentHTML(
    "afterbegin",
    `<div class="storage-places">${places.map(destination).join("")}</div>`,
  );
  const targets = [...footer.querySelectorAll("[data-place]")];
  const rows = [...form.querySelectorAll("[data-product]")];
  const visible = () => rows.filter((row) => !row.hidden);
  const checkbox = (row) => row.querySelector('[type="checkbox"]');
  const selected = () => visible().filter((row) => checkbox(row).checked);
  const all = form.querySelector("[data-all]");
  const auto = form.querySelector("[data-auto]");
  const undo = form.querySelector("[data-undo]");
  const back = form.querySelector("[data-back]");
  let view;

  function selection() {
    const count = selected().length;
    all.textContent =
      count === visible().length ? "Tout désélectionner" : "Tout sélectionner";
    form.querySelector("[data-help]").textContent = count
      ? `${count} sélectionné(s) · Choisis une destination.`
      : visible().length
        ? "Glisse la poignée à gauche ou coche plusieurs articles puis touche un emplacement."
        : "Touche un emplacement pour vérifier son contenu.";
  }

  function render(place) {
    view = place;
    const counts = new Map();
    for (const row of rows) {
      const location = draft.place(row.dataset.product);
      counts.set(location, (counts.get(location) || 0) + 1);
      row.hidden = location !== view;
      checkbox(row).checked = false;
    }
    for (const target of targets) {
      const location = target.dataset.place;
      const count = counts.get(location) || 0;
      const badge = target.querySelector("small");
      if (
        count > Number(badge.dataset.count) &&
        !matchMedia("(prefers-reduced-motion: reduce)").matches
      ) {
        target.animate(
          [{ transform: "scale(.94)" }, { transform: "scale(1)" }],
          { duration: 180 },
        );
      }
      badge.dataset.count = count;
      badge.textContent = count
        ? count + (count > 1 ? " produits" : " produit")
        : "Vide";
      target.setAttribute("aria-pressed", String(location === view));
    }
    form.querySelector("progress").value = draft.count();
    form.querySelector('[role="status"]').textContent =
      `${draft.count()} sur ${items.length} rangés`;
    form.querySelector("h2").textContent =
      view ?? (visible().length ? "À ranger" : "Tout est rangé");
    all.hidden = !visible().length;
    undo.disabled = !draft.canUndo();
    const available = draft.suggested().length;
    back.hidden = view === undefined;
    auto.hidden = !available || view !== undefined;
    auto.textContent = `Ranger automatiquement (${available})`;
    footer.querySelector('[type="submit"]').disabled =
      draft.count() !== items.length;
    selection();
    form.scrollIntoView({ block: "start" });
  }

  function assign(group, place) {
    if (!form.reportValidity()) return;
    draft.assign(
      group.map((row) => row.dataset.product),
      place,
    );
    render();
  }

  back.onclick = () => {
    if (form.reportValidity()) render();
  };
  form.onchange = selection;
  all.onclick = () => {
    const check = selected().length !== visible().length;
    for (const row of visible()) checkbox(row).checked = check;
    selection();
  };
  undo.onclick = () => {
    if (!form.reportValidity()) return;
    draft.undo();
    render();
  };
  auto.onclick = () => {
    if (!form.reportValidity()) return;
    draft.auto();
    render();
  };
  for (const target of targets) {
    target.onclick = () => {
      const place = target.dataset.place;
      if (selected().length) return assign(selected(), place);
      if (form.reportValidity()) render(view === place ? undefined : place);
    };
  }
  bindDrag(form, targets, (row, place) =>
    assign(checkbox(row).checked ? selected() : [row], place),
  );
  render();
}

function bindDrag(form, targets, drop) {
  form.onpointerdown = (event) => {
    const grip = event.target.closest(".storage-grip");
    if (!grip || !event.isPrimary || event.button !== 0) return;
    const row = grip.closest("[data-product]");
    const preview = document.createElement("div");
    preview.className = "storage-preview";
    preview.textContent = row.querySelector("strong").textContent;
    preview.setAttribute("aria-hidden", "true");
    form.append(preview);
    row.classList.add("dragging");
    grip.setPointerCapture(event.pointerId);
    function move(e) {
      preview.style.left = e.clientX + "px";
      preview.style.top = e.clientY + "px";
      const hit = document
        .elementFromPoint(e.clientX, e.clientY)
        ?.closest("[data-place]");
      for (const target of targets)
        target.classList.toggle("over", target === hit);
      return hit;
    }
    move(event);
    grip.onpointermove = move;
    grip.onpointerup = (e) => {
      const target = move(e);
      if (target) drop(row, target.dataset.place);
    };
    grip.onlostpointercapture = () => {
      preview.remove();
      row.classList.remove("dragging");
      for (const target of targets) target.classList.remove("over");
      grip.onpointermove = grip.onpointerup = grip.onlostpointercapture = null;
    };
  };
}
