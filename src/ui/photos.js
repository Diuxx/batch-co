import controls from "../nz/controls.cjs";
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
  return `<div class="nz-image-picker photo-editor">
    <strong>Photo facultative</strong>
    <input hidden type="file" accept="image/*">
    <input hidden type="file" accept="image/*" capture="environment">
    <img alt="Aperçu de la photo" hidden>
    <div data-saved-photo hidden></div>
    <button type="button" class="nz-dropzone">Déposer ou choisir une photo</button>
    <div class="nz-control-row">
      <button type="button" class="nz-button nz-button-secondary" data-capture>Prendre une photo</button>
      <button type="button" class="nz-button nz-button-ghost" data-clear>Retirer la photo</button>
    </div>
    <small>Uniquement dans ce navigateur. Les photos ne sont pas sauvegardées dans le JSON ni sur Drive.</small>
    <small role="status"></small>
  </div>`;
}

const editors = new WeakMap();

export function disposePhotoEditor(container) {
  const form = container.querySelector(".recipe-form");
  editors.get(form)?.picker.destroy();
  editors.delete(form);
}

// Undefined preserves the stored photo, null explicitly deletes it.
export function photoChange(form, id) {
  const editor = editors.get(form);
  if (!editor) return;
  if (editor.loading || editor.root.hasAttribute("aria-busy"))
    throw Error("Traitement de la photo en cours.");
  if (editor.blob !== undefined) return { id, blob: editor.blob };
}

export async function initPhotoEditor(form, profile, id) {
  const root = form.querySelector(".nz-image-picker");
  const saved = root.querySelector("[data-saved-photo]");
  const remove = root.querySelector("[data-clear]");
  const status = root.querySelector("[role=status]");
  const picker = controls.initializeImagePicker(root, {
    maxBytes: 20 * 1024 * 1024,
    loading: "Lecture de la photo…",
    invalid: "Choisis une image valide de 20 Mio maximum.",
  });
  const editor = { picker, root };
  editors.set(form, editor);

  function pending(loading) {
    editor.loading = loading;
    for (const button of root.querySelectorAll("button"))
      button.disabled = loading;
    remove.disabled = loading || (saved.hidden && !editor.blob);
    form.querySelector(".recipe-save").disabled = loading;
  }

  root.addEventListener("nz-image-change", async ({ detail: { file } }) => {
    form.dataset.dirty = "true";
    pending(true);
    try {
      editor.blob = file ? await compressPhoto(file) : null;
      saved.hidden = true;
    } catch (error) {
      // Restore the last valid draft when the browser cannot encode a replacement.
      const preview = root.querySelector("img");
      preview.hidden = true;
      if (editor.blob) {
        saved.hidden = false;
        showPhoto(saved, editor.blob);
      }
      status.textContent = error.message;
    } finally {
      pending(false);
    }
  });

  if (!id) return;
  pending(true);
  try {
    const blob = await readPhoto(profile, id);
    if (blob && form.isConnected) {
      saved.hidden = false;
      showPhoto(saved, blob);
    }
  } finally {
    pending(false);
  }
}
