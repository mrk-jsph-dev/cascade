// The application's connection to the engine worker. One worker (and one .NET runtime) serves the
// whole page; it is created on first use, so pages that never validate or simulate never download
// the runtime. Requests carry ids and their responses are matched by id, so several callers can
// have requests in flight.
import { serializeDocument, type CascadeDocument } from '@cascade/model'
import { PROTOCOL_VERSION, type EngineRequest, type EngineResponse, type ValidationReport } from './protocol'

export class EngineUnavailableError extends Error {}

interface Pending {
  resolve: (report: ValidationReport) => void
  reject: (error: Error) => void
}

class EngineClient {
  private worker: Worker | null = null
  private ready: Promise<void> | null = null
  private readonly pending = new Map<number, Pending>()
  private nextRequestId = 1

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
    if (message.type === 'validated') {
      this.pending.get(message.requestId)?.resolve(message.report)
      this.pending.delete(message.requestId)
    }
    else if (message.type === 'error') {
      if (message.requestId === undefined) {
        rejectStart(new EngineUnavailableError(message.message))
        return
      }
      this.pending.get(message.requestId)?.reject(new Error(message.message))
      this.pending.delete(message.requestId)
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
  }
}

let client: EngineClient | null = null

/** The page's shared engine client. Browser only. */
export function useEngineClient(): EngineClient {
  client ??= new EngineClient()
  return client
}

export type { EngineClient }
