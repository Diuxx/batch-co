import { esc } from "./components.js";
import { overlayOpened } from "./overlay-history.js";

/**
 * Asks a question in a small dialog and resolves with the chosen value, or null
 * when the user cancels. A question asked while another is open is cancelled.
 */
export function choose(title, detail, choices) {
  const dialog = document.querySelector("#question");
  if (dialog.open) return Promise.resolve(null);
  dialog.innerHTML = `<h2 id="question-title">${esc(title)}</h2>
    <p id="question-detail">${esc(detail)}</p>
    <form method="dialog" class="nz-dialog-actions">
      <button class="nz-button nz-button-secondary" value="">Annuler</button>
      ${choices.map(([value, label, style]) => `<button class="nz-button nz-button-${style}" value="${esc(value)}">${esc(label)}</button>`).join("")}
    </form>`;
  dialog.returnValue = "";
  dialog.showModal();
  overlayOpened();
  return new Promise((resolve) => {
    dialog.addEventListener(
      "close",
      () => resolve(dialog.returnValue || null),
      { once: true },
    );
  });
}

export const ask = async (title, detail, label, style = "primary") =>
  (await choose(title, detail, [["yes", label, style]])) === "yes";

export const askDanger = (title, detail, label) =>
  ask(title, detail, label, "danger");
