// Офлайн-кэш. Оболочка — из кэша, данные и ключи — сначала из сети (чтобы обновления доходили), без сети — из кэша.
const VERSION = "my2rgtwg";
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

/* уведомления: сам пуш пустой, текст забираем у скрипта по пропуску этого устройства */
const kv = k => new Promise(res => { const r = indexedDB.open("baza", 1); r.onupgradeneeded = () => r.result.createObjectStore("kv"); r.onerror = () => res(); r.onsuccess = () => { try { const q = r.result.transaction("kv").objectStore("kv").get(k); q.onsuccess = () => res(q.result); q.onerror = () => res(); } catch (e) { res(); } }; });
async function notes() {
  const s = await kv("lock") || await kv("sess"); if (!s || !s.t) return [];
  const c = new AbortController(), t = setTimeout(() => c.abort(), 27000);
  try { const r = await fetch(s.sc, { method: "POST", credentials: "omit", signal: c.signal, body: JSON.stringify({ a: "note", u: s.uid, d: s.d, t: s.t }) }); const j = await r.json(); return j.s === "ok" ? j.list : []; } catch (e) { return []; } finally { clearTimeout(t); }
}
self.addEventListener("push", e => e.waitUntil(notes().then(l => Promise.all((l.length ? l : [{ a: "На режиме", b: "Есть новое. Открой приложение.", go: "home" }]).map((n, i) => self.registration.showNotification(n.a, { body: n.b, icon: "icon-192.png", badge: "icon-192.png", lang: "ru", tag: n.go + "-" + (l.length ? Date.now() + i : "0"), renotify: true, data: { go: n.go } })))).then(() => self.clients.matchAll({ type: "window", includeUncontrolled: true })).then(w => w.forEach(c => c.postMessage({ pushed: 1 })))));
self.addEventListener("notificationclick", e => {
  e.notification.close(); const go = (e.notification.data || {}).go || "home";
  e.waitUntil(self.clients.matchAll({ type: "window", includeUncontrolled: true }).then(w => { if (w.length) { w[0].postMessage({ go }); return w[0].focus(); } return self.clients.openWindow("./" + (go === "home" ? "" : "?go=" + go)); }));
});
