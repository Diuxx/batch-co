import { validate } from "../core/schema.js";
import { requireThat } from "../core/model.js";
export async function hash(data) {
  const bytes = new TextEncoder().encode(JSON.stringify(data));
  return [...new Uint8Array(await crypto.subtle.digest("SHA-256", bytes))]
    .map((n) => n.toString(16).padStart(2, "0"))
    .join("");
}
export function direction(anchor, local, remote, version) {
  if (local === remote) return "same";
  if (!anchor) return "choose";
  if (local === anchor.digest) return "pull";
  if (remote === anchor.digest && version === anchor.version) return "push";
  return "choose";
}
export async function synchronize({ api, owner, record, verify, choose }) {
  await verify();
  const remote = await api.readDocument();
  const { version, data } = remote;
  requireThat(
    Number.isSafeInteger(version) &&
      version >= 0 &&
      (data === null) === (version === 0),
    "Réponse Drive incohérente.",
  );
  requireThat(
    !data || data.owner === owner,
    "Ce document Drive appartient à un autre profil.",
  );
  const incoming = data ? validate(data.content) : null;
  const localHash = await hash(record.data),
    remoteHash = incoming ? await hash(incoming) : null;
  let action = incoming
    ? direction(record.anchor, localHash, remoteHash, version)
    : "choose";
  if (action === "choose") action = await choose(!!incoming);
  if (!action) return null;
  await verify();
  let confirmed = version;
  if (action === "push") {
    const document = { owner, content: record.data };
    const bytes = new TextEncoder().encode(
      JSON.stringify({ version, data: document }),
    ).length;
    requireThat(
      bytes <= 1024 * 1024,
      "Limite Drive de 1 Mio dépassée. Exporte ton JSON. La copie locale est conservée.",
    );
    const saved = await api.saveDocument(version, document);
    requireThat(
      Number.isSafeInteger(saved.version) && saved.version > version,
      "Version Drive non confirmée.",
    );
    confirmed = saved.version;
    await verify();
  }
  const pulled = action === "pull";
  return {
    data: pulled ? incoming : record.data,
    backup: pulled ? record.data : record.backup,
    anchor: {
      version: confirmed,
      digest: pulled ? remoteHash : localHash,
      at: new Date().toISOString(),
    },
  };
}
