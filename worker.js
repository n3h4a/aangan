// The production build supplies files and version. Only explicit shell URLs
// enter the cache. Never store runtime responses, including household data.
const base = self.registration.scope;
const prefix = "aangan-shell:" + base + ":";
const key = prefix + version;
const assets = new Set(files.map((file) => new URL(file, base).href));
const home = new URL("index.html", base).href;

self.addEventListener("install", (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(key);
      await cache.addAll(
        [...assets].map(
          (url) => new Request(url, { cache: "reload", credentials: "omit" }),
        ),
      );
    })(),
  );
});

// Wait for the previous version's windows to close before dropping its files.
self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      const keys = await caches.keys();
      await Promise.all(
        keys
          .filter((k) => k.startsWith(prefix) && k !== key)
          .map((k) => caches.delete(k)),
      );
      await self.clients.claim();
    })(),
  );
});
self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET") return;
  const target = request.url === base ? home : request.url;
  if (!assets.has(target)) return;
  event.respondWith(
    (async () => {
      const cached = await caches.match(target, { cacheName: key });
      return cached || fetch(request);
    })(),
  );
});
