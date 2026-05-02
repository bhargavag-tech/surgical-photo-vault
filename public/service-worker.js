const CACHE_NAME = "surgvault-v1";
const STATIC_ASSETS = ["/", "/index.html", "/static/js/main.chunk.js", "/static/css/main.chunk.css"];

self.addEventListener("install", (e) => {
  e.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(STATIC_ASSETS).catch(() => {}))
  );
  self.skipWaiting();
});

self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
    )
  );
  self.clients.claim();
});

// Network first for API calls, cache first for static assets
self.addEventListener("fetch", (e) => {
  const url = new URL(e.request.url);
  // Skip supabase and external API calls — always fresh
  if (url.hostname.includes("supabase") || url.hostname.includes("qrserver")) return;
  e.respondWith(
    fetch(e.request).catch(() => caches.match(e.request))
  );
});
