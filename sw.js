// Service Worker: legt die App im Gerät ab, damit sie auch ohne Internet startet.
//
// WICHTIG: Nach jeder Änderung an index.html (oder anderen Dateien) die Versionsnummer
// unten erhöhen (v1 -> v2 -> v3 ...). Nur dann erkennen Geräte die neue Version sofort.
const CACHE = "exchange-calc-v1";

// Alle Dateien der App (relative Pfade, damit sie auch in einem Unterordner wie GitHub Pages funktionieren)
const ASSETS = [
  "./",
  "index.html",
  "manifest.webmanifest",
  "icons/icon-192.png",
  "icons/icon-512.png",
  "icons/icon-maskable-512.png",
  "icons/apple-touch-icon.png"
];

// Startseite, die für jede Navigation innerhalb der App ausgeliefert wird
const INDEX = new URL("index.html", self.registration.scope).href;

// Installation: alle Dateien frisch laden (am HTTP-Cache vorbei) und speichern
self.addEventListener("install", function (event) {
  event.waitUntil(
    caches.open(CACHE).then(function (cache) {
      return Promise.all(
        ASSETS.map(function (path) {
          return fetch(new Request(path, { cache: "reload" })).then(function (response) {
            if (!response.ok) throw new Error("Download fehlgeschlagen: " + path);
            return cache.put(path, response);
          });
        })
      );
    }).then(function () {
      return self.skipWaiting();
    })
  );
});

// Aktivierung: alte Versionen des Speichers löschen
self.addEventListener("activate", function (event) {
  event.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(
        keys.filter(function (key) { return key !== CACHE; })
            .map(function (key) { return caches.delete(key); })
      );
    }).then(function () {
      return self.clients.claim();
    })
  );
});

// Abruf: sofort aus dem Speicher antworten, im Hintergrund die neueste Version nachladen.
// Ohne Internet bleibt die gespeicherte Version.
self.addEventListener("fetch", function (event) {
  const request = event.request;
  if (request.method !== "GET") return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  // Jede Seitenanfrage innerhalb der App zeigt die Startseite
  const key = request.mode === "navigate" ? INDEX : request;

  event.respondWith(
    caches.open(CACHE).then(function (cache) {
      return cache.match(key).then(function (cached) {
        const update = fetch(request).then(function (response) {
          if (response && response.ok) cache.put(key, response.clone());
          return response;
        }).catch(function () {
          return null;
        });

        if (cached) {
          event.waitUntil(update);
          return cached;
        }
        return update.then(function (response) {
          return response || new Response("Offline", { status: 503, statusText: "Offline" });
        });
      });
    })
  );
});
