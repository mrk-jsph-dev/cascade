import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createBlankDocument } from '@cascade/model'
import { PROTOCOL_VERSION, type EngineRequest, type EngineResponse, type ValidationReport } from '~/engine/protocol'

// A run is being cancelled when the engine reports a fatal error instead of confirming the
// cancellation. Replacing the worker must also settle the pending cancellation, so the 2 s
// deadline that guards a worker which never stops cannot later fire and replace the fresh worker.

const report = { issues: [] } as unknown as ValidationReport
const doc = createBlankDocument({ name: 'Shop', style: 'microservices', provenance: { app: '0', engine: '0' } })

class FakeWorker {
  static instances: FakeWorker[] = []
  terminated = false
  private readonly listeners = new Map<string, Array<(event: unknown) => void>>()

  constructor() {
    FakeWorker.instances.push(this)
  }

  addEventListener(type: string, listener: (event: unknown) => void): void {
    this.listeners.set(type, [...(this.listeners.get(type) ?? []), listener])
  }

  postMessage(request: EngineRequest): void {
    queueMicrotask(() => {
      if (this.terminated) return
      if (request.type === 'init') this.emit({ type: 'ready', protocol: PROTOCOL_VERSION, engineVersion: 'test', initMs: 0 })
      else if (request.type === 'validate') this.emit({ type: 'validated', requestId: request.requestId, report, ms: 0 })
      else if (request.type === 'cancel') this.emit({ type: 'error', runId: request.runId, message: 'memory access out of bounds', fatal: true })
      // 'simulate' is deliberately never answered: the run is still going when it is cancelled.
    })
  }

  terminate(): void {
    this.terminated = true
  }

  private emit(message: EngineResponse): void {
    for (const listener of this.listeners.get('message') ?? []) listener({ data: message })
  }
}

describe('EngineClient cancellation that ends in a fatal engine error', () => {
  beforeEach(() => {
    FakeWorker.instances = []
    vi.useFakeTimers()
    vi.stubGlobal('Worker', FakeWorker)
    vi.stubGlobal('location', { origin: 'https://cascade.test' })
  })

  afterEach(() => {
    vi.useRealTimers()
    vi.unstubAllGlobals()
  })

  async function cancelIntoFatalError() {
    vi.resetModules()
    const { useEngineClient, CANCEL_DEADLINE_MS } = await import('~/engine/engineClient')
    const client = useEngineClient()

    const run = client.simulate(doc, { scenarioId: 'baseline', maxEvents: 1000, onBatch: () => {} })
    const failed = run.done.catch((error: unknown) => error)
    await vi.advanceTimersByTimeAsync(0)

    const state = { cancelled: false }
    void run.cancel().then(() => {
      state.cancelled = true
    })
    await vi.advanceTimersByTimeAsync(0)
    expect(await failed).toBeInstanceOf(Error)
    expect(FakeWorker.instances[0]!.terminated).toBe(true)
    return { client, state, deadline: CANCEL_DEADLINE_MS }
  }

  it('settles the cancellation as soon as the worker is replaced, not after the deadline', async () => {
    const { state } = await cancelIntoFatalError()
    expect(state.cancelled).toBe(true)
  })

  it('does not let the cancellation deadline of the failed run replace the next worker', async () => {
    const { client, deadline } = await cancelIntoFatalError()

    const validation = client.validate(doc)
    await vi.advanceTimersByTimeAsync(0)
    await expect(validation).resolves.toBe(report)
    expect(FakeWorker.instances).toHaveLength(2)

    await vi.advanceTimersByTimeAsync(deadline + 100)
    expect(FakeWorker.instances[1]!.terminated, 'the replacement worker is left running').toBe(false)
  })
})
