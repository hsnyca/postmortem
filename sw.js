// Fresh files when online, saved copies when offline. Forecasts are never cached.
const CACHE = "postmortem";
const FILES = ["./", "index.html", "style.css", "config.js", "lang.js", "app.js", "side.js", "custom.js", "extras.js",
  "manifest.webmanifest", "icon-192.png", "full.umd.js",
  "https://cdn.jsdelivr.net/npm/exifr@7.1.3/dist/full.umd.js"];

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => Promise.allSettled(FILES.map((f) =>
    fetch(f, f.startsWith("https") ? { mode: "no-cors" } : { cache: "reload" }).then((r) => c.put(f, r))))));
});

self.addEventListener("fetch", (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== "GET" || (url.origin !== location.origin && url.host !== "cdn.jsdelivr.net")) return;
  const fresh = url.origin === location.origin ? fetch(e.request.url, { cache: "no-cache" }) : fetch(e.request);
  e.respondWith(fresh.then((r) => {
    if (r.ok || r.type === "opaque") { const copy = r.clone(); caches.open(CACHE).then((c) => c.put(e.request, copy)); }
    return r;
  }).catch(() => caches.match(e.request, { ignoreSearch: true })));
});
