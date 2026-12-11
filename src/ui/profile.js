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
    const record =
      (await read(key)) ??
      (await write(key, undefined, { data: initial(key === "demo") }));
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
      nicknameAsked: false,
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
  async function connect() {
    session = await api.getSession();
    session.driveConnected = session.driveConnected === true;
    const key = userKey(session);
    if (!key) {
      detach();
      await open("guest");
      throw Error("Session Google absente ou expirée.");
    }
    if (localStorage.getItem(trusted) !== key) localStorage.removeItem(trusted);
    sessionStorage.removeItem("batch:demo");
    localStorage.setItem(active, key);
    await open(key);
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
  async function replace(data) {
    ui.record = await write(ui.key, ui.record, {
      data,
      anchor: null,
      backup: ui.record.data,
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
      if (!exists)
        return confirm(
          "Envoyer toutes les données de ce profil, pesées et journal inclus, à Drive ?",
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
      toast("Synchronisation annulée.");
      return;
    }
    ui.record = await write(key, record, result);
    render();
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
        "<p>Synchronisation manuelle du document complet, journal et pesées inclus. " +
        (last
          ? "Dernière confirmation · " +
            new Date(last.at).toLocaleString("fr-FR")
          : "Aucune synchronisation confirmée.") +
        "</p>";
      body += session.driveConnected
        ? primary("sync", "Synchroniser avec Drive") +
          button("disconnect", "Dissocier Drive")
        : primary("consent", "Autoriser Drive");
      body +=
        button(
          "trust",
          allowed
            ? "Désactiver les courses hors ligne"
            : "Autoriser les courses hors ligne",
        ) +
        button("adopt", "Copier les données invitées") +
        button("logout", "Déconnexion Google");
    } else body += primary("login", "Connexion Google");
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
      s.settings.nickname = v.nickname.trim();
    });
  return {
    async start() {
      const url = new URL(location.href),
        callback = url.searchParams.has("auth");
      if (callback) {
        url.searchParams.delete("auth");
        history.replaceState(null, "", url);
      }
      const key = localStorage.getItem(active);
      if (!callback && !key && sessionStorage.getItem("batch:demo"))
        return open("demo");
      try {
        await connect();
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
      }
    },
    async refresh() {
      if (!ui.key?.startsWith("user:") || ui.offline || !navigator.onLine)
        return;
      await verifySession();
    },
    account,
    nickname() {
      const dialog = document.querySelector("wa-dialog");
      modal("Choisis ton pseudo", nicknameField(), saveNickname);
      // Dismissing the prompt keeps the default name instead of asking again.
      dialog.addEventListener(
        "wa-after-hide",
        (event) => {
          if (event.target === dialog && !ctx.state().settings.nickname)
            ctx.commit((s) => {
              s.settings.nickname = "Invité";
            });
        },
        { once: true },
      );
    },
    connect,
    login() {
      location.assign(api.loginUrl(location.href));
    },
    consent() {
      location.assign(api.driveConsentUrl(location.href));
    },
    async sync() {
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
      detach();
      await open("guest");
      await api.logout();
      toast("Déconnexion confirmée.");
    },
    trust() {
      if (localStorage.getItem(trusted)) localStorage.removeItem(trusted);
      else if (
        confirm(
          "Sur cet appareil de confiance, autoriser la liste de courses sans vérification de session en cas de panne réseau ?",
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
        backup: null,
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
          "Remplacer les données locales du compte par celles de l’invité, journal inclus ? La copie invitée reste accessible.",
        )
      ) {
        await replace(guest.data);
        ctx.close();
      }
    },
    import() {
      const picker = document.createElement("input");
      picker.type = "file";
      picker.accept = ".json,application/json";
      picker.onchange = async () => {
        const file = picker.files[0];
        if (!file) return;
        try {
          requireThat(file.size <= 5 * 1024 * 1024, "Limite de 5 Mio.");
          let json;
          try {
            json = JSON.parse(await file.text());
          } catch {
            throw Error("Ce fichier n’est pas un JSON valide.");
          }
          const data = validate(json);
          if (confirm("Remplacer les données de cet espace ?"))
            await replace(data);
        } catch (error) {
          toast("Import impossible · " + error.message);
        }
      };
      picker.click();
    },
    reset() {
      modal(
        "Réinitialiser cet espace",
        "<p>Les données de cet espace seront retirées de cet appareil. Drive restera inchangé. Exporte tes données avant de continuer.</p>" +
          input("Saisis EFFACER", "confirm"),
        async (v) => {
          requireThat(v.confirm === "EFFACER", "Confirmation incorrecte.");
          const leavingDemo = ui.key === "demo";
          ui.record = await write(ui.key, ui.record, {
            data: initial(false),
            backup: null,
            anchor: null,
          });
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
