import { accountView } from "./account-view.js";
import { clearReminders } from "../services/water-reminders.js";
import { pickJson } from "./json-import.js";
import { IdentityApi } from "../services/api.js";
import { baseUrl, appId } from "../services/config.js";
import { synchronize } from "../services/sync.js";
import { read } from "../services/storage.js";
import { initial } from "../core/seed.js";
import { validate } from "../core/schema.js";
import { requireThat, dateKey } from "../core/model.js";
import { esc, button, primary, input } from "./components.js";
const api = new IdentityApi({ baseUrl, appId });
const trusted = "batch:offline";
const active = "batch:google";
const pendingLogout = "batch:pending-logout";
function userKey(session) {
  const id = session?.user?.id;
  const validId =
    (Number.isSafeInteger(id) && id > 0) ||
    (typeof id === "string" && id.length > 0);
  return session?.authenticated === true && validId ? "user:" + id : null;
}
export function profile(ctx) {
  const { ui, modal, toast, render, write } = ctx;
  let session;
  function detach() {
    localStorage.removeItem(active);
    localStorage.removeItem(trusted);
  }
  async function open(key, offline = false) {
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
        location.hash === "#courses" || offline
          ? sessionStorage.getItem("batch:date:" + key) || dateKey()
          : dateKey(),
      owner:
        key === "demo"
          ? "Démonstration"
          : key === "guest"
            ? "Invité"
            : offline
              ? "Courses hors ligne"
              : session.user.name || session.user.email || "Compte Google",
    });
    ui.picture =
      key.startsWith("user:") &&
      !offline &&
      /^https:\/\//.test(session.user.picture)
        ? session.user.picture
        : null;
    if (offline) location.hash = "courses";
    render();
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
  async function connect() {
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
  async function sync() {
    const key = ui.key,
      record = ui.record;
    const verify = async () => {
      await verifySession();
      requireThat(session.driveConnected, "Réautorise Drive depuis le compte.");
      requireThat(
        key === localStorage.getItem(active) &&
          (await read(key)).revision === record.revision,
        "Profil ou données modifiés. Recharge la page.",
      );
    };
    const choose = (exists) => {
      if (!exists) return "push";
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
      toast("Synchronisation annulée.");
      return;
    }
    const incomingIds = new Set(result.data.recipes.map((recipe) => recipe.id));
    if (
      record.data.recipes.some((recipe) => !incomingIds.has(recipe.id)) &&
      !confirm(
        "Des recettes sont absentes de Drive. Supprimer ces recettes et leurs photos locales de cet appareil ?",
      )
    )
      return;
    ui.record = await write(key, record, result);
    render();
    toast("Drive synchronisé · version " + result.anchor.version);
  }
  function updateOfflineAccess(key, enabled) {
    requireThat(key === ui.key && !ui.offline, "Profil modifié.");
    if (!enabled) {
      if (localStorage.getItem(trusted) === key)
        localStorage.removeItem(trusted);
      return;
    }
    if (
      confirm(
        "Sur cet appareil de confiance, autoriser la liste de courses sans vérification de session en cas de panne réseau ?",
      )
    )
      localStorage.setItem(trusted, key);
  }
  function account() {
    const key = ui.key;
    const allowed = () => localStorage.getItem(trusted) === key;
    const form = modal(
      "Mon espace",
      accountView(ui, ctx.state().settings.nickname, allowed()),
    );
    const access = form.elements.offlineAccess;
    if (!access) return;
    access.onchange = async () => {
      const requested = access.checked;
      // Keep the switch in its saved state if confirmation or storage fails.
      access.checked = !requested;
      await ctx.run(() => {
        updateOfflineAccess(key, requested);
        access.checked = allowed();
      });
    };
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
          key &&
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
    async refresh() {
      if (!ui.key?.startsWith("user:") || !navigator.onLine) return;
      await verifySession();
      if (ui.offline) {
        ui.offline = false;
        ui.owner = session.user.name || session.user.email || "Compte Google";
        ui.picture = /^https:\/\//.test(session.user.picture)
          ? session.user.picture
          : null;
        render();
      }
    },
    account,
    nickname() {
      // Dismissal is a tab preference. Only submitting changes the profile.
      sessionStorage.setItem("batch:nickname:" + ui.key, "seen");
      modal("Choisis ton pseudo", nicknameField(), saveNickname);
    },
    connect,
    login() {
      location.assign(api.loginUrl(location.href));
    },
    consent() {
      location.assign(api.driveConsentUrl(location.href));
    },
    async sync() {
      if (
        !confirm(
          "Synchroniser ce profil avec Drive, journal et pesées inclus ? Si le fichier est absent, il sera créé. Les photos restent sur cet appareil.",
        )
      )
        return;
      ctx.close();
      toast("Vérification de Drive…");
      await ctx.withSaving("drive", sync);
    },
    async disconnect() {
      if (!confirm("Dissocier Drive pour cette session ?")) return;
      await api.disconnectDrive();
      await connect();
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
    editNickname() {
      const form = modal(
        "Modifier mon pseudo",
        nicknameField(),
        async (values) => {
          await saveNickname(values);
          account();
        },
      );
      form.elements.nickname.select();
    },
    async checkDrive() {
      await verifySession();
      account();
    },
    confirmLogout() {
      if (confirm("Te déconnecter de Google et revenir à l’espace invité ?"))
        return ctx.actions.logout();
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
