// Minimal service worker: makes Pebble installable and lets the app shell open when offline.
// Everything is network-first, so a new deploy is always picked up straight away.
const SHELL = "pebble-shell-v1";

self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== SHELL).map((k) => caches.delete(k)))).then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (e) => {
  const req = e.request;
  if (req.method !== "GET" || req.mode !== "navigate") return; // only page loads; data/API calls go straight to the network
  e.respondWith(
    fetch(req)
      .then((res) => {
        const copy = res.clone();
        caches.open(SHELL).then((c) => c.put("/", copy));
        return res;
      })
      .catch(() => caches.match("/").then((r) => r || Response.error())),
  );
});
