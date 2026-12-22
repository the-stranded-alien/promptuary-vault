// Promptuary AI Vault's offline cache. Same-origin GET requests only; nothing leaves the browser.
//  - Pages and page data: network first, falling back to the cached copy (or the home page) offline.
//  - Hashed build files (/_next/static): cache first; they never change.
//  - Other assets (search index, icons, fonts): served from cache, refreshed in the background.
// Bump VERSION to drop every old cache on the next visit.

const VERSION = "v1";
const PAGES = `ai-vault-pages-${VERSION}`;
const ASSETS = `ai-vault-assets-${VERSION}`;
const MAX_PAGES = 200;
const MAX_ASSETS = 400;

self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(PAGES).then((cache) => cache.add("/")).then(() => self.skipWaiting()));
});

self.addEventListener("activate", (event) => {
  event.waitUntil((async () => {
    const keep = new Set([PAGES, ASSETS]);
    for (const key of await caches.keys()) if (key.startsWith("ai-vault-") && !keep.has(key)) await caches.delete(key);
    await self.clients.claim();
  })());
});

async function trim(cache, max) {
  const keys = await cache.keys();
  for (const request of keys.slice(0, Math.max(0, keys.length - max))) await cache.delete(request);
}

async function networkFirst(request, fallbackToHome) {
  const cache = await caches.open(PAGES);
  try {
    const response = await fetch(request);
    if (response.ok) { await cache.put(request, response.clone()); await trim(cache, MAX_PAGES); }
    return response;
  } catch {
    return (await cache.match(request)) ?? (fallbackToHome ? await cache.match("/") : undefined) ?? Response.error();
  }
}

self.addEventListener("fetch", (event) => {
  const { request } = event;
  const url = new URL(request.url);
  if (request.method !== "GET" || url.origin !== self.location.origin) return;

  if (request.mode === "navigate") { event.respondWith(networkFirst(request, true)); return; }
  if (url.searchParams.has("_rsc") || request.headers.get("RSC")) { event.respondWith(networkFirst(request, false)); return; }

  if (url.pathname.startsWith("/_next/static/")) {
    event.respondWith((async () => {
      const cached = await caches.match(request);
      if (cached) return cached;
      const response = await fetch(request);
      if (response.ok) (await caches.open(ASSETS)).put(request, response.clone());
      return response;
    })());
    return;
  }

  event.respondWith((async () => {
    const cache = await caches.open(ASSETS);
    const cached = await cache.match(request);
    const refresh = fetch(request).then(async (response) => {
      if (response.ok) { await cache.put(request, response.clone()); await trim(cache, MAX_ASSETS); }
      return response;
    });
    if (cached) { event.waitUntil(refresh.catch(() => undefined)); return cached; }
    return refresh;
  })());
});
