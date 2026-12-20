import { button, esc, icon, primary } from "./components.js";

function identity(ui, nickname) {
  const name = nickname || ui.owner;
  let subtitle = nickname ? ui.owner : "Stockage sur cet appareil";
  if (ui.key.startsWith("user:") && !ui.offline)
    subtitle =
      name === ui.owner ? "Compte Google" : "Compte Google · " + ui.owner;
  const edit = ui.offline
    ? ""
    : button(
        "editNickname",
        icon("Pencil"),
        "",
        "plain nz-icon-button",
        "Modifier le pseudo",
      );
  return `<div class="account-row account-identity">
    <span class="account-avatar" aria-hidden="true">
      <wa-avatar initials="${esc(Array.from(name)[0]?.toUpperCase())}" image="${esc(ui.picture)}"></wa-avatar>
      ${icon("Leaf")}
    </span>
    <div><strong>${esc(name)}</strong><small>${esc(subtitle)}</small></div>
    ${edit}
  </div>`;
}

function lastSync(anchor) {
  if (!anchor) return "Aucune synchronisation confirmée";
  const time = new Date(anchor.at).toLocaleString("fr-FR", {
    dateStyle: "medium",
    timeStyle: "short",
  });
  return "Dernière synchro le " + time;
}

function driveCard({ driveConnected, record }) {
  const unknown = driveConnected === null;
  const status = unknown
    ? "À vérifier"
    : driveConnected
      ? "Connecté"
      : "Non associé";
  const action = unknown
    ? primary("checkDrive", "Revérifier la connexion")
    : driveConnected
      ? primary("sync", icon("RefreshCw") + " Synchroniser maintenant")
      : primary("consent", "Associer Google Drive");
  return `<section class="account-drive">
    <div class="account-row">${icon("Cloud")}<strong>Google Drive</strong>
      <span class="account-status">${driveConnected ? "● " : ""}${status}</span>
    </div>
    <small>${driveConnected ? lastSync(record.anchor) : "Données sur cet appareil"}</small>
    ${action}
  </section>`;
}

function accountControls(ui, allowed) {
  if (ui.offline)
    return (
      button("connect", "Revérifier la session") +
      button("guest", "Fermer cet espace")
    );
  if (ui.logoutPending)
    return button("logout", "Réessayer la déconnexion Google");
  if (ui.key === "demo") return button("guest", "Revenir à l’espace invité");
  if (!ui.key.startsWith("user:")) return primary("login", "Connexion Google");
  return `${driveCard(ui)}
    <label class="account-row nz-switch account-offline">
      ${icon("ShoppingBasket")}
      <span>Courses hors ligne<small>Sur cet appareil uniquement</small></span>
      <input type="checkbox" name="offlineAccess" role="switch" ${allowed ? "checked" : ""}>
    </label>
    <details class="account-options">
      <summary class="account-row">${icon("SlidersHorizontal")}Options du compte${icon("ChevronDown")}</summary>
      ${button("adopt", "Copier les données invitées", "", "plain")}
      ${ui.driveConnected ? button("disconnect", "Dissocier Google Drive", "", "plain") : ""}
      ${button("confirmLogout", "Se déconnecter de Google", "", "plain account-logout")}
    </details>`;
}

export function accountView(ui, nickname, allowed) {
  return `<div class="account-view">${identity(ui, nickname)}${accountControls(ui, allowed)}</div>`;
}
