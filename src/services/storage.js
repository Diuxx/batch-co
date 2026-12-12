import { validate } from "../core/schema.js";
const database = new Promise((resolve, reject) => {
  const request = indexedDB.open("batch-and-co", 1);
  request.onupgradeneeded = () => request.result.createObjectStore("profiles");
  request.onsuccess = () => resolve(request.result);
  request.onerror = () => reject(request.error);
});
export async function read(key) {
  const db = await database;
  return new Promise((resolve, reject) => {
    const r = db.transaction("profiles").objectStore("profiles").get(key);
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
    throw Error("Document trop volumineux (5 Mio maximum). Retire des photos.");
  const db = await database;
  return new Promise((resolve, reject) => {
    const tx = db.transaction("profiles", "readwrite");
    const store = tx.objectStore("profiles"),
      request = store.get(key);
    request.onsuccess = () => {
      if (request.result?.revision !== previous?.revision) {
        tx.abort();
        return;
      }
      store.put(next, key);
    };
    tx.onabort = () =>
      reject(
        tx.error ??
          Error("Données modifiées dans un autre onglet. Recharge la page."),
      );
    tx.oncomplete = () => resolve(next);
  });
}
