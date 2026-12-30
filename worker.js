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
      // Pages redirects index.html to its directory. Cache the final
      // document directly so a navigation never replays a redirected response.
      await cache.addAll(
        [...assets].filter((url) => url !== home).map(
          (url) => new Request(url, { cache: "reload", credentials: "omit" }),
        ),
      );
      const shell = await fetch(base, {
        cache: "reload",
        credentials: "omit",
        redirect: "error",
      });
      if (!shell.ok) throw Error("Shell unavailable");
      await cache.put(home, shell);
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
  // A stable demo entry lets older clients fetch the current shell on first visit.
  // Only the public shell is cached, never a response carrying query data.
  // Browser history can include a page fragment. It never selects a new
  // document. Keep the exact URL and query allowlist for offline reads.
  const url = request.url.split("#", 1)[0];
  const demoEntry = base.endsWith("/demo/") && [
    "?start=family",
    "?start=parent",
    "?start=parent&lang=hi",
  ].some((suffix) => url === base + suffix);
  const target = url === base || demoEntry ? home : url;
  if (!assets.has(target)) return;
  event.respondWith(
    (async () => {
      const cached = await caches.match(target, { cacheName: key });
      return cached || fetch(request);
    })(),
  );
});

// Only the installed shared scope can receive a server reminder. Payloads
// never supply URLs, titles or names. Scan this scope's windows only.
if (base.endsWith("/app/")) {
  self.addEventListener("push", event => {
    event.waitUntil(self.registration.showNotification("Aangan", {
      body: "A moment for home · घर की खबर देखें",
      tag: "aangan-home",
      icon: new URL("icon-192.png", base).href,
      badge: new URL("sun.svg", base).href,
    }));
  });
  self.addEventListener("notificationclick", event => {
    event.notification.close();
    event.waitUntil((async () => {
      const windows = await self.clients.matchAll({ type: "window" });
      const existing = windows.find(client => client.url.startsWith(base));
      if (existing) {
        await existing.focus();
        existing.postMessage("aangan-open-inbox");
      } else await self.clients.openWindow(base + "#/notifications");
    })());
  });
}
