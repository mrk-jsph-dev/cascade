import { createBlankDocument, createPage, serializeDocument, type CascadeDocument, type Edge, type Node } from '@cascade/model'
import { decodeEventBatch } from '~/engine/decodeEventBatch'
import { NO_REFERENCES } from '~/engine/plan'
import type { BatchFormat, EngineRequest, EngineResponse, PipelineBenchmarkScenario } from '~/engine/protocol'
import { createEdge, createNode } from '~/studio/nodeDefaults'
import type { DocumentMeasurement, EngineBenchmarkResults, RunMeasurement } from '~/types/benchmarks'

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
 * A synthetic document at `scale` times the 100-component / 300-connection limits, spread over
 * 20 pages: the overview shows every component and each other page a twentieth of them. Edges are
 * HTTP calls between services, chosen by a seeded generator without duplicates, so every browser
 * measures the same document.
 */
function syntheticDocument(scale: number): CascadeDocument {
  const nodeCount = 100 * scale
  const edgeCount = 300 * scale
  let state = 12345
  const next = (bound: number) => (state = (state * 1103515245 + 12345) % 2147483648) % bound
  const nodes: Node[] = Array.from({ length: nodeCount }, (_, i) => createNode('service', { id: `n${i}`, name: `Service ${i}`, slug: `service-${i}`, channelId: '' }))
  const pairs = new Set<string>()
  const edges: Edge[] = []
  while (edges.length < edgeCount) {
    const source = next(nodeCount)
    const target = (source + 1 + next(nodeCount - 1)) % nodeCount
    if (pairs.has(`${source}>${target}`)) continue
    pairs.add(`${source}>${target}`)
    edges.push(createEdge('http', { id: `e${edges.length}`, source: nodes[source]!, target: nodes[target]! }))
  }
  const doc = createBlankDocument({ name: `Benchmark ${scale}x`, style: 'microservices', provenance: { app: 'bench', engine: 'bench' }, id: `bench-${scale}`, now: new Date('2026-12-21T00:00:00Z') })
  const position = (i: number) => ({ nodeId: `n${i}`, x: (i % 10) * 260, y: Math.floor(i / 10) * 140 })
  const overview = { ...doc.pages[0]!, layout: { ...doc.pages[0]!.layout, nodes: nodes.map((_, i) => position(i)) } }
  const pages = Array.from({ length: 19 }, (_, p) => {
    const page = createPage(`p${p + 1}`, `Page ${p + 1}`, 'architecture')
    return { ...page, layout: { ...page.layout, nodes: nodes.flatMap((_, i) => (i % 19 === p ? [position(i)] : [])) } }
  })
  return { ...doc, nodes, edges, pages: [overview, ...pages] }
}

/**
 * Drives the engine worker through a fixed measurement sequence: runtime start-up, a binary-batch
 * run, a JSON-batch run of the same scenario, and cancellation latency. Every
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

  /** Times validation and the plan preview of the synthetic document at each scale, in the worker. */
  async function measureDocuments(): Promise<DocumentMeasurement[]> {
    const measurements: DocumentMeasurement[] = []
    let requestId = 1
    for (const scale of [1, 2, 3]) {
      const doc = syntheticDocument(scale)
      const document = serializeDocument(doc)
      const validateId = requestId++
      const validated = waitFor<'validated'>((m): m is ResponseOf<'validated'> => m.type === 'validated' && m.requestId === validateId)
      send({ type: 'validate', requestId: validateId, document })
      const validation = await validated
      const previewId = requestId++
      const previewed = waitFor<'plan.preview'>((m): m is ResponseOf<'plan.preview'> => m.type === 'plan.preview' && m.requestId === previewId)
      send({ type: 'plan.preview', requestId: previewId, document, options: { references: { ...NO_REFERENCES } } })
      const preview = await previewed
      measurements.push({ scale, nodes: doc.nodes.length, edges: doc.edges.length, pages: doc.pages.length, validateMs: Math.round(validation.ms), planPreviewMs: Math.round(preview.ms) })
    }
    return measurements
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
      results.documents = await measureDocuments()
      for (const m of results.documents) log.value.push(`${m.scale}x document (${m.nodes} nodes, ${m.edges} edges, ${m.pages} pages): validate ${m.validateMs} ms, plan preview ${m.planPreviewMs} ms`)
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
