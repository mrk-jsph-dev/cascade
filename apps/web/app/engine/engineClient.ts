// The application's connection to the engine worker. One worker (and one .NET runtime) serves the
// whole page; it is created on first use, so pages that never validate or simulate never download
// the runtime. Requests carry ids and their responses are matched by id, so several callers can
// have requests in flight. At most one simulation runs at a time: starting one cancels the other.
import { serializeDocument, type CascadeDocument } from '@cascade/model'
import type { CatalogBundle } from './catalog'
import type { DesignComparison } from './comparison'
import { NO_REFERENCES, type ArchiveBytes, type PlanPreview, type PlanSelection } from './plan'
import { PROTOCOL_VERSION, type EngineRequest, type EngineResponse, type SimulationSummary, type SliceStatus, type ValidationReport, type PlanRequest } from './protocol'

function planRequest({ references = NO_REFERENCES, design, earlier }: PlanSelection): PlanRequest {
  return { references: { ...references }, ...(design ? { design } : {}), ...(earlier ? { earlier: serializeDocument(earlier) } : {}) }
}

export class EngineUnavailableError extends Error {}

/** The engine's runtime files could not be loaded (reported by the worker during init). */
export class EngineLoadError extends EngineUnavailableError {}

/**
 * The engine's files are stored for offline use the first time a project opens while online. When
 * they fail to load while the browser reports no network, they were most likely never stored; the
 * loader's own error (a failed module fetch) would not tell the user what to do. Other start
 * failures keep their own message.
 */
function offlineStartError(cause: unknown): EngineUnavailableError | null {
  if (!(cause instanceof EngineLoadError)) return null
  if (typeof navigator === 'undefined' || navigator.onLine !== false) return null
  return new EngineUnavailableError('The engine is not stored for offline use yet. Connect to the internet and open a project once; after that it also works offline.')
}

/** The run was cancelled (by the user, or because another run replaced it). */
export class RunCancelledError extends Error {}

/** How long a cancelled run may keep the worker busy before the worker is replaced. */
export const CANCEL_DEADLINE_MS = 2000

const SLICE_BUDGET_MS = 30

export interface SimulationBatch {
  seq: number
  slice: SliceStatus
  events: ArrayBuffer[]
  nodeMetrics: ArrayBuffer[]
  edgeMetrics: ArrayBuffer[]
}

export interface SimulationResult {
  summary: SimulationSummary
  slice: SliceStatus
  computeMs: number
}

export interface SimulationOptions {
  scenarioId: string
  maxEvents: number
  /** Receives every batch in order; the worker is told to continue once this returns. */
  onBatch: (batch: SimulationBatch) => void
}

export interface RunHandle {
  runId: number
  /** Resolves with the summary when the run ends; rejects with RunCancelledError or the engine's error. */
  done: Promise<SimulationResult>
  /** Stops the run. Resolves once the worker confirmed, or was replaced after CANCEL_DEADLINE_MS. */
  cancel: () => Promise<void>
}

/** A request answered by one response message carrying the same requestId. */
interface PendingRequest {
  resolve: (value: unknown) => void
  reject: (error: Error) => void
}

interface ActiveRun {
  runId: number
  options: SimulationOptions
  resolve: (result: SimulationResult) => void
  reject: (error: Error) => void
  cancelled?: () => void
}

class EngineClient {
  private worker: Worker | null = null
  private ready: Promise<void> | null = null
  private readonly pending = new Map<number, PendingRequest>()
  private run: ActiveRun | null = null
  private nextRequestId = 1
  private nextRunId = 1
  private catalogRequest: Promise<CatalogBundle> | null = null

  /** Starts the worker and runtime if they are not running; resolves once the engine is ready. */
  start(): Promise<void> {
    this.ready ??= this.boot().catch((cause: unknown) => {
      const error = offlineStartError(cause) ?? (cause instanceof Error ? cause : new Error(String(cause)))
      this.reset(error)
      throw error
    })
    return this.ready
  }

  validate(doc: CascadeDocument): Promise<ValidationReport> {
    return this.request<ValidationReport>(requestId => ({ type: 'validate', requestId, document: serializeDocument(doc) }))
  }

  /**
   * The catalog compiled into the engine. It is constant for a build, so one request serves every
   * caller; a failed request is forgotten so the next call retries.
   */
  catalog(): Promise<CatalogBundle> {
    this.catalogRequest ??= this.request<CatalogBundle>(requestId => ({ type: 'catalog', requestId }))
      .catch((error: unknown) => {
        this.catalogRequest = null
        throw error
      })
    return this.catalogRequest
  }

  /**
   * Archive name, readiness and file list of the plan package that `selection` asks for. With an
   * earlier design it is a change plan: the same package plus what changed since then.
   */
  planPreview(doc: CascadeDocument, selection: PlanSelection = {}): Promise<PlanPreview> {
    return this.request<PlanPreview>(requestId => ({ type: 'plan.preview', requestId, document: serializeDocument(doc), options: planRequest(selection) }))
  }

  /** The plan package's deterministic ZIP archive. Rejects when the design has blocking errors or, for a change plan, nothing to plan. */
  planArchive(doc: CascadeDocument, selection: PlanSelection = {}): Promise<ArchiveBytes> {
    return this.request<ArchiveBytes>(requestId => ({ type: 'plan.archive', requestId, document: serializeDocument(doc), options: planRequest(selection) }))
  }

  /** What differs between two versions of a design. */
  compare(before: CascadeDocument, after: CascadeDocument): Promise<DesignComparison> {
    return this.request<DesignComparison>(requestId => ({ type: 'compare', requestId, before: serializeDocument(before), after: serializeDocument(after) }))
  }

  /** One page drawn as an SVG, by the same renderer as the plan package's diagrams. */
  pageSvg(doc: CascadeDocument, pageId: string): Promise<string> {
    return this.request<string>(requestId => ({ type: 'page.svg', requestId, document: serializeDocument(doc), pageId }))
  }

  /** Every page as an SVG, in one deterministic ZIP archive. */
  pageImages(doc: CascadeDocument): Promise<ArchiveBytes> {
    return this.request<ArchiveBytes>(requestId => ({ type: 'page.images', requestId, document: serializeDocument(doc) }))
  }

  private async request<T>(build: (requestId: number) => EngineRequest): Promise<T> {
    await this.start()
    const requestId = this.nextRequestId++
    return new Promise<T>((resolve, reject) => {
      this.pending.set(requestId, { resolve: value => resolve(value as T), reject })
      this.send(build(requestId))
    })
  }

  private settle(requestId: number, value: unknown): void {
    this.pending.get(requestId)?.resolve(value)
    this.pending.delete(requestId)
  }

  /** Runs one scenario of `doc`, streaming its output to `options.onBatch`. */
  simulate(doc: CascadeDocument, options: SimulationOptions): RunHandle {
    const runId = this.nextRunId++
    const document = serializeDocument(doc)
    const previous = this.run
    const done = new Promise<SimulationResult>((resolve, reject) => {
      const start = async () => {
        if (previous) await this.cancelRun(previous)
        await this.start()
        this.run = { runId, options, resolve, reject }
        this.send({ type: 'simulate', runId, document, scenarioId: options.scenarioId, maxEvents: options.maxEvents, sliceBudgetMs: SLICE_BUDGET_MS })
      }
      start().catch(reject)
    })
    return {
      runId,
      done,
      cancel: async () => {
        if (this.run?.runId === runId) await this.cancelRun(this.run)
      },
    }
  }

  private cancelRun(run: ActiveRun): Promise<void> {
    return new Promise((resolve) => {
      const timer = setTimeout(() => {
        // The worker did not reach a yield point in time: replace it. The next request boots a
        // fresh runtime.
        if (this.run === run) this.run = null
        run.reject(new RunCancelledError('The run was cancelled.'))
        this.reset(new EngineUnavailableError('The engine was restarted because a run did not stop in time.'))
        resolve()
      }, CANCEL_DEADLINE_MS)
      run.cancelled = () => {
        clearTimeout(timer)
        resolve()
      }
      this.send({ type: 'cancel', runId: run.runId })
    })
  }

  private boot(): Promise<void> {
    if (typeof Worker === 'undefined' || typeof WebAssembly === 'undefined') {
      return Promise.reject(new EngineUnavailableError('This browser cannot run the engine: Web Workers and WebAssembly are required.'))
    }
    const worker = new Worker(new URL('./engine.worker.ts', import.meta.url), { type: 'module' })
    this.worker = worker
    return new Promise<void>((resolve, reject) => {
      worker.addEventListener('message', (event: MessageEvent<EngineResponse>) => {
        const message = event.data
        if (message.type === 'ready') {
          if (message.protocol !== PROTOCOL_VERSION) {
            reject(new EngineUnavailableError(`The engine speaks protocol ${message.protocol}; this page expects ${PROTOCOL_VERSION}. Reload the page.`))
            return
          }
          resolve()
          return
        }
        this.handle(message, reject)
      })
      // A worker that fails to load or crashes reports an ErrorEvent; every waiting request fails
      // and the next request starts a fresh worker.
      worker.addEventListener('error', (event) => {
        const error = new EngineUnavailableError(event.message || 'The engine worker stopped unexpectedly.')
        reject(error)
        this.reset(error)
      })
      // A message that cannot be deserialized leaves its request unanswered; the worker is
      // replaced so nothing waits forever.
      worker.addEventListener('messageerror', () => {
        const error = new EngineUnavailableError('The engine sent a message the page could not read.')
        reject(error)
        this.reset(error)
      })
      this.send({ type: 'init', frameworkUrl: `${location.origin}/_framework` })
    })
  }

  private handle(message: EngineResponse, rejectStart: (error: Error) => void): void {
    const run = this.run
    switch (message.type) {
      case 'validated':
        this.settle(message.requestId, message.report)
        break
      case 'catalog':
        this.settle(message.requestId, message.catalog)
        break
      case 'plan.archive':
        this.settle(message.requestId, { bytes: message.archive, sha256: message.sha256 } satisfies ArchiveBytes)
        break
      case 'compare':
        this.settle(message.requestId, message.comparison)
        break
      case 'page.svg':
        this.settle(message.requestId, message.svg)
        break
      case 'page.images':
        this.settle(message.requestId, { bytes: message.archive, sha256: message.sha256 } satisfies ArchiveBytes)
        break
      case 'plan.preview':
        this.settle(message.requestId, message.preview)
        break
      case 'sim.batch':
        if (run?.runId !== message.runId) return
        try {
          run.options.onBatch(message)
        }
        catch (error) {
          this.run = null
          run.reject(error instanceof Error ? error : new Error(String(error)))
          this.send({ type: 'cancel', runId: run.runId })
          return
        }
        this.send({ type: 'ack', runId: message.runId, seq: message.seq })
        break
      case 'sim.done':
        if (run?.runId !== message.runId) return
        this.run = null
        run.cancelled?.()
        run.resolve({ summary: message.summary, slice: message.slice, computeMs: message.computeMs })
        break
      case 'cancelled':
        if (run?.runId !== message.runId) return
        this.run = null
        run.cancelled?.()
        run.reject(new RunCancelledError('The run was cancelled.'))
        break
      case 'error':
        if (message.fatal) {
          // Every waiting request and the active run fail with this error; the next request
          // starts a fresh worker and runtime.
          this.reset(new EngineUnavailableError(`The engine stopped unexpectedly (${message.message}). It restarts with the next request.`))
          break
        }
        if (message.runId !== undefined) {
          if (run?.runId !== message.runId) return
          this.run = null
          run.cancelled?.()
          run.reject(new Error(message.message))
        }
        else if (message.requestId !== undefined) {
          this.pending.get(message.requestId)?.reject(new Error(message.message))
          this.pending.delete(message.requestId)
        }
        else {
          rejectStart(message.load ? new EngineLoadError(message.message) : new EngineUnavailableError(message.message))
        }
        break
    }
  }

  private send(request: EngineRequest): void {
    this.worker?.postMessage(request)
  }

  private reset(error: Error): void {
    this.worker?.terminate()
    this.worker = null
    this.ready = null
    for (const request of this.pending.values()) request.reject(error)
    this.pending.clear()
    const run = this.run
    this.run = null
    // A cancellation waiting on this run is over too: its deadline must not later replace the
    // worker that the next request starts.
    run?.cancelled?.()
    run?.reject(error)
  }
}

let client: EngineClient | null = null

/** The page's shared engine client. Browser only. */
export function useEngineClient(): EngineClient {
  client ??= new EngineClient()
  return client
}

export type { EngineClient }
