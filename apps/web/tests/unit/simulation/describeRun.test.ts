import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import type { CascadeDocument, Fault, Scenario } from '@cascade/model'
import ecommerce from '@cascade/model/examples/ecommerce.cascade.json'
import { describe, expect, it } from 'vitest'
import type { SimulationSummary } from '~/engine/protocol'
import { describeRun } from '~/simulation/describeRun'
import { FAILURE_REASON, FAILURE_REASONS } from '~/simulation/eventCatalog'

const doc = ecommerce as CascadeDocument
const outage = doc.simulation.scenarios.find(s => s.id === 's-provider-outage')!

function summary(overrides: Partial<SimulationSummary> = {}): SimulationSummary {
  return {
    status: 'Completed',
    scenarioId: outage.id,
    seed: 7,
    durationMicros: 120_000_000,
    virtualTimeMicros: 120_000_000,
    processedEvents: 500_000,
    loggedEvents: 500_000,
    fingerprint: '0',
    metricsFingerprint: '0',
    requests: {
      sent: 10_000,
      succeeded: 9_688,
      failed: 312,
      failuresByReason: [{ reason: 1, count: 40 }, { reason: 2, count: 200 }, { reason: 6, count: 72 }],
      p50Micros: 41_000,
      p95Micros: 95_000,
      p99Micros: 1_250_000,
      maxMicros: 2_000_000,
    },
    messages: { published: 0, delivered: 0, acked: 0, nacked: 0, deadLettered: 0, dropped: 0, duplicatesProcessed: 0, duplicatesSkipped: 0, outboxStored: 0, outboxPending: 0 },
    resilience: { callAttempts: 0, callFailures: 0, retries: 0, circuitOpenRejections: 0, breakerOpened: 0, breakerHalfOpened: 0, breakerClosed: 0 },
    nodes: [],
    ...overrides,
  }
}

const withFaults = (faults: Fault[]): Scenario => ({ ...outage, faults })

describe('describeRun', () => {
  it('states the run, the request outcome with its most common reason, latency and the declared fault', () => {
    expect(describeRun(summary(), outage, doc)).toEqual([
      'The scenario Payment provider outage ran with seed 7 for its full 120 s of simulated time.',
      '312 of 10,000 requests failed (3.1%); the most common reason was timeout (200).',
      'Half of the successful requests took 41 ms or less, and 99 in 100 took 1.25 s or less.',
      'Payment Provider was configured to fail 60% of the time from 30 s to 75 s (modeled).',
    ])
  })

  it('always gives 3 to 6 sentences whose numbers come from the summary', () => {
    const cases: SimulationSummary[] = [
      summary(),
      summary({ requests: { ...summary().requests, sent: 0, succeeded: 0, failed: 0, failuresByReason: [] } }),
      summary({ requests: { ...summary().requests, succeeded: 0, failed: 10_000 } }),
      summary({
        messages: { ...summary().messages, published: 5_000, deadLettered: 12, dropped: 3, duplicatesProcessed: 7 },
        resilience: { ...summary().resilience, retries: 900, breakerOpened: 2, circuitOpenRejections: 450 },
      }),
    ]
    for (const run of cases) {
      const sentences = describeRun(run, outage, doc)
      expect(sentences.length).toBeGreaterThanOrEqual(3)
      expect(sentences.length).toBeLessThanOrEqual(6)
      expect(sentences.join(' ')).toContain(`seed ${run.seed}`)
      for (const sentence of sentences) expect(sentence).toMatch(/^[A-Z0-9].*\.$/)
    }
  })

  it('reports messages and resilience totals exactly when there were any', () => {
    const sentences = describeRun(summary({
      messages: { ...summary().messages, published: 5_000, deadLettered: 12, dropped: 3, duplicatesProcessed: 1 },
      resilience: { ...summary().resilience, retries: 900, breakerOpened: 2, circuitOpenRejections: 450 },
    }), outage, doc)

    expect(sentences).toContain('5,000 messages were published; 12 moved to a dead-letter queue, 3 lost, 1 redelivered message was processed a second time.')
    expect(sentences).toContain('Components retried calls 900 times, and circuit breakers opened 2 times and refused 450 calls.')
    expect(sentences).toHaveLength(6)
  })

  it('says when there was nothing to measure', () => {
    const none = describeRun(summary({ requests: { ...summary().requests, sent: 0, succeeded: 0, failed: 0, failuresByReason: [] } }), withFaults([]), doc)
    expect(none.slice(1)).toEqual(['No requests were sent.', 'No request succeeded, so no latency was measured.'])

    const allOk = describeRun(summary({ requests: { ...summary().requests, failed: 0, succeeded: 10_000, failuresByReason: [] } }), withFaults([]), doc)
    expect(allOk[1]).toBe('All 10,000 requests that were sent succeeded.')
  })

  it('says how a run that did not finish stopped', () => {
    const limited = describeRun(summary({ status: 'EventLimitReached', virtualTimeMicros: 45_500_000 }), outage, doc)
    expect(limited[0]).toBe('The scenario Payment provider outage ran with seed 7, until it reached its event limit after 45.5 s of its 120 s of simulated time.')
    const stopped = describeRun(summary({ status: 'Running', virtualTimeMicros: 800_000 }), outage, doc)
    expect(stopped[0]).toContain('until it was stopped after 800 ms of its 120 s')
  })

  it('names every fault kind against its target and counts faults beyond two', () => {
    const edge = doc.edges[0]!
    const source = doc.nodes.find(n => n.id === edge.source.nodeId)!.name
    const target = doc.nodes.find(n => n.id === edge.target.nodeId)!.name
    const base = { startMs: 1000, durationMs: 1500 }
    const kinds: Array<[Fault, string]> = [
      [{ ...base, type: 'crash', id: 'a', nodeId: 'n-orders' }, 'Order Service was configured to be down from 1 s to 2.5 s'],
      [{ ...base, type: 'latency', id: 'b', target: { edgeId: edge.id }, addedUs: 250_000 }, `the connection from ${source} to ${target} was configured to be 250 ms slower from 1 s to 2.5 s`],
      [{ ...base, type: 'partition', id: 'c', edgeId: edge.id }, `the connection from ${source} to ${target} was configured to lose everything sent over it from 1 s to 2.5 s`],
      [{ ...base, type: 'brokerDelay', id: 'd', nodeId: 'n-broker', addedUs: 2_000 }, 'Message Broker was configured to deliver messages 2.0 ms later from 1 s to 2.5 s'],
      [{ ...base, type: 'dbSlowdown', id: 'e', nodeId: 'n-orders-db', factor: 4 }, 'Orders DB was configured to answer 4 times slower from 1 s to 2.5 s'],
    ]
    for (const [fault, text] of kinds) {
      const line = describeRun(summary(), withFaults([fault]), doc).find(s => s.endsWith('(modeled).'))
      expect(line?.toLowerCase()).toBe(`${text} (modeled).`.toLowerCase())
      expect(line?.charAt(0)).toMatch(/[A-Z]/)
    }

    const many = describeRun(summary(), withFaults(kinds.map(([f]) => f)), doc).find(s => s.endsWith('(modeled).'))
    expect(many).toMatch(/; 3 more faults were configured \(modeled\)\.$/)
  })

  it('states co-occurrence only, never a cause', () => {
    const text = describeRun(summary({
      messages: { ...summary().messages, published: 10, deadLettered: 1 },
      resilience: { ...summary().resilience, retries: 3, breakerOpened: 1, circuitOpenRejections: 9 },
    }), outage, doc).join(' ')
    expect(text).not.toMatch(/\b(because|caus|due to|led to|result(ed)? in|so that)\b/i)
  })
})

describe('describeRun edge cases', () => {
  const failures = (failuresByReason: Array<{ reason: number, count: number }>, failed = 100) =>
    summary({ requests: { ...summary().requests, sent: 1000, succeeded: 1000 - failed, failed, failuresByReason } })

  it('names the lowest reason code when two reasons are equally common, whatever their order', () => {
    const a = describeRun(failures([{ reason: 6, count: 50 }, { reason: 2, count: 50 }]), withFaults([]), doc)[1]
    const b = describeRun(failures([{ reason: 2, count: 50 }, { reason: 6, count: 50 }]), withFaults([]), doc)[1]
    expect(a).toBe(b)
    expect(a).toContain('the most common reason was timeout (50)')
  })

  it('does not mutate the summary it describes, and gives the same sentences for the same inputs', () => {
    const run = failures([{ reason: 6, count: 10 }, { reason: 2, count: 90 }])
    const before = structuredClone(run)
    expect(describeRun(run, outage, doc)).toEqual(describeRun(run, outage, doc))
    expect(run).toEqual(before)
  })

  it('still reads as a sentence for a reason code it has no label for, or no reason breakdown at all', () => {
    expect(describeRun(failures([{ reason: 99, count: 100 }]), withFaults([]), doc)[1])
      .toBe('100 of 1,000 requests failed (10%); the most common reason was reason 99 (100).')
    expect(describeRun(failures([]), withFaults([]), doc)[1]).toBe('100 of 1,000 requests failed (10%).')
  })

  it('uses singular forms for a single request', () => {
    const one = describeRun(summary({ requests: { ...summary().requests, sent: 1, succeeded: 0, failed: 1, failuresByReason: [{ reason: 2, count: 1 }] } }), withFaults([]), doc)
    expect(one[1]).toBe('1 of 1 request failed (100%); the most common reason was timeout (1).')
    const ok = describeRun(summary({ requests: { ...summary().requests, sent: 1, succeeded: 1, failed: 0, failuresByReason: [] } }), withFaults([]), doc)
    expect(ok[1]).not.toContain('1 request that were')
  })

  it('falls back to the id when a fault refers to a component that is not in the document', () => {
    const line = describeRun(summary(), withFaults([{ type: 'crash', id: 'x', nodeId: 'n-gone', startMs: 0, durationMs: 500 }]), doc)
    expect(line.at(-1)).toBe('N-gone was configured to be down from 0 ms to 500 ms (modeled).')
  })

  it('describes error-rate and latency faults aimed at a component rather than a connection', () => {
    const lines = describeRun(summary(), withFaults([
      { type: 'latency', id: 'l', target: { nodeId: 'n-orders' }, addedUs: 1_500, startMs: 0, durationMs: 1000 },
      { type: 'errorRate', id: 'e', target: { edgeId: doc.edges[0]!.id }, probability: 0.005, startMs: 0, durationMs: 1000 },
    ]), doc)
    expect(lines.at(-1)).toContain('Order Service was configured to be 1.5 ms slower from 0 ms to 1 s')
    expect(lines.at(-1)).toContain('was configured to fail 0.5% of the time')
  })

  it('never states a fault time that differs from the whole milliseconds it was given', () => {
    // "1.0 s" for 1001 ms or "1.3 s" for 1250 ms would misreport the scenario the run used.
    const toMs = (value: string, unit: string) => unit === 's' ? Math.round(Number.parseFloat(value) * 1000) : Number.parseInt(value, 10)
    for (const [startMs, durationMs] of [[1001, 1], [1250, 1250], [30_000, 45_000], [999, 2]] as const) {
      const line = describeRun(summary(), withFaults([{ type: 'crash', id: 'c', nodeId: 'n-orders', startMs, durationMs }]), doc).at(-1)!
      const [, from, fromUnit, to, toUnit] = /from ([\d.]+) (ms|s) to ([\d.]+) (ms|s)/.exec(line)!
      expect([toMs(from!, fromUnit!), toMs(to!, toUnit!)]).toEqual([startMs, startMs + durationMs])
    }
  })

  it('does not round a share that is not all requests up to 100%', () => {
    const almost = describeRun(failures([{ reason: 2, count: 999 }], 999), withFaults([]), doc)[1]
    expect(almost).not.toContain('(100%)')
  })

  it('floors a share close to all requests to one decimal and keeps 100% for exactly all', () => {
    const line = (sent: number, failed: number) => describeRun(
      summary({ requests: { ...summary().requests, sent, succeeded: sent - failed, failed, failuresByReason: [{ reason: 2, count: failed }] } }),
      withFaults([]),
      doc,
    )[1]
    expect(line(1000, 999)).toContain('(99.9%)')
    expect(line(100_000, 99_999)).toContain('(99.9%)')
    expect(line(1000, 995)).toContain('(99.5%)')
    expect(line(1000, 994)).toContain('(99%)')
    expect(line(1000, 1000)).toContain('(100%)')
  })

  it('says "less than 0.1%" for a tiny non-zero share rather than 0%', () => {
    const run = summary({ requests: { ...summary().requests, sent: 1_000_000, succeeded: 999_999, failed: 1, failuresByReason: [{ reason: 2, count: 1 }] } })
    expect(describeRun(run, withFaults([]), doc)[1]).toContain('(less than 0.1%)')
  })

  it('says "The only request that was sent succeeded." for exactly one successful request', () => {
    const ok = describeRun(summary({ requests: { ...summary().requests, sent: 1, succeeded: 1, failed: 0, failuresByReason: [] } }), withFaults([]), doc)
    expect(ok[1]).toBe('The only request that was sent succeeded.')
    const two = describeRun(summary({ requests: { ...summary().requests, sent: 2, succeeded: 2, failed: 0, failuresByReason: [] } }), withFaults([]), doc)
    expect(two[1]).toBe('All 2 requests that were sent succeeded.')
  })

  it('writes fault windows exactly: milliseconds below one second, otherwise exact seconds', () => {
    const line = (startMs: number, durationMs: number) =>
      describeRun(summary(), withFaults([{ type: 'crash', id: 'c', nodeId: 'n-orders', startMs, durationMs }]), doc).at(-1)
    expect(line(1001, 1)).toBe('Order Service was configured to be down from 1.001 s to 1.002 s (modeled).')
    expect(line(1250, 1250)).toBe('Order Service was configured to be down from 1.25 s to 2.5 s (modeled).')
    expect(line(999, 1)).toBe('Order Service was configured to be down from 999 ms to 1 s (modeled).')
    expect(line(0, 60_000)).toBe('Order Service was configured to be down from 0 ms to 60 s (modeled).')
  })
})

describe('failure reasons', () => {
  it('has a label and a sentence of explanation for every engine reason, shared with the event lines', () => {
    for (const [reason, info] of Object.entries(FAILURE_REASONS)) {
      expect(FAILURE_REASON[Number(reason)]).toBe(info.label)
      expect(info.description).toMatch(/^[A-Z].*\.$/)
    }
    expect(Object.keys(FAILURE_REASONS).map(Number)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12])
  })

  it('covers exactly the non-zero values of the engine FailureReason enum', () => {
    const source = readFileSync(fileURLToPath(new URL('../../../../../engine/src/Cascade.Simulation/Kernel/FailureReason.cs', import.meta.url)), 'utf8')
    const values = [...source.matchAll(/^\s+[A-Z]\w+ = (\d+),/gm)].map(m => Number(m[1])).filter(v => v !== 0)
    expect(values.length).toBeGreaterThan(0)
    expect(Object.keys(FAILURE_REASONS).map(Number).sort((a, b) => a - b)).toEqual(values.sort((a, b) => a - b))
  })
})

describe('describeRun with requests still in progress at the end', () => {
  // The engine counts a request as sent on arrival and as succeeded or failed only when it finishes;
  // the run ends at the scenario duration without draining, so sent can exceed the two together.
  const requests = (sent: number, succeeded: number, failed: number, failuresByReason: SimulationSummary['requests']['failuresByReason'] = []) =>
    summary({ requests: { ...summary().requests, sent, succeeded, failed, failuresByReason } })
  const noFaults = withFaults([])

  it('never says that all requests succeeded when some had not finished', () => {
    expect(describeRun(requests(7_197, 7_196, 0), noFaults, doc)[1]).toBe('None of the 7,197 requests that were sent failed; 1 was still in progress when the run ended.')
    expect(describeRun(requests(1, 0, 0), noFaults, doc)[1]).toBe('The only request that was sent was still in progress when the run ended.')
  })

  it('adds the unfinished count to the failure sentence', () => {
    expect(describeRun(requests(17_999, 17_918, 79, [{ reason: 1, count: 79 }]), noFaults, doc)[1])
      .toBe('79 of 17,999 requests failed (0.4%); the most common reason was error (79); 2 were still in progress when the run ended.')
  })

  it('uses the singular for one unfinished request next to failures, as in the native steady run', () => {
    expect(describeRun(requests(7_197, 7_157, 39, [{ reason: 2, count: 39 }]), noFaults, doc)[1])
      .toBe('39 of 7,197 requests failed (0.5%); the most common reason was timeout (39); 1 was still in progress when the run ended.')
  })

  it('does not report a negative unfinished count when finished requests exceed sent', () => {
    const line = describeRun(requests(10, 8, 3, [{ reason: 2, count: 3 }]), noFaults, doc)[1]!
    expect(line).not.toContain('in progress')
    expect(line).not.toContain('-')
  })

  it('only says all succeeded when every sent request succeeded', () => {
    expect(describeRun(requests(5, 5, 0), noFaults, doc)[1]).toBe('All 5 requests that were sent succeeded.')
  })
})

describe('declared fault probabilities', () => {
  it('are stated exactly, not rounded', () => {
    const line = (probability: number) => describeRun(summary(), withFaults([{ type: 'errorRate', id: 'e', target: { nodeId: 'n-provider' }, probability, startMs: 0, durationMs: 1000 }]), doc).at(-1)!
    expect(line(0.125)).toContain('fail 12.5% of the time')
    expect(line(0.6)).toContain('fail 60% of the time')
    expect(line(0.0005)).toContain('fail 0.05% of the time')
    expect(line(1)).toContain('fail 100% of the time')
  })
})
