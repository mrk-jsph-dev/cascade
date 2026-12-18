import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createBlankDocument } from '@cascade/model'
import { PROTOCOL_VERSION, type EngineRequest, type EngineResponse, type ValidationReport } from '~/engine/protocol'

// A stand-in worker whose replies to `validate` are scripted per test, so the client's recovery
// from engine crashes is exercised without WebAssembly.
type Reply = 'ok' | 'error' | 'fatal' | 'crash' | 'messageerror' | 'silent'

const report = { issues: [] } as unknown as ValidationReport
const doc = createBlankDocument({ name: 'Shop', style: 'microservices', provenance: { app: '0', engine: '0' } })

class FakeWorker {
  static instances: FakeWorker[] = []
  static replies: Reply[] = []
  readonly requests: EngineRequest[] = []
  terminated = false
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
        this.emit('message', { data: { type: 'ready', protocol: PROTOCOL_VERSION, engineVersion: 'test', initMs: 0 } })
      }
      else if (request.type === 'validate') {
        const reply = FakeWorker.replies.shift() ?? 'ok'
        const { requestId } = request
        if (reply === 'ok') this.message({ type: 'validated', requestId, report, ms: 0 })
        else if (reply === 'error') this.message({ type: 'error', requestId, message: 'bad document' })
        else if (reply === 'fatal') this.message({ type: 'error', requestId, message: 'memory access out of bounds', fatal: true })
        else if (reply === 'crash') this.emit('error', { message: 'Uncaught RangeError' })
        else if (reply === 'messageerror') this.emit('messageerror', {})
      }
    })
  }

  terminate(): void {
    this.terminated = true
  }

  private message(message: EngineResponse): void {
    this.emit('message', { data: message })
  }

  private emit(type: string, event: unknown): void {
    for (const listener of this.listeners.get(type) ?? []) listener(event)
  }
}

async function freshClient() {
  vi.resetModules()
  const { useEngineClient, EngineUnavailableError } = await import('~/engine/engineClient')
  return { client: useEngineClient(), EngineUnavailableError }
}

describe('EngineClient crash recovery', () => {
  beforeEach(() => {
    FakeWorker.instances = []
    FakeWorker.replies = []
    vi.stubGlobal('Worker', FakeWorker)
    vi.stubGlobal('location', { origin: 'https://cascade.test' })
  })

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('keeps the worker after an ordinary engine error', async () => {
    const { client } = await freshClient()
    FakeWorker.replies = ['error', 'ok']
    await expect(client.validate(doc)).rejects.toThrow('bad document')
    await expect(client.validate(doc)).resolves.toBe(report)
    expect(FakeWorker.instances).toHaveLength(1)
    expect(FakeWorker.instances[0]!.terminated).toBe(false)
  })

  it.each(['fatal', 'crash', 'messageerror'] as const)('replaces the worker after a %s and the next request succeeds', async (failure) => {
    const { client, EngineUnavailableError } = await freshClient()
    FakeWorker.replies = [failure, 'ok']
    const failed = client.validate(doc)
    await expect(failed).rejects.toBeInstanceOf(EngineUnavailableError)
    expect(FakeWorker.instances[0]!.terminated).toBe(true)

    await expect(client.validate(doc)).resolves.toBe(report)
    expect(FakeWorker.instances).toHaveLength(2)
  })

  it('fails every waiting request when the engine stops, not only the one that crashed it', async () => {
    const { client } = await freshClient()
    FakeWorker.replies = ['silent', 'fatal']
    const waiting = client.validate(doc)
    const crashing = client.validate(doc)
    await expect(crashing).rejects.toThrow(/stopped unexpectedly \(memory access out of bounds\)/)
    await expect(waiting).rejects.toThrow(/restarts with the next request/)
  })
})

describe('EngineClient start while offline', () => {
  /** A worker whose runtime fails to load, as when its files are neither cached nor reachable. */
  class FailingWorker {
    static message = 'Failed to fetch dynamically imported module: /_framework/dotnet.js'
    static load = true
    private readonly listeners = new Map<string, Array<(event: unknown) => void>>()
    addEventListener(type: string, listener: (event: unknown) => void): void {
      this.listeners.set(type, [...(this.listeners.get(type) ?? []), listener])
    }

    postMessage(request: EngineRequest): void {
      if (request.type !== 'init') return
      queueMicrotask(() => {
        for (const listener of this.listeners.get('message') ?? []) {
          listener({ data: { type: 'error', message: FailingWorker.message, load: FailingWorker.load } })
        }
      })
    }

    terminate(): void {}
  }

  beforeEach(() => {
    vi.stubGlobal('Worker', FailingWorker)
    vi.stubGlobal('location', { origin: 'https://cascade.test' })
  })

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('explains that the engine is not stored for offline use yet', async () => {
    vi.stubGlobal('navigator', { onLine: false })
    const { client } = await freshClient()
    await expect(client.validate(doc)).rejects.toThrow(/not stored for offline use yet\. Connect to the internet and open a project once/)
  })

  it('keeps the message of a start failure that is not a load failure, even offline', async () => {
    vi.stubGlobal('navigator', { onLine: false })
    FailingWorker.message = 'Cascade.Wasm.dll has no export EngineExports'
    FailingWorker.load = false
    const { client } = await freshClient()
    await expect(client.validate(doc)).rejects.toThrow('Cascade.Wasm.dll has no export EngineExports')
    FailingWorker.message = 'Failed to fetch dynamically imported module: /_framework/dotnet.js'
    FailingWorker.load = true
  })

  it('keeps the loader error when the browser is online', async () => {
    vi.stubGlobal('navigator', { onLine: true })
    const { client } = await freshClient()
    await expect(client.validate(doc)).rejects.toThrow(/Failed to fetch dynamically imported module/)
  })
})
