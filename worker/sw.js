// The offline copy. scripts/offline.mjs fills in the build id and the files.
//  - The shell (code, home page, search index) is kept when this worker installs.
//  - Every other page follows in the background, when the app asks for it.
// Favourites and notes are never here: they are in localStorage.
const ID = "__BUILD_ID__";
const SHELL = `ai-vault-shell-${ID}`;
const PAGES = `ai-vault-pages-${ID}`;
const FILES = ["__FILES__"];
const ALL_PAGES = ["__PAGES__"];

self.addEventListener("install", (e) => {
  e.waitUntil((async () => {
    const cache = await caches.open(SHELL);
    await cache.addAll(FILES.map((f) => new Request(f, { cache: "reload" })));
    await self.skipWaiting();
  })());
});

const others = async (prefix, current) => (await caches.keys()).filter((k) => k.startsWith(prefix) && k !== current);

self.addEventListener("activate", (e) => {
  e.waitUntil((async () => {
    // The shell before this one stays, for tabs and kept pages that still use it
    await Promise.all((await others("ai-vault-shell-", SHELL)).slice(0, -1).map((k) => caches.delete(k)));
    // From before 1.1
    await Promise.all(["ai-vault-pages-v1", "ai-vault-assets-v1"].map((k) => caches.delete(k)));
    await self.clients.claim();
  })());
});

self.addEventListener("message", (e) => {
  if (e.data !== "keep-pages") return;
  e.waitUntil((async () => {
    const cache = await caches.open(PAGES);
    const have = new Set((await cache.keys()).map((r) => new URL(r.url).pathname));
    const queue = ALL_PAGES.filter((p) => !have.has(p));
    try {
      await Promise.all(Array.from({ length: 4 }, async () => { for (let p = queue.shift(); p; p = queue.shift()) await cache.add(p); }));
      // Only now can the older copy go
      await Promise.all((await others("ai-vault-pages-", PAGES)).map((k) => caches.delete(k)));
    } catch { /* offline or out of space: the rest next time */ }
  })());
});

async function keptPage(url) {
  const path = url.pathname.endsWith("/") ? url.pathname : `${url.pathname}/`;
  return (await caches.match(path, { cacheName: PAGES })) ?? (await caches.match(path)) ?? (await caches.match("/", { cacheName: SHELL })) ?? Response.error();
}

self.addEventListener("fetch", (e) => {
  const { request } = e;
  const url = new URL(request.url);
  if (request.method !== "GET" || url.origin !== self.location.origin || url.pathname === "/sw.js") return;
  if (request.mode === "navigate") {
    // The newest page when there is a network that answers, the kept one otherwise
    e.respondWith(fetch(request, { signal: AbortSignal.timeout(4000) }).catch(() => keptPage(url)));
    return;
  }
  // Page data for moving inside the app. Without a network Next.js opens the page itself instead.
  if (url.searchParams.has("_rsc") || url.pathname.endsWith(".txt")) return;
  e.respondWith((async () => (await caches.match(request, { cacheName: SHELL, ignoreVary: true })) ?? (await caches.match(request, { ignoreVary: true })) ?? fetch(request))());
});
