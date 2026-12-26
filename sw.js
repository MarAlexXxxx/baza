// Офлайн-кэш. Оболочка — из кэша, данные и ключи — сначала из сети (чтобы обновления доходили), без сети — из кэша.
const VERSION = "my45oa9k";
const CACHE = "baza-" + VERSION;
const SHELL = ["./", "index.html", "manifest.webmanifest", "icon.svg", "icon-192.png", "icon-512.png", "icon-maskable-512.png", "apple-touch-icon.png", "fonts/inter-cyr.woff2", "fonts/inter-lat.woff2", "fonts/mono-cyr.woff2", "fonts/mono-lat.woff2"];
const FRESH = ["data.enc", "keys.json", "adm.enc"];
self.addEventListener("install", e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll([...SHELL, "keys.json"].map(u => new Request(u, { cache: "no-cache" })))).then(() => self.skipWaiting()));
});
self.addEventListener("activate", e => {
  // здесь ничего не ждём: пока идёт activate, все запросы страниц стоят, и перезагрузка зависла бы
  e.waitUntil(self.clients.claim().then(() => { renew(); }));
});
/* страница прошлых версий не умеет входить по новой схеме и сама не обновляется: не ответила — перезагружаем */
async function renew() {
  const w = await self.clients.matchAll({ type: "window" });
  await Promise.all(w.map(c => new Promise(res => { const m = new MessageChannel(), t = setTimeout(() => { c.navigate(c.url).then(res, res); }, 2000); m.port1.onmessage = () => { clearTimeout(t); res(); }; c.postMessage({ alive: 1 }, [m.port2]); })));
}
const hitOf = q => caches.open(CACHE).then(c => c.match(q, { ignoreSearch: true })).then(h => h || caches.match(q, { ignoreSearch: true }));
/* база (10 МБ) докачивается позже, чтобы не задерживать новую оболочку; старый кэш живёт, пока она не скачалась */
let tidy = null;
async function finish() {
  await new Promise(r => setTimeout(r, 15000));   // при входе страница скачивает базу сама
  const c = await caches.open(CACHE); if (!(await c.match("data.enc"))) await c.add(new Request("data.enc", { cache: "no-cache" }));
  for (const k of await caches.keys()) if (k.startsWith("baza-") && k !== CACHE) await caches.delete(k);
}
self.addEventListener("fetch", e => {
  if (!tidy) { tidy = finish().catch(() => { tidy = null; }); e.waitUntil(tidy); }
  const url = new URL(e.request.url);
  if (e.request.method !== "GET" || url.origin !== location.origin) return;
  const name = url.pathname.split("/").pop();
  if (name === "version.json" || (name === "keys.json" && url.searchParams.has("t"))) { e.respondWith(fetch(e.request, { cache: "no-store" })); return; }
  if (FRESH.includes(name)) {
    e.respondWith(fetch(e.request, { cache: "no-cache" }).then(r => { if (r.ok) { const c = r.clone(); caches.open(CACHE).then(x => x.put(e.request, c)); } return r; }).catch(() => hitOf(e.request)));
    return;
  }
  e.respondWith(hitOf(e.request).then(hit => hit || fetch(e.request).then(r => { if (r.ok) { const c = r.clone(); caches.open(CACHE).then(x => x.put(e.request, c)); } return r; })));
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
