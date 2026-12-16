// Only public build assets are cached. Session and Drive never enter this cache.
const prefix = "batch-shell:" + self.registration.scope + ":";
const cacheName = prefix + build;
const paths = new Set(
  assets.map((f) => new URL(f, self.registration.scope).href),
);
self.addEventListener("install", (event) =>
  event.waitUntil(
    caches.open(cacheName).then((cache) =>
      cache.addAll(
        assets.map(
          (f) =>
            new Request(new URL(f, self.registration.scope), {
              cache: "reload",
              redirect: "error",
              credentials: "omit",
            }),
        ),
      ),
    ),
  ),
);
self.addEventListener("activate", (event) =>
  event.waitUntil(
    (async () => {
      for (const key of await caches.keys())
        if (key.startsWith(prefix) && key !== cacheName)
          await caches.delete(key);
      await self.clients.claim();
    })(),
  ),
);
self.addEventListener("fetch", (event) => {
  const url = new URL(event.request.url);
  if (event.request.method !== "GET" || url.search) return;
  url.hash = "";
  if (url.href === self.registration.scope) url.pathname += "index.html";
  if (paths.has(url.href))
    event.respondWith(
      caches
        .open(cacheName)
        .then((cache) => cache.match(url.href))
        .then((hit) => hit || fetch(event.request)),
    );
});

self.addEventListener("message", (event) => {
  if (event.data !== "check-offline" || !event.ports[0]) return;
  event.waitUntil(
    (async () => {
      try {
        const cache = await caches.open(cacheName);
        const urls = new Set(
          (await cache.keys()).map((request) => request.url),
        );
        event.ports[0].postMessage([...paths].every((url) => urls.has(url)));
      } catch (error) {
        console.warn("Offline cache verification failed", error);
        event.ports[0].postMessage(false);
      }
    })(),
  );
});
