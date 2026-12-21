/// <reference lib="webworker" />
// Dedicated module worker that hosts the single-threaded .NET WebAssembly runtime.
//
// A .NET export runs to completion on this thread, so long runs are driven as repeated
// time-boxed RunFor calls. After each call the loop awaits a MessageChannel round trip, which
// lets queued `cancel` and `ack` messages be dispatched before the next slice. (setTimeout(0)
// would also yield, but browsers clamp nested timers to ≥ 4 ms.)
//
// Simulation output is flow-controlled: the page acknowledges each batch once it has stored it,
// and the loop stops producing while more than MAX_UNACKED_BATCHES are unacknowledged, so a page
// that falls behind never accumulates an unbounded backlog of messages.
import type { CatalogBundle, GenerationPreview } from './generation'
import type { PlanPreview } from './plan'
import { isFatalEngineError } from './fatalError'
import { PROTOCOL_VERSION, parseSliceStatus, type EngineRequest, type EngineResponse, type SimulationSummary, type ValidationReport } from './protocol'

declare const self: DedicatedWorkerGlobalScope

interface EngineExports {
  Version(): string
  StartBenchmark(scenarioJson: string): void
  RunFor(budgetMs: number): string
  DrainBinaryBatch(): Uint8Array
  DrainJsonBatch(): string
  Fingerprint(): string
  Cancel(): void
  GenerateSampleArchive(endpoints: number): Uint8Array
  Validate(documentJson: string): string
  StartSimulation(documentJson: string, scenarioId: string, maxEvents: number): void
  DrainNodeMetrics(): Uint8Array
  DrainEdgeMetrics(): Uint8Array
  Summary(): string
  Catalog(): string
  GeneratePreview(documentJson: string): string
  GenerateArchive(documentJson: string): Uint8Array
  PlanPreview(documentJson: string, includeInfrastructure: boolean, includePipeline: boolean): string
  PlanArchive(documentJson: string, includeInfrastructure: boolean, includePipeline: boolean): Uint8Array
}

const MAX_UNACKED_BATCHES = 4

let engine: EngineExports | undefined
let activeRunId: number | undefined
const cancelRequested = new Set<number>()
/** Highest batch sequence number acknowledged per run. */
const acknowledged = new Map<number, number>()
let wakeProducer: (() => void) | undefined

function post(message: EngineResponse, transfer: Transferable[] = []): void {
  self.postMessage(message, transfer)
}

const yieldChannel = new MessageChannel()
const yieldWaiters: Array<() => void> = []
yieldChannel.port1.addEventListener('message', () => yieldWaiters.shift()?.())
yieldChannel.port1.start()

function yieldToEventLoop(): Promise<void> {
  return new Promise((resolve) => {
    yieldWaiters.push(resolve)
    yieldChannel.port2.postMessage(null)
  })
}

/** Copies a marshalled Uint8Array into a standalone ArrayBuffer that can be transferred. */
function toTransferable(bytes: Uint8Array): ArrayBuffer {
  return bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer
}

function requireEngine(): EngineExports {
  if (!engine) throw new Error('Engine is not initialized.')
  return engine
}

/** Raised when the runtime's files cannot be loaded, as opposed to a failure once they are. */
class RuntimeLoadError extends Error {}

async function loadRuntime(frameworkUrl: string) {
  try {
    // The runtime ships as static files outside the Vite module graph, so it is loaded by URL.
    // dotnet.create() downloads the runtime and assemblies that dotnet.js names.
    const { dotnet } = await import(/* @vite-ignore */ `${frameworkUrl}/dotnet.js`)
    return await dotnet.create()
  }
  catch (error) {
    throw new RuntimeLoadError(error instanceof Error ? error.message : String(error))
  }
}

async function init(frameworkUrl: string): Promise<void> {
  const started = performance.now()
  const runtime = await loadRuntime(frameworkUrl)
  const exports = await runtime.getAssemblyExports('Cascade.Wasm.dll')
  engine = exports.Cascade.Wasm.EngineExports as EngineExports
  post({ type: 'ready', protocol: PROTOCOL_VERSION, engineVersion: engine.Version(), initMs: performance.now() - started })
}

async function simulate(request: Extract<EngineRequest, { type: 'bench.simulate' }>): Promise<void> {
  const api = requireEngine()
  activeRunId = request.runId
  const started = performance.now()
  let computeMs = 0
  let slices = 0
  api.StartBenchmark(JSON.stringify(request.scenario))

  try {
    for (;;) {
      const sliceStart = performance.now()
      const slice = parseSliceStatus(api.RunFor(request.sliceBudgetMs))
      slices++

      const binary = request.format === 'binary' ? toTransferable(api.DrainBinaryBatch()) : undefined
      const json = request.format === 'json' ? api.DrainJsonBatch() : undefined
      const sliceMs = performance.now() - sliceStart
      computeMs += sliceMs
      post({ type: 'batch', runId: request.runId, slice, binary, json, sliceMs }, binary ? [binary] : [])

      if (slice.status !== 'Running') {
        post({ type: 'done', runId: request.runId, slice, fingerprint: api.Fingerprint(), computeMs, wallMs: performance.now() - started, slices })
        return
      }

      await yieldToEventLoop()
      if (cancelRequested.delete(request.runId)) {
        api.Cancel()
        post({ type: 'cancelled', runId: request.runId })
        return
      }
    }
  }
  finally {
    activeRunId = undefined
  }
}

/** Calls a drain export until it returns nothing; each chunk is a separate transferable buffer. */
function drainAll(drain: () => Uint8Array): ArrayBuffer[] {
  const chunks: ArrayBuffer[] = []
  for (let bytes = drain(); bytes.byteLength > 0; bytes = drain()) chunks.push(toTransferable(bytes))
  return chunks
}

function waitForAckOrCancel(): Promise<void> {
  return new Promise((resolve) => {
    wakeProducer = resolve
  })
}

async function runSimulation(request: Extract<EngineRequest, { type: 'simulate' }>): Promise<void> {
  const api = requireEngine()
  const { runId } = request
  activeRunId = runId
  acknowledged.set(runId, -1)
  let computeMs = 0
  let seq = 0
  try {
    api.StartSimulation(request.document, request.scenarioId, request.maxEvents)
    for (;;) {
      const sliceStart = performance.now()
      const slice = parseSliceStatus(api.RunFor(request.sliceBudgetMs))
      const events = drainAll(() => api.DrainBinaryBatch())
      const nodeMetrics = drainAll(() => api.DrainNodeMetrics())
      const edgeMetrics = drainAll(() => api.DrainEdgeMetrics())
      computeMs += performance.now() - sliceStart
      post({ type: 'sim.batch', runId, seq: seq++, slice, events, nodeMetrics, edgeMetrics }, [...events, ...nodeMetrics, ...edgeMetrics])

      if (slice.status !== 'Running') {
        const summary = JSON.parse(api.Summary()) as SimulationSummary
        api.Cancel()
        post({ type: 'sim.done', runId, slice, summary, computeMs })
        return
      }

      await yieldToEventLoop()
      while (!cancelRequested.has(runId) && seq - 1 - (acknowledged.get(runId) ?? -1) > MAX_UNACKED_BATCHES) {
        await waitForAckOrCancel()
      }
      if (cancelRequested.delete(runId)) {
        api.Cancel()
        post({ type: 'cancelled', runId })
        return
      }
    }
  }
  finally {
    activeRunId = undefined
    acknowledged.delete(runId)
  }
}

async function generate(endpoints: number): Promise<void> {
  const started = performance.now()
  const archive = toTransferable(requireEngine().GenerateSampleArchive(endpoints))
  const sha256 = await sha256Hex(archive)
  post({ type: 'generated', archive, sha256, ms: performance.now() - started }, [archive])
}

function validate(request: Extract<EngineRequest, { type: 'validate' }>): void {
  const started = performance.now()
  const report = JSON.parse(requireEngine().Validate(request.document)) as ValidationReport
  post({ type: 'validated', requestId: request.requestId, report, ms: performance.now() - started })
}

async function sha256Hex(bytes: ArrayBuffer): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', bytes)
  return Array.from(new Uint8Array(digest), b => b.toString(16).padStart(2, '0')).join('')
}

async function generateArchive(request: Extract<EngineRequest, { type: 'generate.archive' }>): Promise<void> {
  const started = performance.now()
  const archive = toTransferable(requireEngine().GenerateArchive(request.document))
  const sha256 = await sha256Hex(archive)
  post({ type: 'generate.archive', requestId: request.requestId, archive, sha256, ms: performance.now() - started }, [archive])
}

async function planArchive(request: Extract<EngineRequest, { type: 'plan.archive' }>): Promise<void> {
  const started = performance.now()
  const archive = toTransferable(requireEngine().PlanArchive(request.document, request.references.infrastructure, request.references.pipeline))
  const sha256 = await sha256Hex(archive)
  post({ type: 'plan.archive', requestId: request.requestId, archive, sha256, ms: performance.now() - started }, [archive])
}

// The handler must be registered with addEventListener, never by assigning `self.onmessage`.
// When dotnet.js is evaluated inside a worker, it flags itself as a "sidecar" runtime
// (`globalThis.dotnetSidecar = true`) only if `onmessage` is unset. With a handler assigned, the
// flag is not set, the runtime takes a different startup path, and dotnet.create() never resolves.
self.addEventListener('message', async (event: MessageEvent<EngineRequest>) => {
  const request = event.data
  try {
    switch (request.type) {
      case 'init':
        await init(request.frameworkUrl)
        break
      case 'bench.simulate':
        await simulate(request)
        break
      case 'simulate':
        await runSimulation(request)
        break
      case 'ack':
        if (request.seq > (acknowledged.get(request.runId) ?? Infinity)) acknowledged.set(request.runId, request.seq)
        wakeProducer?.()
        break
      case 'cancel':
        if (request.runId === activeRunId) cancelRequested.add(request.runId)
        wakeProducer?.()
        break
      case 'bench.generate':
        await generate(request.endpoints)
        break
      case 'validate':
        validate(request)
        break
      case 'catalog':
        post({ type: 'catalog', requestId: request.requestId, catalog: JSON.parse(requireEngine().Catalog()) as CatalogBundle })
        break
      case 'generate.preview': {
        const started = performance.now()
        const preview = JSON.parse(requireEngine().GeneratePreview(request.document)) as GenerationPreview
        post({ type: 'generate.preview', requestId: request.requestId, preview, ms: performance.now() - started })
        break
      }
      case 'generate.archive':
        await generateArchive(request)
        break
      case 'plan.preview': {
        const started = performance.now()
        const preview = JSON.parse(requireEngine().PlanPreview(request.document, request.references.infrastructure, request.references.pipeline)) as PlanPreview
        post({ type: 'plan.preview', requestId: request.requestId, preview, ms: performance.now() - started })
        break
      }
      case 'plan.archive':
        await planArchive(request)
        break
    }
  }
  catch (error) {
    post({
      type: 'error',
      runId: 'runId' in request ? request.runId : undefined,
      requestId: 'requestId' in request ? request.requestId : undefined,
      message: error instanceof Error ? error.message : String(error),
      fatal: engine !== undefined && isFatalEngineError(error, () => engine?.Version()),
      load: error instanceof RuntimeLoadError,
    })
  }
})
