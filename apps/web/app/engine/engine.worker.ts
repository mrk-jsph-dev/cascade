/// <reference lib="webworker" />
// Dedicated module worker that hosts the single-threaded .NET WebAssembly runtime.
//
// A .NET export runs to completion on this thread, so requests are answered one after another.
import type { CatalogBundle } from './catalog'
import type { DesignComparison } from './comparison'
import type { PlanPreview } from './plan'
import { isFatalEngineError } from './fatalError'
import { PROTOCOL_VERSION, type EngineRequest, type EngineResponse, type ValidationReport } from './protocol'

declare const self: DedicatedWorkerGlobalScope

interface EngineExports {
  Version(): string
  Validate(documentJson: string): string
  Catalog(): string
  PlanPreview(documentJson: string, includeInfrastructure: boolean, includePipeline: boolean, includeTerraform: boolean, earlierJson: string, design: string): string
  PlanArchive(documentJson: string, includeInfrastructure: boolean, includePipeline: boolean, includeTerraform: boolean, earlierJson: string, design: string): Uint8Array
  Compare(beforeJson: string, afterJson: string): string
  PageSvg(documentJson: string, pageId: string): string
  PageImagesArchive(documentJson: string): Uint8Array
}

let engine: EngineExports | undefined
function post(message: EngineResponse, transfer: Transferable[] = []): void {
  self.postMessage(message, transfer)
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

function validate(request: Extract<EngineRequest, { type: 'validate' }>): void {
  const started = performance.now()
  const report = JSON.parse(requireEngine().Validate(request.document)) as ValidationReport
  post({ type: 'validated', requestId: request.requestId, report, ms: performance.now() - started })
}

async function sha256Hex(bytes: ArrayBuffer): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', bytes)
  return Array.from(new Uint8Array(digest), b => b.toString(16).padStart(2, '0')).join('')
}

type PlanArguments = [document: string, infrastructure: boolean, pipeline: boolean, terraform: boolean, earlier: string, design: string]

/** The engine takes empty text for "no earlier design" and "the whole project". */
function planArguments({ document, options: { references, earlier, design } }: Extract<EngineRequest, { type: 'plan.preview' | 'plan.archive' }>): PlanArguments {
  return [document, references.infrastructure, references.pipeline, references.terraform, earlier ?? '', design ?? '']
}

async function planArchive(request: Extract<EngineRequest, { type: 'plan.archive' }>): Promise<void> {
  const started = performance.now()
  const archive = toTransferable(requireEngine().PlanArchive(...planArguments(request)))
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
      case 'validate':
        validate(request)
        break
      case 'catalog':
        post({ type: 'catalog', requestId: request.requestId, catalog: JSON.parse(requireEngine().Catalog()) as CatalogBundle })
        break
      case 'plan.preview': {
        const started = performance.now()
        const preview = JSON.parse(requireEngine().PlanPreview(...planArguments(request))) as PlanPreview
        post({ type: 'plan.preview', requestId: request.requestId, preview, ms: performance.now() - started })
        break
      }
      case 'plan.archive':
        await planArchive(request)
        break
      case 'compare':
        post({ type: 'compare', requestId: request.requestId, comparison: JSON.parse(requireEngine().Compare(request.before, request.after)) as DesignComparison })
        break
      case 'page.svg':
        post({ type: 'page.svg', requestId: request.requestId, svg: requireEngine().PageSvg(request.document, request.pageId) })
        break
      case 'page.images': {
        const archive = toTransferable(requireEngine().PageImagesArchive(request.document))
        post({ type: 'page.images', requestId: request.requestId, archive, sha256: await sha256Hex(archive) }, [archive])
        break
      }
    }
  }
  catch (error) {
    post({
      type: 'error',
      requestId: 'requestId' in request ? request.requestId : undefined,
      message: error instanceof Error ? error.message : String(error),
      fatal: engine !== undefined && isFatalEngineError(error, () => engine?.Version()),
      load: error instanceof RuntimeLoadError,
    })
  }
})
