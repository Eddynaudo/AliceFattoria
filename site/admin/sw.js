// La Graziosa — app di gestione: notifiche push e apertura veloce
const CACHE = "gz-admin-v19";
const SHELL = ["/admin/", "/admin/admin.css", "/admin/admin.js", "/admin/config.js", "/admin/vendor/supabase-2.45.4.js", "/admin/icon-192.png", "/img/logo.webp"];
self.addEventListener("install", (e) => { self.skipWaiting(); e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).catch(() => {})); });
self.addEventListener("activate", (e) => e.waitUntil(caches.keys().then((k) => Promise.all(k.filter((x) => x !== CACHE).map((x) => caches.delete(x)))).then(() => self.clients.claim())));
// rete prima, copia locale se si è senza campo
self.addEventListener("fetch", (e) => {
  const u = new URL(e.request.url);
  if (e.request.method !== "GET" || u.origin !== location.origin || !u.pathname.startsWith("/admin/")) return;
  // "no-cache": chiede sempre al server se il file è cambiato, così gli aggiornamenti arrivano subito
  e.respondWith(fetch(e.request, { cache: "no-cache" }).then((r) => { const c = r.clone(); caches.open(CACHE).then((x) => x.put(e.request, c)); return r; }).catch(() => caches.match(e.request, { ignoreSearch: true }).then((r) => r || caches.match("/admin/"))));
});
// I link che arrivano dal server iniziano con /admin/: li riporto dentro la cartella dove è installata l'app
const fix = (u) => (/^\/admin\//.test(u || "") ? new URL(self.registration.scope).pathname + u.slice(7) : u);
self.addEventListener("push", (e) => {
  let d = {}; try { d = e.data.json(); } catch (x) { d = { title: "La Graziosa", body: e.data ? e.data.text() : "" }; }
  e.waitUntil(Promise.all([
    self.registration.showNotification(d.title || "La Graziosa", { body: d.body || "", icon: "/admin/icon-192.png", badge: "/admin/badge-96.png", tag: d.tag, renotify: true, vibrate: [180, 80, 180], data: { url: fix(d.url) || "/admin/" } }),
    self.clients.matchAll({ type: "window" }).then((cs) => cs.forEach((c) => c.postMessage({ type: "push", data: d }))),
  ]));
});
self.addEventListener("notificationclick", (e) => {
  e.notification.close(); const url = (e.notification.data && e.notification.data.url) || "/admin/";
  e.waitUntil(self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((cs) => { for (const c of cs) if (c.url.includes("/admin/")) { c.focus(); c.postMessage({ type: "open", url }); return; } return self.clients.openWindow(url); }));
});
