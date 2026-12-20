import { dateKey } from "../core/model.js";
import { button, esc, icon, num } from "./components.js";

function fileSize(bytes) {
  const scale = bytes >= 1_000_000 ? 1_000_000 : 1000;
  const amount = (bytes / scale).toLocaleString("fr-FR", {
    maximumFractionDigits: 1,
  });
  return amount + (scale === 1000 ? " ko" : " Mo");
}

function summary({ recipes, foods, meals }) {
  const count = (items, label) =>
    num(items.length) + " " + label + (items.length > 1 ? "s" : "");
  return `${count(recipes, "recette")}, ${count(foods, "ingrédient")} et ${num(meals.length)} repas`;
}

export function showBackup(modal, data) {
  const file = new Blob([JSON.stringify(data)], { type: "application/json" });
  const restore = button(
    "import",
    `${icon("History")}<span>Restaurer une sauvegarde<small>Choisir un fichier JSON · 5 Mio maximum</small></span>${icon("ChevronRight")}`,
    "",
    "plain backup-restore",
  );
  const form = modal(
    "Sauvegarde et restauration",
    `
    <div class="backup-view">
      <section class="backup-card">
        <div class="backup-file">
          <span class="backup-icon">${icon("FileJson")}</span>
          <div><strong>Mes données</strong><small>JSON · ${num(file.size)} octets</small></div>
          <strong class="backup-size">${fileSize(file.size)}</strong>
        </div>
        <p>${summary(data)}, ainsi que tes réserves et tes réglages.</p>
        <a class="nz-button nz-button-primary" download="batch-and-co-${dateKey()}.json">
          ${icon("Download")} Télécharger la sauvegarde
        </a>
      </section>
      ${restore}
      <p class="backup-privacy">${icon("LockKeyhole")} Ton journal et tes pesées sont inclus. Garde ce fichier privé. Les photos restent sur cet appareil.</p>
    </div>`,
  );
  const url = URL.createObjectURL(file);
  form.querySelector("a[download]").href = url;
  form
    .closest("wa-dialog")
    .addEventListener("wa-after-hide", () => URL.revokeObjectURL(url), {
      once: true,
    });
}

export function restorePreview(file, data) {
  return `<div class="backup-view">
    <section class="backup-card">
      <strong><bdi>${esc(file.name)}</bdi></strong>
      <small>${fileSize(file.size)} · ${summary(data)}</small>
    </section>
    <p>Cette sauvegarde remplacera les données locales de cet espace. Les photos des recettes absentes du fichier seront supprimées. Drive restera inchangé.</p>
  </div>`;
}
