const VERSION = "livredebord-v31";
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
  "js/donnees-techniques.js",
  "js/carnet-entretient.js",
  "js/carburant.js",
  "js/adblue.js",
  "js/pneumatique.js",
  "js/gaz.js",
  "js/autonomie-electrique.js",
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
  if (e.request.method !== "GET") return;
  e.respondWith(
    fetch(e.request, { cache: "reload" }).then(function (rep) {
      if (rep.ok) {
        const copie = rep.clone();
        caches.open(VERSION).then(function (c) { c.put(e.request, copie); });
      }
      return rep;
    }).catch(function () {
      return caches.match(e.request).then(function (r) {
        if (r) return r;
        if (e.request.mode === "navigate") return caches.match("index.html");
        return Response.error();
      });
    })
  );
});
