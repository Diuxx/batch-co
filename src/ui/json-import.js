import { requireThat } from "../core/model.js";

const MAX_IMPORT_BYTES = 5 * 1024 * 1024;

export function pickJson({ ui, run }, apply) {
  // The file chooser may outlive the action that opened it.
  const key = ui.key;
  const revision = ui.record.revision;
  // A restore preview can stay open after the file has been read.
  function ensureCurrent() {
    requireThat(
      ui.key === key && ui.record.revision === revision && !ui.offline,
      "Profil ou données modifiés. Relance l’import.",
    );
  }
  const picker = document.createElement("input");
  picker.type = "file";
  picker.accept = ".json,application/json";
  picker.onchange = () => {
    const file = picker.files[0];
    if (!file) return;
    return run(async () => {
      requireThat(file.size <= MAX_IMPORT_BYTES, "Limite de 5 Mio.");
      const text = await file.text();
      ensureCurrent();
      let data;
      try {
        data = JSON.parse(text);
      } catch {
        throw Error("Ce fichier n’est pas un JSON valide.");
      }
      await apply(data, file, ensureCurrent);
    });
  };
  picker.click();
}
