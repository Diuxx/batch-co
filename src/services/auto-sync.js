// The persisted anchor is the user's confirmation of a first Drive sync.
// Imports and resets clear it, so they cannot trigger a remote overwrite.
export function autoSync({
  ui,
  online,
  editing,
  synchronize,
  update,
  delay = 2000,
}) {
  let timer;
  function cancel() {
    clearTimeout(timer);
  }
  function schedule() {
    cancel();
    if (
      !ui.key?.startsWith("user:") ||
      !ui.record?.anchor ||
      ui.syncState === "conflict"
    )
      return;
    const key = ui.key;
    ui.syncState = "pending";
    update();
    if (!online() || ui.offline || !ui.driveConnected) return;
    timer = setTimeout(async () => {
      if (
        ui.key !== key ||
        !ui.record.anchor ||
        !online() ||
        ui.offline ||
        !ui.driveConnected
      )
        return;
      if (editing()) return schedule();
      await synchronize();
    }, delay);
  }
  return { schedule, cancel };
}
