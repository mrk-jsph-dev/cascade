// The application's connection to the engine worker. One worker (and one .NET runtime) serves the
// whole page; it is created on first use, so pages that never validate or simulate never download
// the runtime. Requests carry ids and their responses are matched by id, so several callers can
// have requests in flight. At most one simulation runs at a time: starting one cancels the other.
import { serializeDocument, type CascadeDocument } from '@cascade/model'
import { PROTOCOL_VERSION, type EngineRequest, type EngineResponse, type SimulationSummary, type SliceStatus, type ValidationReport } from './protocol'

export class EngineUnavailableError extends Error {}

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

interface PendingValidation {
  resolve: (report: ValidationReport) => void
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
  private readonly pending = new Map<number, PendingValidation>()
  private run: ActiveRun | null = null
  private nextRequestId = 1
  private nextRunId = 1

  /** Starts the worker and runtime if they are not running; resolves once the engine is ready. */
  start(): Promise<void> {
    this.ready ??= this.boot().catch((error: unknown) => {
      this.reset(error instanceof Error ? error : new Error(String(error)))
      throw error
    })
    return this.ready
  }

  async validate(doc: CascadeDocument): Promise<ValidationReport> {
    await this.start()
    const requestId = this.nextRequestId++
    return new Promise((resolve, reject) => {
      this.pending.set(requestId, { resolve, reject })
      this.send({ type: 'validate', requestId, document: serializeDocument(doc) })
    })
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
      this.send({ type: 'init', frameworkUrl: `${location.origin}/_framework` })
    })
  }

  private handle(message: EngineResponse, rejectStart: (error: Error) => void): void {
    const run = this.run
    switch (message.type) {
      case 'validated':
        this.pending.get(message.requestId)?.resolve(message.report)
        this.pending.delete(message.requestId)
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
          rejectStart(new EngineUnavailableError(message.message))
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
