// Message contract between the page and the engine worker.
//
// Control messages are plain objects copied by the structured-clone algorithm. Event batches are
// ArrayBuffers passed in postMessage's transfer list, so ownership moves to the receiver without
// copying. Bump PROTOCOL_VERSION whenever a message shape or the binary record layout changes.

export const PROTOCOL_VERSION = 2

/** Bytes per event record: int64 time, uint8 kind, int32 node, int32 correlation, int32 attribute (little-endian). */
export const EVENT_RECORD_SIZE = 21

export type BatchFormat = 'binary' | 'json'

/** Mirrors Cascade.Simulation.Benchmarks.PipelineBenchmarkScenario (camel-case JSON). */
export interface PipelineBenchmarkScenario {
  seed: number
  durationMicros: number
  arrivalsPerSecond: number
  replicas: number
  workersPerReplica: number
  queueCapacity: number
  serviceMeanMicros: number
  serviceFailureProbability: number
  consumerWorkers: number
  consumerMeanMicros: number
  consumerFailureProbability: number
  maxDeliveries: number
  maxEvents: number
  maxPendingEvents: number
}

/** Mirrors Cascade.Simulation.Benchmarks.SliceResult. */
export interface SliceStatus {
  status: 'Running' | 'Completed' | 'EventLimitReached' | 'PendingLimitReached'
  processedEvents: number
  loggedEvents: number
  virtualTimeMicros: number
}

/** Mirrors Cascade.Validation.ValidationReport (camel-case JSON, string enums). */
export interface ValidationReport {
  issues: ValidationIssue[]
  truncated: boolean
  counts: { errors: number, warnings: number, infos: number }
  practice: {
    passed: number
    applicable: number
    rules: Array<{ code: string, title: string, status: 'passed' | 'failed' | 'notApplicable' }>
  }
}

export type IssueSeverity = 'error' | 'warning' | 'info'
export type RuleScope = 'model' | 'simulation' | 'generation' | 'practice'

export interface ValidationIssue {
  code: string
  severity: IssueSeverity
  scope: RuleScope
  target: { nodeId?: string, edgeId?: string, path: string }
  message: string
  fix?: { label: string, command: string, arguments: Record<string, string> }
}

export type EngineRequest
  = | { type: 'init', frameworkUrl: string }
    | { type: 'validate', requestId: number, document: string }
    | { type: 'bench.simulate', runId: number, scenario: PipelineBenchmarkScenario, sliceBudgetMs: number, format: BatchFormat }
    | { type: 'cancel', runId: number }
    | { type: 'bench.generate', endpoints: number }

export type EngineResponse
  = | { type: 'ready', protocol: number, engineVersion: string, initMs: number }
    | { type: 'batch', runId: number, slice: SliceStatus, binary?: ArrayBuffer, json?: string, sliceMs: number }
    | { type: 'done', runId: number, slice: SliceStatus, fingerprint: string, computeMs: number, wallMs: number, slices: number }
    | { type: 'cancelled', runId: number }
    | { type: 'generated', archive: ArrayBuffer, sha256: string, ms: number }
    | { type: 'validated', requestId: number, report: ValidationReport, ms: number }
    | { type: 'error', runId?: number, requestId?: number, message: string }

const SLICE_STATUSES = new Set<SliceStatus['status']>(['Running', 'Completed', 'EventLimitReached', 'PendingLimitReached'])

/**
 * Parses the JSON returned by the engine's RunFor export and verifies its shape, so a contract
 * mismatch between the .NET and TypeScript sides fails loudly instead of propagating NaN/undefined.
 */
export function parseSliceStatus(json: string): SliceStatus {
  const value: unknown = JSON.parse(json)
  if (typeof value !== 'object' || value === null) throw new TypeError('Slice status is not an object.')
  const record = value as Record<string, unknown>
  const { status, processedEvents, loggedEvents, virtualTimeMicros } = record
  if (typeof status !== 'string' || !SLICE_STATUSES.has(status as SliceStatus['status'])) {
    throw new TypeError(`Unknown slice status: ${String(status)}`)
  }
  for (const [name, field] of Object.entries({ processedEvents, loggedEvents, virtualTimeMicros })) {
    if (typeof field !== 'number' || !Number.isFinite(field)) throw new TypeError(`Slice field ${name} is not a finite number.`)
  }
  return record as unknown as SliceStatus
}
