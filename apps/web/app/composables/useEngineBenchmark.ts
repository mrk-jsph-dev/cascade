import { decodeEventBatch } from '~/engine/decodeEventBatch'
import type { BatchFormat, EngineRequest, EngineResponse, PipelineBenchmarkScenario } from '~/engine/protocol'
import type { EngineBenchmarkResults, RunMeasurement } from '~/types/benchmarks'

type ResponseOf<T extends EngineResponse['type']> = Extract<EngineResponse, { type: T }>

const DEFAULT_SCENARIO: PipelineBenchmarkScenario = {
  seed: 42,
  durationMicros: 300_000_000,
  arrivalsPerSecond: 500,
  replicas: 2,
  workersPerReplica: 10,
  queueCapacity: 200,
  serviceMeanMicros: 15_000,
  serviceFailureProbability: 0.02,
  consumerWorkers: 8,
  consumerMeanMicros: 12_000,
  consumerFailureProbability: 0.05,
  maxDeliveries: 3,
  maxEvents: 500_000,
  maxPendingEvents: 1_000_000,
}

const SLICE_BUDGET_MS = 30

/**
 * Drives the engine worker through a fixed measurement sequence: runtime start-up, a binary-batch
 * run, a JSON-batch run of the same scenario, cancellation latency, and sample generation. Every
 * figure is measured on the real worker and engine; nothing is simulated or estimated here.
 */
export function useEngineBenchmark() {
  const results = reactive<EngineBenchmarkResults>({ complete: false, userAgent: navigator.userAgent })
  const log = ref<string[]>([])
  let worker: Worker | undefined
  let nextRunId = 1

  function send(request: EngineRequest): void {
    worker!.postMessage(request)
  }

  /** Resolves with the first response matching `predicate`; forwards others to `onOther`. */
  function waitFor<T extends EngineResponse['type']>(
    predicate: (message: EngineResponse) => message is ResponseOf<T>,
    onOther?: (message: EngineResponse) => void,
  ): Promise<ResponseOf<T>> {
    return new Promise((resolve, reject) => {
      const handler = (event: MessageEvent<EngineResponse>) => {
        const message = event.data
        if (message.type === 'error') {
          worker!.removeEventListener('message', handler)
          reject(new Error(message.message))
        }
        else if (predicate(message)) {
          worker!.removeEventListener('message', handler)
          resolve(message)
        }
        else {
          onOther?.(message)
        }
      }
      worker!.addEventListener('message', handler)
    })
  }

  async function measureRun(format: BatchFormat): Promise<RunMeasurement> {
    const runId = nextRunId++
    let decodeMs = 0
    let maxBatchBytes = 0
    const done = waitFor<'done'>(
      (m): m is ResponseOf<'done'> => m.type === 'done' && m.runId === runId,
      (m) => {
        if (m.type !== 'batch' || m.runId !== runId) return
        const t0 = performance.now()
        if (m.binary) {
          maxBatchBytes = Math.max(maxBatchBytes, m.binary.byteLength)
          decodeEventBatch(m.binary)
        }
        else if (m.json) {
          maxBatchBytes = Math.max(maxBatchBytes, m.json.length * 2) // UTF-16 in memory
          JSON.parse(m.json)
        }
        decodeMs += performance.now() - t0
      },
    )
    send({ type: 'bench.simulate', runId, scenario: DEFAULT_SCENARIO, sliceBudgetMs: SLICE_BUDGET_MS, format })
    const message = await done
    return {
      status: message.slice.status,
      fingerprint: message.fingerprint,
      processedEvents: message.slice.processedEvents,
      loggedEvents: message.slice.loggedEvents,
      computeMs: Math.round(message.computeMs),
      wallMs: Math.round(message.wallMs),
      eventsPerSecond: Math.round(message.slice.processedEvents / (message.computeMs / 1000)),
      slices: message.slices,
      mainThreadDecodeMs: Math.round(decodeMs),
      maxBatchBytes,
    }
  }

  /** Starts an effectively unbounded run, cancels it after 400 ms, and times the acknowledgement. */
  async function measureCancelLatency(): Promise<number> {
    const runId = nextRunId++
    const cancelled = waitFor<'cancelled'>((m): m is ResponseOf<'cancelled'> => m.type === 'cancelled' && m.runId === runId)
    const unbounded = { ...DEFAULT_SCENARIO, durationMicros: 1e13, maxEvents: 50_000_000 }
    send({ type: 'bench.simulate', runId, scenario: unbounded, sliceBudgetMs: SLICE_BUDGET_MS, format: 'binary' })
    await new Promise(resolve => setTimeout(resolve, 400))
    const sentAt = performance.now()
    send({ type: 'cancel', runId })
    await cancelled
    return Math.round(performance.now() - sentAt)
  }

  async function run(): Promise<void> {
    try {
      worker = new Worker(new URL('../engine/engine.worker.ts', import.meta.url), { type: 'module' })
      const loadFailed = new Promise<never>((_, reject) => {
        worker!.addEventListener('error', e => reject(new Error(`Worker failed to load: ${e.message || 'unknown error'}`)))
      })
      const ready = waitFor<'ready'>((m): m is ResponseOf<'ready'> => m.type === 'ready')
      send({ type: 'init', frameworkUrl: `${location.origin}/_framework` })
      const readyMessage = await Promise.race([ready, loadFailed])
      results.engineVersion = readyMessage.engineVersion
      results.initMs = Math.round(readyMessage.initMs)
      log.value.push(`engine ready in ${results.initMs} ms`)

      results.binary = await measureRun('binary')
      log.value.push(`binary: ${results.binary.eventsPerSecond} events/s, fingerprint ${results.binary.fingerprint}`)
      results.json = await measureRun('json')
      log.value.push(`json: ${results.json.eventsPerSecond} events/s`)
      results.cancelLatencyMs = await measureCancelLatency()
      log.value.push(`cancel latency ${results.cancelLatencyMs} ms`)

      const generated = waitFor<'generated'>((m): m is ResponseOf<'generated'> => m.type === 'generated')
      send({ type: 'bench.generate', endpoints: 3 })
      const archive = await generated
      results.generation = { sha256: archive.sha256, bytes: archive.archive.byteLength, ms: Math.round(archive.ms) }
      log.value.push(`sample archive sha256 ${archive.sha256}`)
    }
    catch (error) {
      results.error = error instanceof Error ? error.message : JSON.stringify(error)
      log.value.push(`error: ${results.error}`)
    }
    finally {
      results.complete = true
      window.__engineBench = toRaw(results)
      worker?.terminate()
    }
  }

  return { results: readonly(results), log: readonly(log), run }
}
