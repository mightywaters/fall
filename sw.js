/* Works offline. Tries the network first so updates from GitHub show up. */
var C = "fall-2";
var F = ["./", "index.html", "styles.css", "engine.js", "app.js", "font.woff2", "manifest.webmanifest", "icon-180.png", "icon-192.png", "icon-512.png"];
self.addEventListener("install", function (e) { self.skipWaiting(); e.waitUntil(caches.open(C).then(function (c) { return c.addAll(F); })); });
self.addEventListener("activate", function (e) { e.waitUntil(caches.keys().then(function (k) { return Promise.all(k.filter(function (n) { return n.indexOf("fall-") === 0 && n !== C; }).map(function (n) { return caches.delete(n); })); }).then(function () { return self.clients.claim(); })); });
self.addEventListener("fetch", function (e) {
  if (e.request.method !== "GET" || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(fetch(e.request).then(function (r) { if (r.ok) { var k = r.clone(); e.waitUntil(caches.open(C).then(function (c) { return c.put(e.request, k); })); } return r; })
    .catch(function () { return caches.match(e.request, { ignoreSearch: true }).then(function (r) { return r || (e.request.mode === "navigate" ? caches.match("index.html") : Response.error()); }); }));
});
