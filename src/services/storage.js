import { validate } from "../core/schema.js";
let connection;
function database() {
  return (connection ??= new Promise((resolve, reject) => {
    const request = indexedDB.open("batch-and-co", 2);
    request.onupgradeneeded = ({ oldVersion }) => {
      if (oldVersion < 1) request.result.createObjectStore("profiles");
      request.result.createObjectStore("photos");
    };
    request.onblocked = () =>
      reject(
        Error("Ferme les autres onglets de Batch & Co puis recharge la page."),
      );
    request.onsuccess = () => {
      request.result.onversionchange = () => request.result.close();
      resolve(request.result);
    };
    request.onerror = () => reject(request.error);
  }));
}
export const read = (key) => lookup("profiles", key);
export const readPhoto = (profile, recipe) =>
  lookup("photos", [profile, recipe]);

async function lookup(store, key) {
  const db = await database();
  return new Promise((resolve, reject) => {
    const r = db.transaction(store).objectStore(store).get(key);
    r.onerror = () => reject(r.error);
    r.onsuccess = () => resolve(r.result);
  });
}
// Compare and write inside the same transaction to reject stale tabs.
export async function write(key, previous, changes) {
  const { data, anchor = previous?.anchor ?? null } = changes;
  const next = { data: validate(data), anchor, revision: crypto.randomUUID() };
  if (
    new TextEncoder().encode(JSON.stringify(next.data)).length >
    5 * 1024 * 1024
  )
    throw Error("Document trop volumineux (5 Mio maximum).");
  const db = await database();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(["profiles", "photos"], "readwrite");
    const store = tx.objectStore("profiles"),
      request = store.get(key);
    request.onsuccess = () => {
      if (request.result?.revision !== previous?.revision) {
        tx.abort();
        return;
      }
      // Keep local photos for matching IDs on import and Drive pulls.
      const photos = tx.objectStore("photos");
      const ids = new Set(next.data.recipes.map((recipe) => recipe.id));
      for (const recipe of request.result?.data.recipes ?? []) {
        if (changes.clearPhotos || !ids.has(recipe.id))
          photos.delete([key, recipe.id]);
      }
      const photo = changes.photo;
      if (photo && ids.has(photo.id)) {
        if (photo.blob) photos.put(photo.blob, [key, photo.id]);
        else photos.delete([key, photo.id]);
      }
      store.put(next, key);
    };
    tx.onabort = () => {
      if (tx.error?.name === "QuotaExceededError")
        return reject(
          Error("Espace insuffisant. Libère de la place puis réessaie."),
        );

      reject(
        tx.error ??
          Error("Données modifiées dans un autre onglet. Recharge la page."),
      );
    };
    tx.oncomplete = () => resolve(next);
  });
}
