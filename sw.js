const VERSION = "livredebord-v1";
const COFFRE = [
  "index.html",
  "stats.html",
  "parametres.html",
  "donnees-techniques.html",
  "autonomie-electrique.html",
  "carnet-entretient.html",
  "carburant.html",
  "adblue.html",
  "pneumatique.html",
  "gaz.html",
  "css/style.css",
  "js/model.js",
  "js/storage.js",
  "js/common.js",
  "js/app.js",
  "js/stats.js",
  "js/parametres.js",
  "manifest.webmanifest",
  "assets/icon.svg"
];

self.addEventListener("install", function (e) {
  e.waitUntil(
    caches.open(VERSION).then(function (c) { return c.addAll(COFFRE); }).then(function () { return self.skipWaiting(); })
  );
});

self.addEventListener("activate", function (e) {
  e.waitUntil(
    caches.keys()
      .then(function (cles) { return Promise.all(cles.filter(function (k) { return k !== VERSION; }).map(function (k) { return caches.delete(k); })); })
      .then(function () { return self.clients.claim(); })
  );
});

self.addEventListener("fetch", function (e) {
  e.respondWith(
    caches.match(e.request).then(function (r) { return r || fetch(e.request); })
  );
});
