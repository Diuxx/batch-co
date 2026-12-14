import { recipeThumbnail } from "./catalog-images.js";
import { compressPhoto } from "../services/photo.js";
import { readPhoto } from "../services/storage.js";
import { dishIcon, esc } from "./components.js";

export function recipeCover(recipe) {
  return `<span data-cover="${esc(recipe.id)}">${recipeThumbnail(recipe, dishIcon(recipe))}</span>`;
}

function showPhoto(container, blob) {
  const img = new Image();
  img.className = "recipe-photo";
  img.alt = "";
  const url = URL.createObjectURL(blob);
  img.onload = img.onerror = () => URL.revokeObjectURL(url);
  img.src = url;
  container.replaceChildren(img);
}

export async function loadCover(cover, profile) {
  const blob = await readPhoto(profile, cover.dataset.cover);
  if (blob && cover.isConnected) showPhoto(cover, blob);
}

export function photoEditor() {
  return `<div class="photo-editor stack">
    <strong>Photo facultative</strong>
    <div class="photo-preview" hidden></div>
    <div class="nz-control-row">
      <button type="button" class="nz-button" data-pick="gallery">Choisir une photo</button>
      <input hidden type="file" accept="image/*" id="gallery">
      <button type="button" class="nz-button" data-pick="camera">Prendre une photo</button>
      <input hidden type="file" accept="image/*" capture="environment" id="camera">
      <button type="button" class="nz-button" data-remove-photo hidden>Retirer la photo</button>
    </div>
    <small>Uniquement dans ce navigateur. Les photos ne sont pas sauvegardées dans le JSON ni sur Drive.</small>
    <small role="status"></small>
  </div>`;
}

// An untouched form keeps its photo. A null draft explicitly removes it.
const drafts = new WeakMap();
export function photoChange(form, id) {
  if (drafts.has(form)) return { id, blob: drafts.get(form) };
}

export async function initPhotoEditor(form, profile, id) {
  const editor = form.querySelector(".photo-editor");
  const preview = editor.querySelector(".photo-preview");
  const remove = editor.querySelector("[data-remove-photo]");
  const status = editor.querySelector("[role=status]");
  const controls = editor.querySelectorAll("button");
  function pending(value) {
    for (const control of controls) control.disabled = value;
    form.querySelector(".recipe-save").disabled = value;
    status.textContent = value ? "Traitement de la photo…" : "";
  }
  function display(blob) {
    preview.hidden = remove.hidden = !blob;
    if (blob) showPhoto(preview, blob);
    else preview.replaceChildren();
  }
  remove.onclick = () => {
    drafts.set(form, null);
    form.dataset.dirty = "true";
    display(null);
    status.textContent = "";
  };
  for (const button of editor.querySelectorAll("[data-pick]")) {
    const input = editor.querySelector("#" + button.dataset.pick);
    button.onclick = () => input.click();
    input.onchange = async () => {
      const file = input.files[0];
      input.value = "";
      if (!file) return;
      pending(true);
      try {
        const blob = await compressPhoto(file);
        drafts.set(form, blob);
        display(blob);
        pending(false);
      } catch (error) {
        pending(false);
        status.textContent = error.message;
      }
    };
  }
  if (id) {
    pending(true);
    try {
      display(await readPhoto(profile, id));
    } finally {
      pending(false);
    }
  }
}
