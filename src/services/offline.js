export async function prepareOffline(report) {
  if (
    !window.isSecureContext ||
    !navigator.serviceWorker ||
    location.port === "8083"
  ) {
    report("Mode hors ligne indisponible");
    return;
  }
  const workers = navigator.serviceWorker;
  function ready(worker) {
    const { port1, port2 } = new MessageChannel();
    function finish(message) {
      clearTimeout(timeout);
      port1.close();
      report(message);
    }
    const timeout = setTimeout(
      () => finish("Disponibilité hors ligne à vérifier"),
      5000,
    );
    port1.onmessage = ({ data }) =>
      finish(
        data === true ? "Disponible hors ligne" : "Cache hors ligne incomplet",
      );
    try {
      worker.postMessage("check-offline", [port2]);
    } catch (error) {
      console.warn("Offline worker unavailable", error);
      finish("Disponibilité hors ligne à vérifier");
    }
  }
  try {
    if (!navigator.onLine && workers.controller)
      return ready(workers.controller);
    const registration = await workers.register("./sw.js", {
      updateViaCache: "none",
    });
    if (registration.active?.state === "activated")
      return ready(registration.active);
    const worker =
      registration.installing || registration.waiting || registration.active;
    if (!worker) throw Error("No service worker found");
    function check() {
      if (worker.state === "activated") ready(worker);
      else if (worker.state === "redundant")
        report("Installation hors ligne échouée");
      else return;
      worker.removeEventListener("statechange", check);
    }
    worker.addEventListener("statechange", check);
    check();
  } catch (error) {
    console.warn("Offline registration failed", error);
    if (workers.controller) ready(workers.controller);
    else report("Installation hors ligne échouée");
  }
}
