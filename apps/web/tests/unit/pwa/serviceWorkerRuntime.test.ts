import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import vm from 'node:vm'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'

// The generated service worker, evaluated against in-memory stand-ins for CacheStorage, fetch and
// the worker's event interface, so its routing and cache lifecycle are checked without a browser.
interface Generator {
  writeServiceWorker: (outDir: string) => unknown
}

const generator = await import(/* @vite-ignore */ new URL('../../../scripts/service-worker.mjs', import.meta.url).href) as Generator

const ORIGIN = 'https://cascade.test'

/** Pages and assets of a tiny build; the content of each response is its own path. */
const SITE = [
  '/index.html', '/200.html', '/404.html', '/docs/index.html', '/docs/glossary/index.html',
  '/_nuxt/entry.abc.js', '/docs/glossary/_payload.json', '/manifest.webmanifest',
]
const ENGINE = ['/_framework/dotnet.js', '/_framework/dotnet.native.abc.wasm']

interface FakeResponse { ok: boolean, status: number, body: string, clone: () => FakeResponse }

function response(body: string, ok = true, status = ok ? 200 : 500): FakeResponse {
  const value: FakeResponse = { ok, status, body, clone: () => value }
  return value
}

class FakeRequest {
  readonly url: string
  constructor(input: string, readonly init?: { cache?: string }) {
    this.url = new URL(input, ORIGIN).href
  }
}

const pathOf = (key: string | { url: string }) => new URL(typeof key === 'string' ? key : key.url, ORIGIN).pathname

class FakeCache {
  readonly entries = new Map<string, { request: FakeRequest, response: FakeResponse }>()

  constructor(private readonly network: Network) {}

  async addAll(requests: FakeRequest[]): Promise<void> {
    const fetched = await Promise.all(requests.map(async request => [request, await this.network.fetch(request)] as const))
    if (fetched.some(([, result]) => !result.ok)) throw new TypeError('addAll: a request failed')
    for (const [request, result] of fetched) this.entries.set(request.url, { request, response: result })
  }

  async put(key: string | FakeRequest, value: FakeResponse): Promise<void> {
    await this.network.putGate
    if (this.network.putFails) throw new DOMException('The quota has been exceeded.', 'QuotaExceededError')
    const request = typeof key === 'string' ? new FakeRequest(key) : key
    this.entries.set(request.url, { request, response: value })
  }

  async match(key: string | FakeRequest): Promise<FakeResponse | undefined> {
    return this.entries.get(new FakeRequest(typeof key === 'string' ? key : key.url).url)?.response
  }

  async keys(): Promise<FakeRequest[]> {
    return [...this.entries.values()].map(entry => entry.request)
  }

  async delete(key: FakeRequest): Promise<boolean> {
    return this.entries.delete(key.url)
  }
}

class FakeCacheStorage {
  readonly caches = new Map<string, FakeCache>()
  constructor(private readonly network: Network) {}

  async open(name: string): Promise<FakeCache> {
    if (!this.caches.has(name)) this.caches.set(name, new FakeCache(this.network))
    return this.caches.get(name)!
  }

  async keys(): Promise<string[]> {
    return [...this.caches.keys()]
  }

  async delete(name: string): Promise<boolean> {
    return this.caches.delete(name)
  }

  /** CacheStorage.match restricted to one named cache; `ignoreSearch` matches on the path alone. */
  async match(key: string, options: { cacheName: string, ignoreSearch?: boolean }): Promise<FakeResponse | undefined> {
    const cache = this.caches.get(options.cacheName)
    if (!cache) return undefined
    for (const { request, response: value } of cache.entries.values()) {
      if (options.ignoreSearch ? pathOf(request) === pathOf(key) : request.url === new FakeRequest(key).url) return value
    }
    return undefined
  }
}

class Network {
  online = true
  readonly log: string[] = []
  /** Paths the server answers with a failure status. */
  readonly failing = new Set<string>()
  /** Appended to every body, to tell a fresh download from an older copy. */
  release = ''
  /** Paths the server answers with a partial (206) response. */
  readonly partial = new Set<string>()
  /** Makes every Cache.put reject, as when storage is full. */
  putFails = false
  /** When set, Cache.put does not finish until it resolves, as a slow disk write would. */
  putGate: Promise<void> | null = null

  async fetch(request: string | { url: string }): Promise<FakeResponse> {
    const url = new URL(typeof request === 'string' ? request : request.url, ORIGIN)
    this.log.push(url.pathname + url.search)
    if (!this.online) throw new TypeError('Failed to fetch')
    if (this.partial.has(url.pathname)) return response(`part of ${url.pathname}`, true, 206)
    return response(`content of ${url.pathname}${this.release}`, !this.failing.has(url.pathname))
  }
}

interface FetchResult { handled: boolean, response?: FakeResponse, error?: unknown, pendingWork?: Array<Promise<unknown>> }

function load(outDir: string, network: Network, storage: FakeCacheStorage) {
  const listeners = new Map<string, Array<(event: unknown) => unknown>>()
  const state = { skipWaiting: 0, claimed: 0 }
  const scope = {
    location: { origin: ORIGIN },
    addEventListener: (type: string, listener: (event: unknown) => unknown) => listeners.set(type, [...(listeners.get(type) ?? []), listener]),
    skipWaiting: async () => {
      state.skipWaiting++
    },
    clients: {
      claim: async () => {
        state.claimed++
      },
    },
  }
  vm.runInNewContext(readFileSync(join(outDir, 'sw.js'), 'utf8'), {
    self: scope, caches: storage, fetch: (request: FakeRequest) => network.fetch(request), Request: FakeRequest, URL, Set, Promise, JSON,
  })

  async function lifecycle(type: 'install' | 'activate'): Promise<void> {
    const waits: Array<Promise<unknown>> = []
    for (const listener of listeners.get(type) ?? []) listener({ waitUntil: (promise: Promise<unknown>) => waits.push(promise) })
    await Promise.all(waits)
  }

  async function fetchEvent(path: string, init: { method?: string, mode?: string, origin?: string, awaitWork?: boolean } = {}): Promise<FetchResult> {
    const request = { method: init.method ?? 'GET', mode: init.mode ?? 'no-cors', url: new URL(path, init.origin ?? ORIGIN).href }
    let responded: Promise<FakeResponse> | undefined
    const waits: Array<Promise<unknown>> = []
    for (const listener of listeners.get('fetch') ?? []) {
      listener({ request, respondWith: (promise: Promise<FakeResponse>) => (responded = promise), waitUntil: (promise: Promise<unknown>) => waits.push(promise) })
    }
    if (!responded) return { handled: false }
    try {
      const result = await responded
      // Work the worker continues after responding (cache writes) completes before the next step.
      if (init.awaitWork === false) return { handled: true, response: result, pendingWork: waits }
      await Promise.all(waits)
      return { handled: true, response: result }
    }
    catch (error) {
      return { handled: true, error }
    }
  }

  const navigate = (path: string) => fetchEvent(path, { mode: 'navigate' })
  const message = (data: unknown, origin = ORIGIN) => listeners.get('message')!.forEach(listener => listener({ data, origin }))
  return { lifecycle, fetchEvent, navigate, message, state }
}

let outDir: string
let network: Network
let storage: FakeCacheStorage

function writeBuild(files: string[]): void {
  for (const path of files) {
    mkdirSync(dirname(join(outDir, path)), { recursive: true })
    writeFileSync(join(outDir, path), `content of ${path}`)
  }
  generator.writeServiceWorker(outDir)
}

const versionedCaches = () => [...storage.caches.keys()].filter(name => name.startsWith('cascade-precache-'))

beforeEach(() => {
  outDir = mkdtempSync(join(tmpdir(), 'cascade-sw-runtime-'))
  network = new Network()
  storage = new FakeCacheStorage(network)
  writeBuild([...SITE, ...ENGINE])
})

afterEach(() => {
  rmSync(outDir, { recursive: true, force: true })
})

describe('service worker install and activate', () => {
  it('precaches every page and app asset and the engine loader on install, bypassing the HTTP cache, and not the rest of the engine', async () => {
    const worker = load(outDir, network, storage)
    await worker.lifecycle('install')
    const [name] = versionedCaches()
    const cached = [...storage.caches.get(name!)!.entries.values()]
    expect(cached.map(entry => pathOf(entry.request)).sort()).toEqual([...SITE, '/_framework/dotnet.js'].sort())
    expect(cached.every(entry => entry.request.init?.cache === 'reload')).toBe(true)
    expect(storage.caches.has('cascade-framework')).toBe(false)
  })

  it('fails the install when a precached file cannot be fetched, so a partial cache is never activated', async () => {
    network.failing.add('/_nuxt/entry.abc.js')
    const worker = load(outDir, network, storage)
    await expect(worker.lifecycle('install')).rejects.toThrow()
  })

  it('on activate removes precaches of other versions and engine files the build no longer lists, and claims clients', async () => {
    const old = await storage.open('cascade-precache-oldversion')
    await old.put('/index.html', response('old'))
    const unrelated = await storage.open('somebody-else')
    await unrelated.put('/x', response('x'))
    const runtime = await storage.open('cascade-framework')
    await runtime.put('/_framework/dotnet.native.abc.wasm', response('current'))
    await runtime.put('/_framework/dotnet.native.OLD.wasm', response('stale'))

    const worker = load(outDir, network, storage)
    await worker.lifecycle('install')
    await worker.lifecycle('activate')

    expect(versionedCaches()).toHaveLength(1)
    expect(versionedCaches()).not.toContain('cascade-precache-oldversion')
    expect(storage.caches.has('somebody-else')).toBe(true)
    expect([...runtime.entries.keys()].map(pathOf)).toEqual(['/_framework/dotnet.native.abc.wasm'])
    expect(worker.state.claimed).toBe(1)
  })

  it('waits for the page before replacing the running version: only the skip-waiting message activates it', async () => {
    const worker = load(outDir, network, storage)
    await worker.lifecycle('install')
    expect(worker.state.skipWaiting).toBe(0)
    worker.message({ type: 'something-else' })
    worker.message(undefined)
    expect(worker.state.skipWaiting).toBe(0)
    worker.message({ type: 'skip-waiting' })
    expect(worker.state.skipWaiting).toBe(1)
  })

  it('ignores a skip-waiting message from another origin', async () => {
    const worker = load(outDir, network, storage)
    await worker.lifecycle('install')
    worker.message({ type: 'skip-waiting' }, 'https://example.org')
    worker.message({ type: 'skip-waiting' }, '')
    expect(worker.state.skipWaiting).toBe(0)
  })
})

describe('service worker navigation', () => {
  async function installed() {
    const worker = load(outDir, network, storage)
    await worker.lifecycle('install')
    await worker.lifecycle('activate')
    return worker
  }

  it('goes to the network first, so an online visit always gets the latest page', async () => {
    const worker = await installed()
    const result = await worker.navigate('/docs/glossary')
    expect(result.response?.body).toBe('content of /docs/glossary')
  })

  it.each([
    ['/', '/index.html'],
    ['/docs', '/docs/index.html'],
    ['/docs/', '/docs/index.html'],
    ['/docs/glossary', '/docs/glossary/index.html'],
    ['/docs/glossary/?utm=x', '/docs/glossary/index.html'],
    ['/app', '/200.html'],
    ['/app/', '/200.html'],
    ['/app/settings', '/200.html'],
    ['/app/p/9f2c/design', '/200.html'],
    ['/no-such-page', '/404.html'],
    ['/docs/no-such-page', '/404.html'],
    ['/application', '/404.html'],
    ['/appendix/app', '/404.html'],
  ])('offline, a navigation to %s shows the cached %s', async (path, page) => {
    const worker = await installed()
    network.online = false
    const result = await worker.navigate(path)
    expect(result.error).toBeUndefined()
    expect(result.response?.body).toBe(`content of ${page}`)
  })

  it('offline before anything is cached, the navigation fails as the browser would', async () => {
    const worker = load(outDir, network, storage)
    network.online = false
    const result = await worker.navigate('/')
    expect(result.handled).toBe(true)
    expect(result.error).toBeInstanceOf(TypeError)
  })
})

describe('service worker asset requests', () => {
  async function installed() {
    const worker = load(outDir, network, storage)
    await worker.lifecycle('install')
    await worker.lifecycle('activate')
    network.log.length = 0
    return worker
  }

  it('serves precached assets from the cache without touching the network', async () => {
    const worker = await installed()
    const result = await worker.fetchEvent('/_nuxt/entry.abc.js')
    expect(result.response?.body).toBe('content of /_nuxt/entry.abc.js')
    expect(network.log).toEqual([])
  })

  it('matches a payload request that carries a build-id query string to the copy cached without one', async () => {
    const worker = await installed()
    network.online = false
    const result = await worker.fetchEvent('/docs/glossary/_payload.json?9f2c1d')
    expect(result.response?.body).toBe('content of /docs/glossary/_payload.json')
  })

  it('lets requests for files it does not know go to the network untouched', async () => {
    const worker = await installed()
    expect((await worker.fetchEvent('/_nuxt/unknown.js')).handled).toBe(false)
    expect((await worker.fetchEvent('/api/anything')).handled).toBe(false)
    expect((await worker.fetchEvent('/_framework/not-in-this-build.wasm')).handled).toBe(false)
  })

  it('does not handle other origins or non-GET requests, which keeps third-party requests out of the cache', async () => {
    const worker = await installed()
    expect((await worker.fetchEvent('/_nuxt/entry.abc.js', { origin: 'https://example.org' })).handled).toBe(false)
    expect((await worker.fetchEvent('/_framework/dotnet.js', { origin: 'https://example.org' })).handled).toBe(false)
    expect((await worker.fetchEvent('/_nuxt/entry.abc.js', { method: 'POST' })).handled).toBe(false)
    expect((await worker.fetchEvent('/index.html', { method: 'POST', mode: 'navigate' })).handled).toBe(false)
  })

  it('caches a hashed engine file on first use and serves it from the cache afterwards, also offline', async () => {
    const worker = await installed()
    const first = await worker.fetchEvent('/_framework/dotnet.native.abc.wasm')
    expect(first.response?.body).toBe('content of /_framework/dotnet.native.abc.wasm')
    network.log.length = 0
    network.online = false
    const second = await worker.fetchEvent('/_framework/dotnet.native.abc.wasm')
    expect(second.response?.body).toBe('content of /_framework/dotnet.native.abc.wasm')
    expect(network.log).toEqual([])
  })

  it('does not cache a failed engine download', async () => {
    const worker = await installed()
    network.failing.add('/_framework/dotnet.native.abc.wasm')
    await worker.fetchEvent('/_framework/dotnet.native.abc.wasm')
    network.failing.clear()
    network.log.length = 0
    const retry = await worker.fetchEvent('/_framework/dotnet.native.abc.wasm')
    expect(retry.response?.ok).toBe(true)
    expect(network.log).toEqual(['/_framework/dotnet.native.abc.wasm'])
  })

  it('still returns an engine file when storing it fails (storage full), and fetches it again next time', async () => {
    const worker = await installed()
    network.putFails = true
    network.log.length = 0
    const first = await worker.fetchEvent('/_framework/dotnet.native.abc.wasm')
    expect(first.response?.body).toBe('content of /_framework/dotnet.native.abc.wasm')
    network.putFails = false
    await worker.fetchEvent('/_framework/dotnet.native.abc.wasm')
    expect(network.log).toEqual(['/_framework/dotnet.native.abc.wasm', '/_framework/dotnet.native.abc.wasm'])
  })

  it('hands the engine file back before it is stored, and keeps the worker alive until the write finishes', async () => {
    const worker = await installed()
    let finish!: () => void
    network.putGate = new Promise<void>((resolve) => {
      finish = resolve
    })
    const result = await worker.fetchEvent('/_framework/dotnet.native.abc.wasm', { awaitWork: false })
    expect(result.response?.body).toBe('content of /_framework/dotnet.native.abc.wasm')
    expect(result.pendingWork).toHaveLength(1)
    expect(storage.caches.get('cascade-framework')?.entries.size ?? 0).toBe(0)
    finish()
    await Promise.all(result.pendingWork!)
    expect(storage.caches.get('cascade-framework')?.entries.size).toBe(1)
  })

  it('does not extend the worker with a cache write for a response it does not store', async () => {
    const worker = await installed()
    network.failing.add('/_framework/dotnet.native.abc.wasm')
    const result = await worker.fetchEvent('/_framework/dotnet.native.abc.wasm', { awaitWork: false })
    expect(result.response?.ok).toBe(false)
    expect(result.pendingWork).toEqual([])
  })

  it('passes a partial (206) engine response through without storing it', async () => {
    const worker = await installed()
    network.partial.add('/_framework/dotnet.native.abc.wasm')
    const first = await worker.fetchEvent('/_framework/dotnet.native.abc.wasm')
    expect(first.response?.status).toBe(206)
    expect(storage.caches.get('cascade-framework')?.entries.size ?? 0).toBe(0)
  })

  it('serves dotnet.js of its own version from the precache, even after a newer build is deployed', async () => {
    const worker = await installed()
    network.release = ' (new build)'
    network.log.length = 0
    const online = await worker.fetchEvent('/_framework/dotnet.js')
    expect(network.log).toEqual([])
    expect(online.response?.body).toBe('content of /_framework/dotnet.js')

    network.online = false
    const offline = await worker.fetchEvent('/_framework/dotnet.js')
    expect(offline.response?.body).toBe('content of /_framework/dotnet.js')
  })
})
