// Офлайн-кэш. Оболочка — из кэша, данные и ключи — сначала из сети (чтобы обновления доходили), без сети — из кэша.
const VERSION = "my2lgdwn";
const CACHE = "baza-" + VERSION;
const SHELL = ["./", "index.html", "manifest.webmanifest", "icon.svg", "icon-192.png", "icon-512.png", "icon-maskable-512.png", "apple-touch-icon.png", "fonts/inter-cyr.woff2", "fonts/inter-lat.woff2", "fonts/mono-cyr.woff2", "fonts/mono-lat.woff2"];
const FRESH = ["data.enc", "keys.json"];
self.addEventListener("install", e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll([...SHELL, ...FRESH].map(u => new Request(u, { cache: "no-cache" })))).then(() => self.skipWaiting()));
});
self.addEventListener("activate", e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith("baza-") && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener("fetch", e => {
  const url = new URL(e.request.url);
  if (e.request.method !== "GET" || url.origin !== location.origin) return;
  const name = url.pathname.split("/").pop();
  if (name === "version.json" || (name === "keys.json" && url.searchParams.has("t"))) { e.respondWith(fetch(e.request, { cache: "no-store" })); return; }
  if (FRESH.includes(name)) {
    e.respondWith(fetch(e.request, { cache: "no-cache" }).then(r => { if (r.ok) { const c = r.clone(); caches.open(CACHE).then(x => x.put(e.request, c)); } return r; }).catch(() => caches.match(e.request, { ignoreSearch: true })));
    return;
  }
  e.respondWith(caches.match(e.request, { ignoreSearch: true }).then(hit => hit || fetch(e.request).then(r => { if (r.ok) { const c = r.clone(); caches.open(CACHE).then(x => x.put(e.request, c)); } return r; })));
});
