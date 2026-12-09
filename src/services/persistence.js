export async function requestPersistentStorage(storage) {
  if (!storage || typeof storage.persisted !== "function") return "unsupported";
  if (await storage.persisted()) return "granted";
  if (typeof storage.persist !== "function") return "unsupported";
  return (await storage.persist()) ? "granted" : "denied";
}
