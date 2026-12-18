// Cascade's service worker: makes the site work offline after the first visit.
//
// scripts/service-worker.mjs copies this file to .output/public/sw.js at build time and replaces
// the three placeholders below with values computed from the build output:
//   VERSION    hash of every precached and engine file, so each build installs a new worker
//   PRECACHE   every page, payload and app asset (_nuxt), plus the engine loader dotnet.js —
//              downloaded when the worker installs
//   FRAMEWORK  the rest of the engine runtime (/_framework) — cached when the engine first loads
//              it, so visitors who never open a project never download the runtime
//
// Strategies:
//   navigations       network first; offline, the cached page for the path (the SPA shell for
//                     /app/*, the 404 page for unknown paths)
//   precached assets  cache first (their names are content-hashed, or they are replaced with the
//                     whole precache when VERSION changes)
//   /_framework/*     cache first; the file names are content-hashed
//
// dotnet.js is the one engine file without a content hash. It names the hashed files of its own
// build, so it is precached with the version it belongs to: a page keeps loading the runtime of its
// own version even after a newer deployment, until it accepts the update.
//
// A new version installs in the background and waits. The page asks the user before activating it
// (message "skip-waiting"), so an open editor is never swapped to new code mid-session. The first
// install claims open pages once it has finished, so an engine started after that point on the same
// visit is cached; one started earlier is cached on a later visit.

const VERSION = '__CASCADE_SW_VERSION__'
const PRECACHE = /* __CASCADE_SW_PRECACHE__ */ []
const FRAMEWORK = /* __CASCADE_SW_FRAMEWORK__ */ []

const PRECACHE_CACHE = `cascade-precache-${VERSION}`
const FRAMEWORK_CACHE = 'cascade-framework'
const FRAMEWORK_PREFIX = '/_framework/'

const precached = new Set(PRECACHE)
const framework = new Set(FRAMEWORK)

self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(PRECACHE_CACHE)
    // cache: 'reload' bypasses the HTTP cache, so a stale copy of a no-cache page is never stored.
    await cache.addAll(PRECACHE.map(path => new Request(path, { cache: 'reload' })))
  })())
})

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    for (const name of await caches.keys()) {
      if (name.startsWith('cascade-precache-') && name !== PRECACHE_CACHE) await caches.delete(name)
    }
    // Engine files of earlier builds are no longer referenced by this build's dotnet.js.
    const runtime = await caches.open(FRAMEWORK_CACHE)
    for (const request of await runtime.keys()) {
      if (!framework.has(new URL(request.url).pathname)) await runtime.delete(request)
    }
    await self.clients.claim()
  })())
})

// Only pages of this site can reach the worker, but the sender is checked anyway: activating a
// waiting version is acted on only when a page of this origin asks for it.
self.addEventListener('message', (event) => {
  if (event.origin !== self.location.origin) return
  if (event.data?.type === 'skip-waiting') void self.skipWaiting()
})

/** The precached page that answers a navigation to `pathname` while offline. */
function offlinePage(pathname) {
  const path = pathname.length > 1 && pathname.endsWith('/') ? pathname.slice(0, -1) : pathname
  if (path === '/') return '/index.html'
  if (path === '/app' || path.startsWith('/app/')) return '/200.html'
  for (const candidate of [`${path}/index.html`, `${path}.html`, path]) {
    if (precached.has(candidate)) return candidate
  }
  return '/404.html'
}

async function navigate(request) {
  try {
    return await fetch(request)
  }
  catch (error) {
    const cached = await caches.match(offlinePage(new URL(request.url).pathname), { cacheName: PRECACHE_CACHE })
    if (cached) return cached
    throw error
  }
}

async function precachedAsset(request, pathname) {
  // Nuxt requests payloads with a build-id query string; the cached copy is stored without one.
  const cached = await caches.match(pathname, { cacheName: PRECACHE_CACHE, ignoreSearch: true })
  return cached ?? fetch(request)
}

async function frameworkFile(event, request, pathname) {
  const cache = await caches.open(FRAMEWORK_CACHE)
  const cached = await cache.match(pathname)
  if (cached) return cached
  const response = await fetch(request)
  // Stored after the response is handed back, so the engine streams its download; a failed write
  // (storage full) only means the file is not available offline yet. Only complete responses are
  // stored: the Cache API rejects partial (206) ones.
  if (response.status === 200) event.waitUntil(cache.put(pathname, response.clone()).catch(() => {}))
  return response
}

self.addEventListener('fetch', (event) => {
  const { request } = event
  if (request.method !== 'GET') return
  const url = new URL(request.url)
  if (url.origin !== self.location.origin) return
  if (request.mode === 'navigate') {
    event.respondWith(navigate(request))
  }
  else if (precached.has(url.pathname)) {
    event.respondWith(precachedAsset(request, url.pathname))
  }
  else if (url.pathname.startsWith(FRAMEWORK_PREFIX) && framework.has(url.pathname)) {
    event.respondWith(frameworkFile(event, request, url.pathname))
  }
})
