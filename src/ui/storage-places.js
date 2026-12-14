import { esc, icon, placeIcon } from "./components.js";

export function destination(place, count, active) {
  const filter = count !== undefined;
  const label = place || "Tous";
  const total = count ? count + (count > 1 ? " produits" : " produit") : "Vide";
  const short =
    place === "Congélateur" ? '<span aria-hidden="true">Congél.</span>' : "";
  return `<button type="button" class="nz-button nz-button-secondary"
    ${place ? `data-place="${esc(place)}"` : ""}
    ${filter ? `data-action="filterReserve" data-key="${esc(place)}" aria-pressed="${active}" aria-label="${esc(label)} · ${total}"` : ""}>
    ${place ? placeIcon(place) : icon("LayoutGrid")}<strong>${esc(label)}</strong>${filter ? short : ""}<small>${filter ? total : ""}</small></button>`;
}

export function bindDrag(root, targets, drop) {
  root.onpointerdown = (event) => {
    const grip = event.target.closest(".storage-grip");
    if (!grip || !event.isPrimary || event.button !== 0) return;
    const row = grip.closest("[data-product]");
    const preview = document.createElement("div");
    preview.className = "storage-preview";
    preview.textContent = row.querySelector("strong").textContent;
    preview.setAttribute("aria-hidden", "true");
    root.append(preview);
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
      return targets.includes(hit) ? hit : null;
    }
    move(event);
    grip.onpointermove = move;
    function clear() {
      preview.remove();
      row.classList.remove("dragging");
      for (const target of targets) target.classList.remove("over");
      grip.onpointermove = grip.onpointerup = grip.onlostpointercapture = null;
    }
    grip.onlostpointercapture = clear;
    grip.onpointerup = (e) => {
      const target = move(e);
      clear();
      if (target) drop(row, target.dataset.place);
    };
  };
}
