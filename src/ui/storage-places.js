import controls from "../nz/controls.cjs";
import { esc, icon, placeIcon } from "./components.js";

export function destination(place, count, active) {
  const filter = count !== undefined;
  const label = place || "Tous";
  const total = count ? count + (count > 1 ? " produits" : " produit") : "Vide";
  const short =
    place === "Congélateur" ? '<span aria-hidden="true">Congél.</span>' : "";
  const destination = place
    ? `data-place="${esc(place)}"`
    : 'data-action="filterReserve" data-key=""';
  const state = filter
    ? `aria-pressed="${active}" aria-label="${esc(label)} · ${total}"`
    : "";
  return `<button type="button" class="nz-button nz-button-secondary${place ? " nz-dropzone" : ""}"
    ${destination} ${state}>
    ${place ? placeIcon(place) : icon("LayoutGrid")}<strong>${esc(label)}</strong>${filter ? short : ""}<small>${filter ? total : ""}</small></button>`;
}

const productType = "application/x-batch-product";

export function bindDrag(root, targets, drop, activate) {
  // Native drag data is only a key. Accept moves from this mounted list.
  let dragged;
  const zones = targets.map((target) =>
    controls.initializeDropzone(target, {
      type: productType,
      onActivate: () => activate(target.dataset.place),
      onDrop(transfer) {
        if (
          dragged &&
          root.contains(dragged) &&
          dragged.dataset.product === transfer.getData(productType)
        )
          drop(dragged, target.dataset.place);
      },
    }),
  );
  for (const grip of root.querySelectorAll(".storage-grip")) {
    grip.draggable = true;
    grip.ondragstart = (event) => {
      dragged = grip.closest("[data-product]");
      event.dataTransfer.setData(productType, dragged.dataset.product);
      event.dataTransfer.setDragImage(dragged, 0, 0);
    };
    grip.ondragend = () => {
      dragged = null;
    };
  }
  // Touch and pen use pointer capture on devices without HTML drag support.
  root.onpointerdown = (event) => {
    const grip = event.target.closest(".storage-grip");
    if (
      !grip ||
      event.pointerType === "mouse" ||
      !event.isPrimary ||
      event.button !== 0
    )
      return;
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
      for (const target of targets) {
        if (target === hit) target.dataset.drag = "over";
        else delete target.dataset.drag;
      }
      return targets.includes(hit) ? hit : null;
    }
    move(event);
    grip.onpointermove = move;
    function clear() {
      preview.remove();
      row.classList.remove("dragging");
      for (const target of targets) delete target.dataset.drag;
      grip.onpointermove = grip.onpointerup = grip.onlostpointercapture = null;
    }
    grip.onlostpointercapture = clear;
    grip.onpointerup = (e) => {
      const target = move(e);
      clear();
      if (target) drop(row, target.dataset.place);
    };
  };
  return () => zones.forEach((zone) => zone.destroy());
}
