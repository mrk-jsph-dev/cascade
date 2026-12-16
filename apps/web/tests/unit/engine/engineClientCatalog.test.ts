import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { CatalogBundle } from '~/engine/generation'
import { PROTOCOL_VERSION, type EngineRequest, type EngineResponse } from '~/engine/protocol'

// A stand-in worker: answers `init` with `ready` and each `catalog` request with whatever the test
// scripted, so the client's request bookkeeping is exercised without WebAssembly.
const bundle = { rules: { validation: [], compatibility: [] } } as unknown as CatalogBundle

class FakeWorker {
  static instances: FakeWorker[] = []
  static catalogReplies: Array<'ok' | 'fail'> = []
  readonly requests: EngineRequest[] = []
  private readonly listeners = new Map<string, Array<(event: unknown) => void>>()

  constructor() {
    FakeWorker.instances.push(this)
  }

  addEventListener(type: string, listener: (event: unknown) => void): void {
    this.listeners.set(type, [...(this.listeners.get(type) ?? []), listener])
  }

  postMessage(request: EngineRequest): void {
    this.requests.push(request)
    queueMicrotask(() => {
      if (request.type === 'init') {
        this.emit({ type: 'ready', protocol: PROTOCOL_VERSION, engineVersion: 'test', initMs: 0 })
      }
      else if (request.type === 'catalog') {
        const reply = FakeWorker.catalogReplies.shift() ?? 'ok'
        this.emit(reply === 'ok'
          ? { type: 'catalog', requestId: request.requestId, catalog: bundle }
          : { type: 'error', requestId: request.requestId, message: 'catalog failed' })
      }
    })
  }

  terminate(): void {}

  private emit(message: EngineResponse): void {
    for (const listener of this.listeners.get('message') ?? []) listener({ data: message })
  }

  get catalogRequests(): number {
    return this.requests.filter(r => r.type === 'catalog').length
  }
}

async function freshClient() {
  vi.resetModules()
  const { useEngineClient } = await import('~/engine/engineClient')
  return useEngineClient()
}

describe('EngineClient.catalog', () => {
  beforeEach(() => {
    FakeWorker.instances = []
    FakeWorker.catalogReplies = []
    vi.stubGlobal('Worker', FakeWorker)
    vi.stubGlobal('location', { origin: 'https://cascade.test' })
  })

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('serves concurrent and later callers from one engine request', async () => {
    const engine = await freshClient()

    const [first, second] = await Promise.all([engine.catalog(), engine.catalog()])
    const third = await engine.catalog()

    expect(first).toBe(bundle)
    expect(second).toBe(first)
    expect(third).toBe(first)
    expect(FakeWorker.instances).toHaveLength(1)
    expect(FakeWorker.instances[0]!.catalogRequests).toBe(1)
  })

  it('forgets a failed request so the next call asks the engine again', async () => {
    FakeWorker.catalogReplies = ['fail', 'ok']
    const engine = await freshClient()

    await expect(engine.catalog()).rejects.toThrow('catalog failed')
    await expect(engine.catalog()).resolves.toBe(bundle)

    expect(FakeWorker.instances[0]!.catalogRequests).toBe(2)
  })

  it('fails every caller waiting on a failed request, then recovers', async () => {
    FakeWorker.catalogReplies = ['fail', 'ok']
    const engine = await freshClient()

    const waiting = [engine.catalog(), engine.catalog()]

    await expect(waiting[0]).rejects.toThrow('catalog failed')
    await expect(waiting[1]).rejects.toThrow('catalog failed')
    await expect(engine.catalog()).resolves.toBe(bundle)
  })
})
