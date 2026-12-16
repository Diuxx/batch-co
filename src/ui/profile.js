import { autoSync } from "../services/auto-sync.js";
import { clearReminders } from "../services/water-reminders.js";
import { pickJson } from "./json-import.js";
import { IdentityApi } from "../services/api.js";
import { baseUrl, appId } from "../services/config.js";
import { synchronize } from "../services/sync.js";
import { read as readProfile } from "../services/storage.js";
import { initial } from "../core/seed.js";
import { validate } from "../core/schema.js";
import { requireThat, dateKey } from "../core/model.js";
import { esc, button, primary, input } from "./components.js";

const trusted = "batch:offline-full";
const active = "batch:google";
const pendingLogout = "batch:pending-logout";
function userKey(session) {
  const id = session?.user?.id;
  const validId =
    (Number.isSafeInteger(id) && id > 0) ||
    (typeof id === "string" && id.length > 0);
  return session?.authenticated === true && validId ? "user:" + id : null;
}
export function profile(
  ctx,
  { api = new IdentityApi({ baseUrl, appId }), read = readProfile } = {},
) {
  const { ui, modal, toast, render, write } = ctx;
  let session;
  const automatic = autoSync({
    ui,
    online: () => navigator.onLine,
    editing: ctx.editing,
    synchronize: () => ctx.run(() => syncDrive(true)),
    update: ctx.renderStorageStatus,
  });
  function detach() {
    automatic.cancel();
    localStorage.removeItem("batch:offline");
    localStorage.removeItem(active);
    localStorage.removeItem(trusted);
  }
  async function open(key, offline = false) {
    automatic.cancel();
    ctx.close();
    ctx.startupStatus("Ouverture de l’espace local…");
    const record =
      (await read(key, () =>
        ctx.startupStatus(
          "Ferme les autres onglets et fenêtres de Batch & Co. L’ouverture reprendra automatiquement.",
        ),
      )) ?? (await write(key, undefined, { data: initial(key === "demo") }));
    validate(record.data);
    Object.assign(ui, {
      key,
      record,
      syncState: null,
      offline,
      driveConnected:
        key.startsWith("user:") && !offline && session.driveConnected,
      query: "",
      filter: "",
      count: null,
      mealSelection: null,
      recipeEdit: null,
      nicknameAsked: sessionStorage.getItem("batch:nickname:" + key) === "seen",
      logoutPending: !!localStorage.getItem(pendingLogout),
      date:
        location.hash === "#courses"
          ? sessionStorage.getItem("batch:date:" + key) || dateKey()
          : dateKey(),
      owner:
        key === "demo"
          ? "Démonstration"
          : key === "guest"
            ? "Invité"
            : offline
              ? "Profil hors ligne"
              : session.user.name || session.user.email || "Compte Google",
    });
    ui.picture =
      key.startsWith("user:") &&
      !offline &&
      /^https:\/\//.test(session.user.picture)
        ? session.user.picture
        : null;
    render();
    automatic.schedule();
  }
  async function sessionKey(signal) {
    session = await api.getSession(signal);
    session.driveConnected = session.driveConnected === true;
    const key = userKey(session);
    if (!key) {
      detach();
      if (ui.offline) await open("guest");
      throw Error("Session Google absente ou expirée.");
    }
    if (localStorage.getItem(trusted) !== key) localStorage.removeItem(trusted);
    sessionStorage.removeItem("batch:demo");
    localStorage.setItem(active, key);
    return key;
  }
  async function reopenSession() {
    await open(await sessionKey());
  }
  function download(data) {
    requireThat(data, "Aucune donnée à exporter.");
    const url = URL.createObjectURL(
      new Blob([JSON.stringify(data)], { type: "application/json" }),
    );
    const link = document.createElement("a");
    link.href = url;
    link.download = "batch-and-co-" + dateKey() + ".json";
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  async function replace(data, clearPhotos = false) {
    ui.record = await write(ui.key, ui.record, {
      data,
      clearPhotos,
      anchor: null,
    });
    automatic.cancel();
    ui.syncState = null;
    render();
    toast("Import local terminé. Drive est inchangé.");
  }
  async function verifySession() {
    const expected = ui.key;
    let fresh;
    try {
      fresh = await api.getSession();
    } catch (error) {
      ui.driveConnected = null;
      ctx.renderStorageStatus();
      throw error;
    }
    requireThat(expected === ui.key, "Profil modifié.");
    if (userKey(fresh) !== ui.key) {
      detach();
      location.reload();
      throw Error("Session modifiée.");
    }
    session = { ...fresh, driveConnected: fresh.driveConnected === true };
    ui.driveConnected = session.driveConnected;
    ctx.renderStorageStatus();
  }
  async function syncDrive(background) {
    automatic.cancel();
    try {
      await ctx.withSaving("drive", () => sync(background));
    } catch (error) {
      ui.syncState =
        error.code === "SYNC_CONFLICT" || error.status === 409
          ? "conflict"
          : "error";
      ctx.renderStorageStatus();
      throw error;
    }
  }
  async function sync(background) {
    const key = ui.key,
      record = ui.record;
    const verify = async () => {
      requireThat(
        navigator.onLine &&
          ui.key === key &&
          localStorage.getItem(active) === key,
        "Connexion ou profil modifié.",
      );
      await verifySession();
      requireThat(session.driveConnected, "Réautorise Drive depuis le compte.");
      requireThat(
        key === localStorage.getItem(active) &&
          (await read(key)).revision === record.revision,
        "Profil ou données modifiés. Recharge la page.",
      );
    };
    const choose = (exists) => {
      if (background) return null;
      if (!exists)
        return confirm(
          "Envoyer ce profil à Drive, journal et pesées inclus, sans les photos locales ?",
        )
          ? "push"
          : null;
      const answer = prompt(
        "Les copies diffèrent. Saisis DRIVE pour remplacer la copie locale, ou LOCAL pour écraser Drive. Annuler conserve les deux.",
      );
      return answer === "DRIVE" ? "pull" : answer === "LOCAL" ? "push" : null;
    };
    const result = await synchronize({
      api,
      owner: key,
      record,
      verify,
      choose,
    });
    if (!result) {
      ui.syncState = "conflict";
      toast(
        background
          ? "Choix nécessaire dans Compte et Drive."
          : "Copies conservées.",
      );
      return;
    }
    const incomingIds = new Set(result.data.recipes.map((recipe) => recipe.id));
    if (
      record.data.recipes.some((recipe) => !incomingIds.has(recipe.id)) &&
      (background ||
        !confirm(
          "Des recettes sont absentes de Drive. Supprimer ces recettes et leurs photos locales de cet appareil ?",
        ))
    ) {
      ui.syncState = "conflict";
      return;
    }
    const pulled = result.data !== record.data;
    if (background && pulled && ctx.formOpen()) {
      automatic.schedule();
      return;
    }
    requireThat(
      ui.key === key && localStorage.getItem(active) === key,
      "Profil modifié.",
    );
    if (
      pulled ||
      result.anchor.digest !== record.anchor?.digest ||
      result.anchor.version !== record.anchor?.version
    )
      ui.record = await write(key, record, result);
    ui.syncState = "saved";
    if (pulled || !background) render();
    if (background) return;
    toast("Drive synchronisé · version " + result.anchor.version);
  }
  function account() {
    const user = ui.key.startsWith("user:");
    let body = "<p>" + esc(ui.owner) + " · stockage sur cet appareil</p>";
    if (ui.offline)
      body +=
        button("connect", "Revérifier la session") +
        button("guest", "Fermer cet espace");
    else if (user) {
      const last = ui.record.anchor;
      const allowed = localStorage.getItem(trusted) === ui.key;
      body +=
        "<p>Après la première synchronisation, sauvegarde automatique du profil complet, journal et pesées inclus. " +
        (last
          ? "Dernière confirmation · " +
            new Date(last.at).toLocaleString("fr-FR")
          : "Aucune synchronisation confirmée.") +
        "</p>";
      if (ui.syncState === "conflict")
        body +=
          "<p>Les deux copies sont conservées. Relance la synchronisation pour choisir la version à garder.</p>";
      body += session.driveConnected
        ? primary("sync", "Synchroniser avec Drive") +
          button("disconnect", "Dissocier Drive")
        : primary("consent", "Autoriser Drive");
      body +=
        button(
          "trust",
          allowed
            ? "Désactiver l’accès hors ligne"
            : "Autoriser l’accès hors ligne",
        ) +
        button("adopt", "Copier les données invitées") +
        button("logout", "Déconnexion Google");
    } else if (!ui.logoutPending) body += primary("login", "Connexion Google");
    modal(
      "Mon espace",
      '<div class="stack">' +
        (ui.offline ? "" : nicknameField()) +
        body +
        "</div>",
      ui.offline ? undefined : saveNickname,
    );
  }
  const nicknameField = () =>
    input(
      "Pseudo",
      "nickname",
      ctx.state().settings.nickname ?? "",
      "text",
      'maxlength=40 placeholder="Invité"',
    );
  const saveNickname = (v) =>
    ctx.commit((s) => {
      s.settings.nickname = v.nickname.trim() || "Invité";
    });
  return {
    async start() {
      const url = new URL(location.href),
        callback = url.searchParams.has("auth");
      if (callback) {
        url.searchParams.delete("auth");
        history.replaceState(null, "", url);
      }
      if (localStorage.getItem(pendingLogout)) return open("guest");
      const key = localStorage.getItem(active);
      if (!callback && !key && sessionStorage.getItem("batch:demo"))
        return open("demo");
      ctx.startupStatus("Vérification de la session…");
      let accountKey;
      try {
        accountKey = await sessionKey(AbortSignal.timeout(5000));
      } catch (error) {
        if (
          key?.startsWith("user:") &&
          localStorage.getItem(active) === key &&
          !localStorage.getItem(pendingLogout) &&
          localStorage.getItem(trusted) === key &&
          error.code === "NETWORK_ERROR"
        )
          await open(key, true);
        else {
          await open("guest");
          if (callback || key) toast(error.message);
        }
        return;
      }
      // A local storage failure must not silently switch a signed-in user to guest.
      await open(accountKey);
    },
    scheduleSync: automatic.schedule,
    async refresh(resume = false) {
      if (!ui.key?.startsWith("user:") || !navigator.onLine) return;
      await verifySession();
      const reconnect = ui.offline;
      if (ui.offline) {
        ui.offline = false;
        ui.owner = session.user.name || session.user.email || "Compte Google";
        ui.picture = /^https:\/\//.test(session.user.picture)
          ? session.user.picture
          : null;
        ctx.sessionRestored();
      }
      if (resume || reconnect || ui.syncState === "error") automatic.schedule();
    },
    account,
    nickname() {
      // Dismissal is a tab preference. Only submitting changes the profile.
      sessionStorage.setItem("batch:nickname:" + ui.key, "seen");
      modal("Choisis ton pseudo", nicknameField(), saveNickname);
    },
    connect() {
      if (!ui.offline) return reopenSession();
      if (!navigator.onLine) return toast("Connexion requise.");
      ctx.close();
      return ctx.actions.refresh(true);
    },
    login() {
      location.assign(api.loginUrl(location.href));
    },
    consent() {
      location.assign(api.driveConsentUrl(location.href));
    },
    async sync() {
      ctx.close();
      toast("Vérification de Drive…");
      await syncDrive(false);
    },
    async disconnect() {
      if (!confirm("Dissocier Drive pour cette session ?")) return;
      await api.disconnectDrive();
      await reopenSession();
    },
    async logout() {
      localStorage.setItem(pendingLogout, "1");
      detach();
      await open("guest");
      try {
        await api.logout();
      } catch (error) {
        if (error.status !== 401) throw error;
      }
      localStorage.removeItem(pendingLogout);
      ui.logoutPending = false;
      render();
      toast("Déconnexion confirmée.");
    },
    trust() {
      if (localStorage.getItem(trusted)) localStorage.removeItem(trusted);
      else if (
        confirm(
          "Sur cet appareil de confiance, autoriser tout le profil, journal et pesées inclus, sans vérification de session en cas de panne réseau ?",
        )
      )
        localStorage.setItem(trusted, ui.key);
      account();
    },
    async guest() {
      sessionStorage.removeItem("batch:demo");
      detach();
      await open("guest");
    },
    async demo() {
      detach();
      sessionStorage.setItem("batch:demo", "1");
      // Opening the demo from settings restarts it from the current defaults.
      await write("demo", await read("demo"), {
        data: initial(true),
        clearPhotos: true,
        anchor: null,
      });
      await open("demo");
      location.hash = "semaine";
    },
    export: () => download(ui.record.data),
    async adopt() {
      const guest = await read("guest");
      requireThat(guest, "Aucun espace invité.");
      if (
        confirm(
          "Remplacer les données locales du compte par celles de l’invité, journal inclus ? Les photos du compte seront effacées. Les photos invitées restent dans l’espace invité.",
        )
      ) {
        await replace(guest.data, true);
        ctx.close();
      }
    },
    import() {
      pickJson(ctx, async (json) => {
        const data = validate(json);
        if (
          confirm(
            "Remplacer les données de cet espace ? Les photos des recettes absentes du fichier seront supprimées.",
          )
        )
          await replace(data);
      });
    },
    reset() {
      modal(
        "Réinitialiser cet espace",
        "<p>Les données de cet espace seront retirées de cet appareil. Drive restera inchangé. Les photos locales seront perdues, même après un export JSON.</p>" +
          input("Saisis EFFACER", "confirm"),
        async (v) => {
          requireThat(v.confirm === "EFFACER", "Confirmation incorrecte.");
          const leavingDemo = ui.key === "demo";
          ui.record = await write(ui.key, ui.record, {
            data: initial(false),
            clearPhotos: true,
            anchor: null,
          });
          automatic.cancel();
          ui.syncState = null;
          clearReminders(ui.key);
          if (leavingDemo) {
            sessionStorage.removeItem("batch:demo");
            await open("guest");
          } else render();
          toast("Espace local réinitialisé.");
        },
      );
    },
  };
}
