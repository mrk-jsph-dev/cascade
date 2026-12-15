import { describe, expect, it } from 'vitest'
import { describeEvent, EVENT_KINDS, EventKind, kindInfo, type EventContext } from '~/simulation/eventCatalog'
import { formatClock, formatLatency } from '~/simulation/format'

const context: EventContext = {
  operationName: (node, op) => (node === 0 && op === 0 ? 'PlaceOrder' : undefined),
  edgeLabel: edge => (edge === 3 ? 'HTTP Payments → Provider' : undefined),
}

describe('event catalog', () => {
  it('names every kind the engine defines', () => {
    for (let kind = 1; kind <= 28; kind++) expect(EVENT_KINDS[kind], `kind ${kind}`).toBeDefined()
  })

  it('describes events from their record fields', () => {
    expect(describeEvent(EventKind.ProcessingCompleted, 0, -1, 0, 12_400, context)).toBe('Completed (PlaceOrder) in 12 ms')
    expect(describeEvent(EventKind.CallFailed, 1, 3, 2, 2, context)).toBe('Call failed on HTTP Payments → Provider: timeout (attempt 2)')
    expect(describeEvent(EventKind.RetryScheduled, 1, 3, 3, 200_000, context)).toBe('Retry scheduled (attempt 3) in 200 ms')
    expect(describeEvent(EventKind.BreakerOpened, 1, 3, 12, 20, context)).toBe('Circuit breaker opened on HTTP Payments → Provider: 12 of 20 calls failed')
    expect(describeEvent(EventKind.FaultActivated, 2, -1, 0, 3, context)).toBe('Fault started: error rate')
    expect(describeEvent(EventKind.Rejected, 0, -1, 4, 0, context)).toBe('Rejected: queue full, 503')
  })

  it('categorizes failures and recoveries for the legend', () => {
    expect(kindInfo(EventKind.DeadLettered).category).toBe('failure')
    expect(kindInfo(EventKind.BreakerClosed).category).toBe('recovery')
    expect(kindInfo(99).label).toBe('Event 99')
  })
})

describe('formatting', () => {
  it('formats virtual time as mm:ss.mmm', () => {
    expect(formatClock(92_000_000)).toBe('01:32.000')
    expect(formatClock(3_725_123_999)).toBe('62:05.123')
  })

  it('formats latencies with sensible units', () => {
    expect(formatLatency(850)).toBe('850 µs')
    expect(formatLatency(12_400)).toBe('12 ms')
    expect(formatLatency(1_250_000)).toBe('1.25 s')
  })
})
