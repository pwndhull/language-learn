/* Lingua Aperta service worker.
 *
 * Hand-written on purpose (no build plugin). It makes the app open offline:
 * - page loads (navigations): network first, falling back to the cached index.html
 * - other same-origin files (hashed /assets/*, icons, course data): cache first,
 *   then network, saving successful responses for next time
 * - anything cross-origin is left alone
 *
 * Bump VERSION to drop every old cache on the next visit.
 */
const VERSION = "v2";
const CACHE = `lingua-aperta-${VERSION}`;

// Paths are relative to this file, so the app works under /language-learn/.
const PRECACHE = [
  "./",
  "./index.html",
  "./manifest.webmanifest",
  "./favicon.svg",
  "./icons/icon-192.png",
  "./icons/icon-512.png",
  "./icons/icon-maskable-512.png",
  "./icons/apple-touch-icon.png",
];

const INDEX_URL = new URL("./index.html", self.registration.scope).href;

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(CACHE)
      .then((cache) => cache.addAll(PRECACHE))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(keys.filter((key) => key.startsWith("lingua-aperta-") && key !== CACHE).map((key) => caches.delete(key))),
      )
      .then(() => self.clients.claim()),
  );
});

/** Saves a copy of a good same-origin response. */
function store(request, response) {
  if (response && response.ok && response.type === "basic") {
    const copy = response.clone();
    caches.open(CACHE).then((cache) => cache.put(request, copy));
  }
  return response;
}

async function networkFirstPage(request) {
  try {
    // Ask the server whether the page changed, so a new release shows on the next visit
    // instead of waiting for the browser's own cache to expire.
    const response = await fetch(request.url, { cache: "no-cache", credentials: "same-origin" });
    // Keep the newest index.html so the app shell still opens offline.
    if (response.ok) {
      const copy = response.clone();
      caches.open(CACHE).then((cache) => cache.put(INDEX_URL, copy));
    }
    return response;
  } catch {
    const cached = (await caches.match(request, { ignoreSearch: true })) || (await caches.match(INDEX_URL));
    return cached || Response.error();
  }
}

async function cacheFirst(request) {
  const cached = await caches.match(request);
  if (cached) return cached;
  const response = await fetch(request);
  return store(request, response);
}

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return; // never cache cross-origin

  if (request.mode === "navigate") {
    event.respondWith(networkFirstPage(request));
    return;
  }
  event.respondWith(cacheFirst(request));
});
