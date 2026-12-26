import {
  avatar,
  badge,
  button,
  esc,
  icon,
  navItem,
  primary,
  round,
} from "./components.js";

function identity(ui, nickname) {
  const name = nickname || ui.owner;
  let subtitle = nickname ? ui.owner : "Stockage sur cet appareil";
  if (ui.key.startsWith("user:") && !ui.offline)
    subtitle =
      name === ui.owner ? "Compte Google" : "Compte Google · " + ui.owner;
  const edit = ui.offline
    ? ""
    : round("editNickname", "Pencil", "", "Modifier le pseudo");
  return `<div class="account-identity">
    ${avatar(name, ui.picture)}
    <div class="nz-row-copy"><strong>${esc(name)}</strong><small>${esc(subtitle)}</small></div>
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
  const badgeStyle = unknown ? "gold" : driveConnected ? "mint" : "";
  return `<section class="nz-service-row">
    ${icon("Cloud")}
    <div class="nz-row-copy"><strong>Google Drive</strong><small>${driveConnected ? lastSync(record.anchor) : "Données sur cet appareil"}</small></div>
    ${badge(status, badgeStyle)}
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
    <label class="nz-switch nz-setting-row">
      <span class="nz-setting-label">Courses hors ligne<small>Sur cet appareil uniquement</small></span>
      <input type="checkbox" name="offlineAccess" role="switch" ${allowed ? "checked" : ""}>
    </label>
    <details class="nz-accordion">
      <summary>${icon("SlidersHorizontal")}<span class="nz-accordion-title">Options du compte</span></summary>
      <div class="nz-nav-list">
        ${navItem("adopt", "Download", "Copier les données invitées")}
        ${ui.driveConnected ? navItem("disconnect", "Cloud", "Dissocier Google Drive") : ""}
        ${navItem("confirmLogout", "LogOut", "Se déconnecter de Google", "", true)}
      </div>
    </details>`;
}

export function accountView(ui, nickname, allowed) {
  return `<div class="account-view">${identity(ui, nickname)}${accountControls(ui, allowed)}</div>`;
}
