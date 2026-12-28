// Message contract between the page and the engine worker.
//
// Control messages are plain objects copied by the structured-clone algorithm. Event batches are
// ArrayBuffers passed in postMessage's transfer list, so ownership moves to the receiver without
// copying. Bump PROTOCOL_VERSION whenever a message shape or the binary record layout changes.

import type { CatalogBundle } from './catalog'
import type { DesignComparison } from './comparison'
import type { DesignArea } from '~/studio/designArea'
import type { PlanPreview, PlanReferences } from './plan'

export const PROTOCOL_VERSION = 12

/** Bytes per event record: int64 time, uint8 kind, then int32 node, edge, correlation, value, detail (little-endian). */
export const EVENT_RECORD_SIZE = 29

/** int32 fields per node metric row (layout: Cascade.Simulation.Runtime.MetricsRecorder). */
export const NODE_ROW_FIELDS = 16

/** int32 fields per edge metric row. */
export const EDGE_ROW_FIELDS = 6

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

/** Mirrors Cascade.Wasm.SliceResult. */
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

/** Mirrors Cascade.Simulation.Runtime.SimulationSummary (camel-case JSON). */
export interface SimulationSummary {
  status: SliceStatus['status']
  scenarioId: string
  seed: number
  durationMicros: number
  virtualTimeMicros: number
  processedEvents: number
  loggedEvents: number
  fingerprint: string
  metricsFingerprint: string
  requests: {
    sent: number
    succeeded: number
    failed: number
    failuresByReason: Array<{ reason: number, count: number }>
    p50Micros: number
    p95Micros: number
    p99Micros: number
    maxMicros: number
  }
  messages: {
    published: number
    delivered: number
    acked: number
    nacked: number
    deadLettered: number
    dropped: number
    duplicatesProcessed: number
    duplicatesSkipped: number
    outboxStored: number
    outboxPending: number
  }
  resilience: {
    callAttempts: number
    callFailures: number
    retries: number
    circuitOpenRejections: number
    breakerOpened: number
    breakerHalfOpened: number
    breakerClosed: number
  }
  nodes: Array<{
    index: number
    id: string
    arrivals: number
    completions: number
    errors: number
    rejected: number
    p50Micros: number
    p95Micros: number
    p99Micros: number
  }>
}

export type IssueSeverity = 'error' | 'warning' | 'info'
export type RuleScope = 'model' | 'simulation' | 'practice'

/** Catalog entry of a validation code (C# RuleDescriptor). */
export interface RuleDescriptor {
  code: string
  title: string
  scope: RuleScope
  severity: IssueSeverity
  /** Why the rule exists and what goes wrong without it, in plain language. */
  rationale: string
  /** The design the rule is about; without it, an issue belongs to the design its target is in. */
  area?: DesignArea
  /** Official pages the rationale rests on, and when they were read. Only for claims from outside the design. */
  sources?: string[]
  verifiedOn?: string
}

export interface ValidationIssue {
  code: string
  severity: IssueSeverity
  scope: RuleScope
  /** The design the issue belongs to. */
  area: DesignArea
  target: { nodeId?: string, edgeId?: string, serviceId?: string, cloudConnectionId?: string, stageId?: string, path: string }
  message: string
  fix?: { label: string, command: string, arguments: Record<string, string> }
}

/** What a plan covers, as the worker receives it. */
export interface PlanRequest {
  references: PlanReferences
  /** The design to plan; without it, the whole project. */
  design?: DesignArea
  /** The design a change plan starts from, serialized; without it, everything is planned. */
  earlier?: string
}

export type EngineRequest
  = | { type: 'init', frameworkUrl: string }
    | { type: 'validate', requestId: number, document: string }
    | { type: 'bench.simulate', runId: number, scenario: PipelineBenchmarkScenario, sliceBudgetMs: number, format: BatchFormat }
    | { type: 'simulate', runId: number, document: string, scenarioId: string, maxEvents: number, sliceBudgetMs: number }
    | { type: 'ack', runId: number, seq: number }
    | { type: 'cancel', runId: number }
    | { type: 'catalog', requestId: number }
    | { type: 'plan.preview', requestId: number, document: string, options: PlanRequest }
    | { type: 'plan.archive', requestId: number, document: string, options: PlanRequest }
    | { type: 'compare', requestId: number, before: string, after: string }
    | { type: 'page.svg', requestId: number, document: string, pageId: string }
    | { type: 'page.images', requestId: number, document: string }

export type EngineResponse
  = | { type: 'ready', protocol: number, engineVersion: string, initMs: number }
    | { type: 'batch', runId: number, slice: SliceStatus, binary?: ArrayBuffer, json?: string, sliceMs: number }
    | { type: 'done', runId: number, slice: SliceStatus, fingerprint: string, computeMs: number, wallMs: number, slices: number }
    | { type: 'sim.batch', runId: number, seq: number, slice: SliceStatus, events: ArrayBuffer[], nodeMetrics: ArrayBuffer[], edgeMetrics: ArrayBuffer[] }
    | { type: 'sim.done', runId: number, slice: SliceStatus, summary: SimulationSummary, computeMs: number }
    | { type: 'cancelled', runId: number }
    | { type: 'validated', requestId: number, report: ValidationReport, ms: number }
    | { type: 'catalog', requestId: number, catalog: CatalogBundle }
    | { type: 'plan.preview', requestId: number, preview: PlanPreview, ms: number }
    | { type: 'plan.archive', requestId: number, archive: ArrayBuffer, sha256: string, ms: number }
    | { type: 'compare', requestId: number, comparison: DesignComparison }
    | { type: 'page.svg', requestId: number, svg: string }
    | { type: 'page.images', requestId: number, archive: ArrayBuffer, sha256: string }
    /**
     * `fatal`: the runtime is unusable after this error; the page replaces the worker.
     * `load`: the runtime's files could not be loaded (during init), for example while offline
     * before they were ever cached.
     */
    | { type: 'error', runId?: number, requestId?: number, message: string, fatal?: boolean, load?: boolean }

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
