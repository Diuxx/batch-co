// Dialogs own one extra history entry while any of them is open, so that the
// browser back button closes the dialog instead of leaving the page.
let dialogs = [];
let owned = false;
let returning = false;
let nextHash = null;

const isOpen = () => dialogs.some((dialog) => dialog.open);

function release() {
  owned = false;
  returning = true;
  history.back();
}

export function overlayOpened() {
  if (owned || returning) return;
  owned = true;
  history.pushState({ overlay: true }, "");
}

/** Goes to a page. The entry of a dialog that just closed is replaced. */
export function navigate(hash) {
  if (returning) {
    nextHash = hash;
  } else if (owned) {
    owned = false;
    location.replace("#" + hash);
  } else {
    location.hash = hash;
  }
}

function onPopState() {
  if (returning) {
    returning = false;
    const hash = nextHash;
    nextHash = null;
    if (hash !== null) navigate(hash);
    else if (isOpen()) overlayOpened();
    return;
  }
  if (history.state?.overlay) {
    // Forward reached the entry of a dialog that is already closed.
    if (!isOpen()) release();
    return;
  }
  owned = false;
  // The last dialog is on top. Any dialog below it stays open.
  const top = dialogs.findLast((dialog) => dialog.open);
  // Same path as Escape, so that a dialog can hold back to protect its input.
  if (top?.dispatchEvent(new Event("cancel", { cancelable: true })))
    top.close();
  if (isOpen()) overlayOpened();
}

/** `stack` lists the dialogs from bottom to top. */
export function initializeOverlayHistory(stack) {
  dialogs = stack;
  window.addEventListener("popstate", onPopState);
  for (const dialog of dialogs) {
    dialog.addEventListener("close", () => {
      // Let the closing action navigate or open another dialog first.
      setTimeout(() => {
        if (owned && !isOpen()) release();
      });
    });
  }
  // A reload closes the dialog but keeps its history entry.
  if (history.state?.overlay) release();
}
