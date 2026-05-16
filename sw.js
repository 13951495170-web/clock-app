const CACHE_NAME = "clock-app-v1";

const PRECACHE_URLS = [
  "./index.html",
  "./manifest.json",
  "./icons/icon.svg",
  "https://fonts.googleapis.com/css2?family=Orbitron:wght@400;700;900&display=swap",
];

function isCacheable(request) {
  if (request.method !== "GET") return false;
  const url = new URL(request.url);
  if (url.protocol !== "https:" && url.origin !== self.location.origin) return false;
  return (
    url.origin === self.location.origin ||
    url.hostname === "fonts.googleapis.com" ||
    url.hostname === "fonts.gstatic.com"
  );
}

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then(async (cache) => {
      await Promise.allSettled(
        PRECACHE_URLS.map((url) =>
          cache.add(
            new Request(url, {
              mode: url.startsWith("http") ? "cors" : "same-origin",
              credentials: "omit",
            })
          )
        )
      );
    })
  );
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys.filter((key) => key !== CACHE_NAME).map((key) => caches.delete(key))
      )
    )
  );
  self.clients.claim();
});

self.addEventListener("fetch", (event) => {
  if (event.request.method !== "GET") return;

  event.respondWith(
    (async () => {
      const cached = await caches.match(event.request);

      if (event.request.mode === "navigate") {
        try {
          const response = await fetch(event.request);
          const cache = await caches.open(CACHE_NAME);
          cache.put(event.request, response.clone());
          cache.put("./index.html", response.clone());
          return response;
        } catch {
          return (
            cached ||
            (await caches.match(event.request, { ignoreSearch: true })) ||
            (await caches.match("./index.html")) ||
            (await caches.match("index.html"))
          );
        }
      }

      if (cached) {
        fetch(event.request)
          .then((response) => {
            if (response.ok && isCacheable(event.request)) {
              caches.open(CACHE_NAME).then((cache) => cache.put(event.request, response));
            }
          })
          .catch(() => {});
        return cached;
      }

      try {
        const response = await fetch(event.request);
        if (response.ok && isCacheable(event.request)) {
          const cache = await caches.open(CACHE_NAME);
          cache.put(event.request, response.clone());
        }
        return response;
      } catch {
        return cached;
      }
    })()
  );
});
