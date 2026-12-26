import { dateKey } from "../core/model.js";
import { badge, button, esc, icon, num } from "./components.js";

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
  const form = modal(
    "Sauvegarde et restauration",
    `
    <div class="nz-service-row">
      ${icon("FileJson")}
      <span class="nz-row-copy"><strong>Mes données</strong><small>${summary(data)}, ainsi que tes réserves et tes réglages.</small></span>
      ${badge(fileSize(file.size))}
      <a class="nz-button nz-button-primary" download="batch-and-co-${dateKey()}.json">
        ${icon("Download")} Télécharger la sauvegarde
      </a>
    </div>
    <div class="nz-service-row">
      ${icon("History")}
      <span class="nz-row-copy"><strong>Restaurer une sauvegarde</strong><small>Fichier JSON de 5 Mio maximum</small></span>
      ${button("import", "Choisir un fichier")}
    </div>
    <div class="nz-alert nz-alert-info">Ton journal et tes pesées sont inclus. Garde ce fichier privé. Les photos restent sur cet appareil.</div>`,
  );
  const url = URL.createObjectURL(file);
  form.querySelector("a[download]").href = url;
  form
    .closest("dialog")
    .addEventListener("close", () => URL.revokeObjectURL(url), {
      once: true,
    });
}

export function restorePreview(file, data) {
  return `<div class="nz-service-row">
      ${icon("FileJson")}
      <span class="nz-row-copy"><strong><bdi>${esc(file.name)}</bdi></strong><small>${fileSize(file.size)} · ${summary(data)}</small></span>
    </div>
    <div class="nz-alert nz-alert-warning">Cette sauvegarde remplacera les données locales de cet espace. Les photos des recettes absentes du fichier seront supprimées. Drive restera inchangé.</div>`;
}
