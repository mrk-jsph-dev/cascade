// Names and meanings of engine event records. Mirrors Cascade.Simulation.Kernel.EventKind,
// FailureReason and Cascade.Simulation.Runtime.FaultKind; the numeric values are the wire format.

export const EventKind = {
  RequestReceived: 1,
  ProcessingStarted: 2,
  ProcessingCompleted: 3,
  ProcessingFailed: 4,
  Rejected: 5,
  Published: 6,
  Enqueued: 7,
  Consumed: 8,
  Acked: 9,
  Nacked: 10,
  DeadLettered: 11,
  CallStarted: 12,
  CallSucceeded: 13,
  CallFailed: 14,
  RetryScheduled: 15,
  BreakerOpened: 16,
  BreakerHalfOpened: 17,
  BreakerClosed: 18,
  FaultActivated: 19,
  FaultRecovered: 20,
  RequestSucceeded: 21,
  RequestFailed: 22,
  OutboxStored: 23,
  CacheHit: 24,
  CacheMiss: 25,
  Dropped: 26,
  DuplicateProcessed: 27,
  DuplicateSkipped: 28,
} as const

export type EventKindValue = typeof EventKind[keyof typeof EventKind]

/** Legend categories used for colors and timeline ticks. */
export type EventCategory = 'request' | 'event' | 'failure' | 'recovery'

/** Filter groups of the events table. */
export type EventGroup = 'requests' | 'calls' | 'messages' | 'resilience' | 'faults'

interface KindInfo {
  label: string
  category: EventCategory
  group: EventGroup
}

const K = EventKind
export const EVENT_KINDS: Readonly<Record<number, KindInfo>> = {
  [K.RequestReceived]: { label: 'Request received', category: 'request', group: 'requests' },
  [K.ProcessingStarted]: { label: 'Processing', category: 'request', group: 'requests' },
  [K.ProcessingCompleted]: { label: 'Completed', category: 'request', group: 'requests' },
  [K.ProcessingFailed]: { label: 'Failed', category: 'failure', group: 'requests' },
  [K.Rejected]: { label: 'Rejected', category: 'failure', group: 'requests' },
  [K.Published]: { label: 'Published', category: 'event', group: 'messages' },
  [K.Enqueued]: { label: 'Enqueued', category: 'event', group: 'messages' },
  [K.Consumed]: { label: 'Consumed', category: 'event', group: 'messages' },
  [K.Acked]: { label: 'Acknowledged', category: 'event', group: 'messages' },
  [K.Nacked]: { label: 'Returned for redelivery', category: 'failure', group: 'messages' },
  [K.DeadLettered]: { label: 'Dead-lettered', category: 'failure', group: 'messages' },
  [K.CallStarted]: { label: 'Call', category: 'request', group: 'calls' },
  [K.CallSucceeded]: { label: 'Call succeeded', category: 'request', group: 'calls' },
  [K.CallFailed]: { label: 'Call failed', category: 'failure', group: 'calls' },
  [K.RetryScheduled]: { label: 'Retry scheduled', category: 'event', group: 'resilience' },
  [K.BreakerOpened]: { label: 'Circuit breaker opened', category: 'failure', group: 'resilience' },
  [K.BreakerHalfOpened]: { label: 'Circuit breaker half-open', category: 'recovery', group: 'resilience' },
  [K.BreakerClosed]: { label: 'Circuit breaker closed', category: 'recovery', group: 'resilience' },
  [K.FaultActivated]: { label: 'Fault started', category: 'failure', group: 'faults' },
  [K.FaultRecovered]: { label: 'Fault ended', category: 'recovery', group: 'faults' },
  [K.RequestSucceeded]: { label: 'Response received', category: 'request', group: 'requests' },
  [K.RequestFailed]: { label: 'Request failed', category: 'failure', group: 'requests' },
  [K.OutboxStored]: { label: 'Stored in outbox', category: 'event', group: 'messages' },
  [K.CacheHit]: { label: 'Cache hit', category: 'request', group: 'calls' },
  [K.CacheMiss]: { label: 'Cache miss', category: 'request', group: 'calls' },
  [K.Dropped]: { label: 'Lost', category: 'failure', group: 'messages' },
  [K.DuplicateProcessed]: { label: 'Duplicate processed', category: 'failure', group: 'messages' },
  [K.DuplicateSkipped]: { label: 'Duplicate skipped by inbox', category: 'recovery', group: 'messages' },
}

export const EVENT_GROUPS: ReadonlyArray<{ value: EventGroup | 'all' | 'failures', label: string }> = [
  { value: 'all', label: 'All events' },
  { value: 'failures', label: 'Failures only' },
  { value: 'requests', label: 'Requests' },
  { value: 'calls', label: 'Calls' },
  { value: 'messages', label: 'Messages' },
  { value: 'resilience', label: 'Retries and breakers' },
  { value: 'faults', label: 'Faults' },
]

/**
 * Why a request, call or message failed (the engine's FailureReason values), with a short label for
 * event lines and a plain-language description. The event log, the run summary and its legend all
 * read this one table.
 */
export const FAILURE_REASONS: Readonly<Record<number, { label: string, description: string }>> = {
  1: { label: 'error', description: 'The component answered with an error, from its configured error probability or an error-rate fault.' },
  2: { label: 'timeout', description: 'No answer arrived within the timeout.' },
  3: { label: 'unavailable', description: 'The component was down (crashed), so the connection was refused.' },
  4: { label: 'queue full, 503', description: 'Every worker was busy and the waiting queue was full.' },
  5: { label: 'rate limited, 429', description: 'A gateway\'s rate limit refused the request.' },
  6: { label: 'circuit open', description: 'The caller\'s circuit breaker was open, so the call was not attempted.' },
  7: { label: 'downstream failure', description: 'A step of the operation failed after its retries.' },
  8: { label: 'no route, 404', description: 'A gateway had no route to the requested operation.' },
  9: { label: 'channel full', description: 'A broker channel was full and rejects new messages.' },
  10: { label: 'overflow', description: 'A full channel discarded its oldest message to make room.' },
  11: { label: 'network loss', description: 'The network lost the request or message, from a partition or the connection\'s drop probability.' },
  12: { label: 'deliveries exhausted', description: 'A message failed on every allowed delivery and the channel has no dead-letter queue.' },
}

export const FAILURE_REASON: Readonly<Record<number, string>> = Object.fromEntries(
  Object.entries(FAILURE_REASONS).map(([reason, info]) => [reason, info.label]),
)

export const FAULT_KIND: Readonly<Record<number, string>> = {
  1: 'crash',
  2: 'added latency',
  3: 'error rate',
  4: 'partition',
  5: 'broker delay',
  6: 'database slowdown',
}

export function kindInfo(kind: number): KindInfo {
  return EVENT_KINDS[kind] ?? { label: `Event ${kind}`, category: 'event', group: 'requests' }
}

export function reasonLabel(reason: number): string {
  return FAILURE_REASON[reason] ?? `reason ${reason}`
}

/** Names the engine's indices refer to, resolved from the simulated document. */
export interface EventContext {
  operationName: (node: number, operation: number) => string | undefined
  edgeLabel: (edge: number) => string | undefined
}

/** Human-readable description of one event record. */
export function describeEvent(kind: number, node: number, edge: number, value: number, detail: number, context: EventContext): string {
  const label = kindInfo(kind).label
  const ms = (micros: number) => `${(micros / 1000).toFixed(micros < 10_000 ? 1 : 0)} ms`
  const via = context.edgeLabel(edge)
  switch (kind) {
    case K.RequestReceived:
    case K.ProcessingStarted: {
      const operation = context.operationName(node, value)
      return operation ? `${label} (${operation})` : label
    }
    case K.ProcessingCompleted: {
      const operation = context.operationName(node, value)
      return `${label}${operation ? ` (${operation})` : ''} in ${ms(detail)}`
    }
    case K.ProcessingFailed: {
      const operation = context.operationName(node, value)
      return `${label}${operation ? ` (${operation})` : ''}: ${reasonLabel(detail)}`
    }
    case K.Rejected:
    case K.Dropped:
      return `${label}: ${reasonLabel(value)}${via ? ` on ${via}` : ''}`
    case K.CallStarted:
      return `${label} ${via ?? ''}${value > 1 ? ` (attempt ${value})` : ''}`.trim()
    case K.CallSucceeded:
      return `${label}${via ? ` on ${via}` : ''} in ${ms(detail)}`
    case K.CallFailed:
      return `${label}${via ? ` on ${via}` : ''}: ${reasonLabel(detail)}${value > 1 ? ` (attempt ${value})` : ''}`
    case K.RetryScheduled:
      return `${label} (attempt ${value}) in ${ms(detail)}`
    case K.BreakerOpened:
      return `${label}${via ? ` on ${via}` : ''}: ${value} of ${detail} calls failed`
    case K.BreakerHalfOpened:
    case K.BreakerClosed:
      return `${label}${via ? ` on ${via}` : ''}`
    case K.FaultActivated:
    case K.FaultRecovered:
      return `${label}: ${FAULT_KIND[detail] ?? 'fault'}${via ? ` on ${via}` : ''}`
    case K.RequestSucceeded:
      return `${label} after ${ms(value)}`
    case K.RequestFailed:
      return `${label}: ${reasonLabel(detail)} after ${ms(value)}`
    case K.Published:
    case K.Enqueued:
    case K.OutboxStored:
      return `${label} message ${value}${via ? ` (${via})` : ''}`
    case K.Consumed:
    case K.Acked:
      return `${label} message ${value}${detail > 1 ? ` (delivery ${detail})` : ''}`
    case K.Nacked:
      return `${label}: message ${value}, ${reasonLabel(detail)}`
    case K.DeadLettered:
      return `${label}: message ${value} after ${detail} deliveries`
    case K.DuplicateProcessed:
    case K.DuplicateSkipped:
      return `${label}: message ${value}`
    default:
      return label
  }
}
