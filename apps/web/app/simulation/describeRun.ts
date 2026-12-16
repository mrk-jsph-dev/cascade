// Factual plain-language summary of a simulation run, shown above the metrics. Every number comes
// from the engine's SimulationSummary, and every fault from the scenario as declared. The sentences
// state what was configured and what was counted; they never say that one caused the other.
import type { CascadeDocument, Fault, Scenario } from '@cascade/model'
import type { SimulationSummary } from '~/engine/protocol'
import { FAILURE_REASONS } from '~/simulation/eventCatalog'
import { formatCount, formatLatency } from '~/simulation/format'

/** At most this many faults are named one by one; the rest are counted. */
const NAMED_FAULTS = 2

function plural(n: number, one: string, many = `${one}s`): string {
  return `${formatCount(n)} ${n === 1 ? one : many}`
}

/**
 * A whole number of virtual milliseconds as "20 s", "1.25 s", "1.001 s" or "250 ms": exact, never
 * rounded, so a fault window reads as the scenario declares it.
 */
function at(ms: number): string {
  return ms < 1000 ? `${ms} ms` : `${ms / 1000} s`
}

/** A declared probability as an exact percentage ("12.5%", "0.05%"), as the scenario states it. */
function probability(p: number): string {
  return `${Number((p * 100).toFixed(4))}%`
}

/** A share as a percentage that never rounds a part up to the whole or down to nothing. */
function percent(part: number, whole: number): string {
  const value = (part / whole) * 100
  if (value > 0 && value < 0.1) return 'less than 0.1%'
  if (part < whole && value >= 99.5) return `${(Math.floor(value * 10) / 10).toFixed(1)}%`
  return `${value < 10 ? value.toFixed(1) : Math.round(value)}%`
}

function capitalize(text: string): string {
  return `${text.charAt(0).toUpperCase()}${text.slice(1)}`
}

function nodeName(doc: CascadeDocument, id: string): string {
  return doc.nodes.find(n => n.id === id)?.name ?? id
}

function edgeName(doc: CascadeDocument, id: string): string {
  const edge = doc.edges.find(e => e.id === id)
  return edge ? `the connection from ${nodeName(doc, edge.source.nodeId)} to ${nodeName(doc, edge.target.nodeId)}` : id
}

function faultSentence(fault: Fault, doc: CascadeDocument): string {
  const window = `from ${at(fault.startMs)} to ${at(fault.startMs + fault.durationMs)}`
  switch (fault.type) {
    case 'crash':
      return `${nodeName(doc, fault.nodeId)} was configured to be down ${window}`
    case 'latency': {
      const target = fault.target.nodeId ? nodeName(doc, fault.target.nodeId) : edgeName(doc, fault.target.edgeId!)
      return `${target} was configured to be ${formatLatency(fault.addedUs)} slower ${window}`
    }
    case 'errorRate': {
      const target = fault.target.nodeId ? nodeName(doc, fault.target.nodeId) : edgeName(doc, fault.target.edgeId!)
      return `${target} was configured to fail ${probability(fault.probability)} of the time ${window}`
    }
    case 'partition':
      return `${edgeName(doc, fault.edgeId)} was configured to lose everything sent over it ${window}`
    case 'brokerDelay':
      return `${nodeName(doc, fault.nodeId)} was configured to deliver messages ${formatLatency(fault.addedUs)} later ${window}`
    case 'dbSlowdown':
      return `${nodeName(doc, fault.nodeId)} was configured to answer ${fault.factor} times slower ${window}`
  }
}

/**
 * 3 to 6 sentences: how the run went, the requests and their outcomes, latency, the declared faults
 * (labelled as modeled), and message and resilience totals when there were any.
 */
export function describeRun(summary: SimulationSummary, scenario: Scenario, doc: CascadeDocument): string[] {
  const sentences: string[] = []
  const ranMs = Math.round(summary.virtualTimeMicros / 1000)
  // Engine RunStatus names. "Running" in a summary means the run was stopped before it finished.
  const stopped: Partial<Record<SimulationSummary['status'], string>> = {
    EventLimitReached: 'it reached its event limit',
    PendingLimitReached: 'it reached its limit on pending events',
    Running: 'it was stopped',
  }
  const stop = stopped[summary.status]
    ? `, until ${stopped[summary.status]} after ${at(ranMs)} of its ${at(scenario.durationMs)}`
    : ` for its full ${at(scenario.durationMs)}`
  sentences.push(`The scenario ${scenario.name} ran with seed ${summary.seed}${stop} of simulated time.`)

  const { requests } = summary
  // The engine stops at the scenario's end without draining, so requests still in progress then
  // count as sent but neither succeeded nor failed.
  const unfinished = Math.max(0, requests.sent - requests.succeeded - requests.failed)
  const inProgress = unfinished === 0 ? '' : `${formatCount(unfinished)} ${unfinished === 1 ? 'was' : 'were'} still in progress when the run ended`
  if (requests.sent === 0) {
    sentences.push('No requests were sent.')
  }
  else if (requests.failed === 0 && unfinished === 0) {
    sentences.push(requests.sent === 1 ? 'The only request that was sent succeeded.' : `All ${plural(requests.sent, 'request')} that were sent succeeded.`)
  }
  else if (requests.failed === 0) {
    sentences.push(requests.sent === 1
      ? 'The only request that was sent was still in progress when the run ended.'
      : `None of the ${plural(requests.sent, 'request')} that were sent failed; ${inProgress}.`)
  }
  else {
    const top = requests.failuresByReason.toSorted((a, b) => b.count - a.count || a.reason - b.reason)[0]
    const reason = top ? FAILURE_REASONS[top.reason]?.label ?? `reason ${top.reason}` : undefined
    sentences.push(`${formatCount(requests.failed)} of ${plural(requests.sent, 'request')} failed (${percent(requests.failed, requests.sent)})`
      + `${reason ? `; the most common reason was ${reason} (${formatCount(top!.count)})` : ''}`
      + `${inProgress ? `; ${inProgress}` : ''}.`)
  }

  sentences.push(requests.succeeded > 0
    ? `Half of the successful requests took ${formatLatency(requests.p50Micros)} or less, and 99 in 100 took ${formatLatency(requests.p99Micros)} or less.`
    : 'No request succeeded, so no latency was measured.')

  if (scenario.faults.length > 0) {
    const named = scenario.faults.slice(0, NAMED_FAULTS).map(f => faultSentence(f, doc))
    const rest = scenario.faults.length - named.length
    sentences.push(capitalize(`${named.join('; ')}${rest > 0 ? `; ${plural(rest, 'more fault')} ${rest === 1 ? 'was' : 'were'} configured` : ''} (modeled).`))
  }

  const { messages, resilience } = summary
  if (messages.published > 0) {
    const lost = [
      messages.deadLettered > 0 && `${formatCount(messages.deadLettered)} moved to a dead-letter queue`,
      messages.dropped > 0 && `${formatCount(messages.dropped)} lost`,
      messages.duplicatesProcessed > 0 && `${formatCount(messages.duplicatesProcessed)} redelivered ${messages.duplicatesProcessed === 1 ? 'message was' : 'messages were'} processed a second time`,
    ].filter(Boolean)
    sentences.push(`${plural(messages.published, 'message')} ${messages.published === 1 ? 'was' : 'were'} published${lost.length > 0 ? `; ${lost.join(', ')}` : ''}.`)
  }
  if (resilience.retries > 0 || resilience.breakerOpened > 0) {
    const parts = [
      resilience.retries > 0 && `components retried calls ${plural(resilience.retries, 'time')}`,
      resilience.breakerOpened > 0 && `circuit breakers opened ${plural(resilience.breakerOpened, 'time')} and refused ${plural(resilience.circuitOpenRejections, 'call')}`,
    ].filter(Boolean) as string[]
    sentences.push(capitalize(`${parts.join(', and ')}.`))
  }
  return sentences
}
