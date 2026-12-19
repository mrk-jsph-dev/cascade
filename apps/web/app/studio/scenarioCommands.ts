// Commands that edit simulation scenarios: the active scenario, its seed and duration, its traffic
// profiles and its faults. Like every command they are pure document transforms, recorded for
// undo and checked by the DocumentStore before they are accepted.
import { createId, MAX_SCENARIOS } from '@cascade/model'
import type { CascadeDocument, Fault, Node, Scenario, TrafficPattern } from '@cascade/model'
import { CommandError, DEFAULT_TRAFFIC_RPS, type Command, type IdSource } from './commands'
import { uniqueName } from './documentEdits'

export type FaultType = Fault['type']

/** Most faults and traffic profiles a scenario may hold (schema limits). */
export const MAX_FAULTS = 64
export const MAX_TRAFFIC = 16

export const FAULT_TYPES: ReadonlyArray<{ value: FaultType, label: string }> = [
  { value: 'crash', label: 'Crash' },
  { value: 'errorRate', label: 'Error rate' },
  { value: 'latency', label: 'Added latency' },
  { value: 'partition', label: 'Network partition' },
  { value: 'brokerDelay', label: 'Broker delay' },
  { value: 'dbSlowdown', label: 'Database slowdown' },
]

export const TRAFFIC_PATTERNS: ReadonlyArray<{ value: TrafficPattern['type'], label: string }> = [
  { value: 'constant', label: 'Constant' },
  { value: 'poisson', label: 'Poisson' },
  { value: 'ramp', label: 'Ramp' },
  { value: 'step', label: 'Step' },
  { value: 'burst', label: 'Burst' },
]

function withScenario(doc: CascadeDocument, scenarioId: string, update: (scenario: Scenario) => Scenario): CascadeDocument {
  if (!doc.simulation.scenarios.some(s => s.id === scenarioId)) throw new CommandError('The scenario no longer exists.')
  return { ...doc, simulation: { ...doc.simulation, scenarios: doc.simulation.scenarios.map(s => (s.id === scenarioId ? update(s) : s)) } }
}

export function setActiveScenario(scenarioId: string): Command {
  return {
    label: 'Switch scenario',
    apply: doc => withScenario({ ...doc, simulation: { ...doc.simulation, activeScenarioId: scenarioId } }, scenarioId, s => s),
  }
}

/** Adds a scenario that copies the active one (or starts empty) and makes it active. */
export function addScenario(newId: IdSource = createId): { command: Command, scenarioId: string } {
  const scenarioId = newId()
  return {
    scenarioId,
    command: {
      label: 'Add scenario',
      apply(doc) {
        if (doc.simulation.scenarios.length >= MAX_SCENARIOS) throw new CommandError(`A document can have at most ${MAX_SCENARIOS} scenarios.`)
        const active = doc.simulation.scenarios.find(s => s.id === doc.simulation.activeScenarioId)
        const name = uniqueName('Scenario', doc.simulation.scenarios.map(s => s.name))
        const scenario: Scenario = active
          ? {
              ...structuredClone(active),
              id: scenarioId,
              name,
              traffic: active.traffic.map(t => ({ ...structuredClone(t), id: newId() })),
              faults: active.faults.map(f => ({ ...structuredClone(f), id: newId() })),
            }
          : { id: scenarioId, name, seed: 42, durationMs: 60_000, traffic: [], faults: [] }
        return { ...doc, simulation: { scenarios: [...doc.simulation.scenarios, scenario], activeScenarioId: scenarioId } }
      },
    },
  }
}

export function deleteScenario(scenarioId: string): Command {
  return {
    label: 'Delete scenario',
    apply(doc) {
      const remaining = doc.simulation.scenarios.filter(s => s.id !== scenarioId)
      if (remaining.length === doc.simulation.scenarios.length) throw new CommandError('The scenario no longer exists.')
      if (remaining.length === 0) throw new CommandError('A document needs at least one scenario to simulate.')
      const activeScenarioId = doc.simulation.activeScenarioId === scenarioId ? remaining[0]!.id : doc.simulation.activeScenarioId
      return { ...doc, simulation: { scenarios: remaining, activeScenarioId } }
    },
  }
}

export function updateScenario(scenarioId: string, label: string, patch: Partial<Pick<Scenario, 'name' | 'seed' | 'durationMs'>>): Command {
  const field = Object.keys(patch)[0] ?? 'scenario'
  return {
    label,
    coalesceKey: `scenario:${scenarioId}:${field}`,
    apply: doc => withScenario(doc, scenarioId, s => ({ ...s, ...patch })),
  }
}

/** Adds a constant-rate profile for the first traffic source that the scenario does not drive yet. */
export function addTraffic(scenarioId: string, newId: IdSource = createId): Command {
  const trafficId = newId()
  return {
    label: 'Add traffic',
    apply(doc) {
      const sources = doc.nodes.filter(n => n.kind === 'trafficSource')
      if (sources.length === 0) throw new CommandError('Add a traffic source in Design first.')
      return withScenario(doc, scenarioId, (s) => {
        if (s.traffic.length >= MAX_TRAFFIC) throw new CommandError(`A scenario can have at most ${MAX_TRAFFIC} traffic profiles.`)
        const source = sources.find(n => !s.traffic.some(t => t.sourceNodeId === n.id)) ?? sources[0]!
        return { ...s, traffic: [...s.traffic, { id: trafficId, sourceNodeId: source.id, pattern: { type: 'constant', rps: DEFAULT_TRAFFIC_RPS } }] }
      })
    },
  }
}

export function removeTraffic(scenarioId: string, trafficId: string): Command {
  return {
    label: 'Remove traffic',
    apply: doc => withScenario(doc, scenarioId, s => ({ ...s, traffic: s.traffic.filter(t => t.id !== trafficId) })),
  }
}

export function setTrafficSource(scenarioId: string, trafficId: string, sourceNodeId: string): Command {
  return {
    label: 'Change traffic source',
    apply: doc => withScenario(doc, scenarioId, s => ({ ...s, traffic: s.traffic.map(t => (t.id === trafficId ? { ...t, sourceNodeId } : t)) })),
  }
}

/** Mean rate of a pattern, used to carry the load level over when the pattern type changes. */
export function patternRate(pattern: TrafficPattern): number {
  switch (pattern.type) {
    case 'constant': return pattern.rps
    case 'poisson': return pattern.meanRps
    case 'ramp':
    case 'step': return pattern.toRps
    case 'burst': return pattern.baseRps
  }
}

/** A pattern of `type` at roughly `rps`, with the other parameters chosen for `durationMs`. */
export function defaultPattern(type: TrafficPattern['type'], rps: number, durationMs: number): TrafficPattern {
  const rate = Math.max(0, rps)
  switch (type) {
    case 'constant': return { type, rps: rate }
    case 'poisson': return { type, meanRps: rate }
    case 'ramp': return { type, fromRps: 0, toRps: rate }
    case 'step': return { type, fromRps: Math.round(rate / 2), toRps: rate, atMs: Math.round(durationMs / 2) }
    case 'burst': return { type, baseRps: rate, burstRps: Math.min(100_000, rate * 5), periodMs: Math.max(1000, Math.round(durationMs / 4)), burstMs: Math.max(100, Math.round(durationMs / 20)) }
  }
}

export function setTrafficPattern(scenarioId: string, trafficId: string, pattern: TrafficPattern, coalesceKey?: string): Command {
  return {
    label: 'Change traffic',
    coalesceKey: coalesceKey && `traffic:${trafficId}:${coalesceKey}`,
    apply: doc => withScenario(doc, scenarioId, s => ({ ...s, traffic: s.traffic.map(t => (t.id === trafficId ? { ...t, pattern } : t)) })),
  }
}

/** Components and connections a fault type can target, in document order. Draft connections are not simulated, so no fault can target one. */
export function faultTargets(doc: CascadeDocument, type: FaultType): Array<{ value: string, label: string, kind: 'node' | 'edge' }> {
  const names = new Map(doc.nodes.map(n => [n.id, n.name]))
  const nodes = (predicate: (n: Node) => boolean) => doc.nodes.filter(predicate).map(n => ({ value: n.id, label: n.name, kind: 'node' as const }))
  const edges = () => doc.edges.filter(e => e.kind !== 'draft').map(e => ({ value: e.id, label: `${names.get(e.source.nodeId)} → ${names.get(e.target.nodeId)}`, kind: 'edge' as const }))
  switch (type) {
    case 'crash': return nodes(n => n.kind !== 'trafficSource')
    case 'brokerDelay': return nodes(n => n.kind === 'broker')
    case 'dbSlowdown': return nodes(n => n.kind === 'database')
    case 'partition': return edges()
    case 'errorRate':
    case 'latency': return [...nodes(n => n.kind !== 'trafficSource'), ...edges()]
  }
}

/** A fault of `type` on `targetId` with typical parameters. */
export function createFault(type: FaultType, id: string, targetId: string, targetKind: 'node' | 'edge', startMs: number, durationMs: number): Fault {
  const target = targetKind === 'node' ? { nodeId: targetId } : { edgeId: targetId }
  switch (type) {
    case 'crash': return { type, id, nodeId: targetId, startMs, durationMs }
    case 'errorRate': return { type, id, target, startMs, durationMs, probability: 0.5 }
    case 'latency': return { type, id, target, startMs, durationMs, addedUs: 200_000 }
    case 'partition': return { type, id, edgeId: targetId, startMs, durationMs }
    case 'brokerDelay': return { type, id, nodeId: targetId, startMs, durationMs, addedUs: 500_000 }
    case 'dbSlowdown': return { type, id, nodeId: targetId, startMs, durationMs, factor: 5 }
  }
}

/** Id of the component or connection a fault targets. */
export function faultTargetId(fault: Fault): string {
  switch (fault.type) {
    case 'crash':
    case 'brokerDelay':
    case 'dbSlowdown': return fault.nodeId
    case 'partition': return fault.edgeId
    case 'errorRate':
    case 'latency': return fault.target.nodeId ?? fault.target.edgeId ?? ''
  }
}

/** Adds a fault of `type` on the first possible target, in the middle quarter of the scenario. */
export function addFault(scenarioId: string, type: FaultType, newId: IdSource = createId): Command {
  const faultId = newId()
  return {
    label: 'Add fault',
    apply(doc) {
      const target = faultTargets(doc, type)[0]
      if (!target) throw new CommandError(`Nothing in this architecture can have a ${FAULT_TYPES.find(f => f.value === type)?.label.toLowerCase()} fault.`)
      return withScenario(doc, scenarioId, (s) => {
        if (s.faults.length >= MAX_FAULTS) throw new CommandError(`A scenario can have at most ${MAX_FAULTS} faults.`)
        const start = Math.round(s.durationMs / 4)
        return { ...s, faults: [...s.faults, createFault(type, faultId, target.value, target.kind, start, Math.round(s.durationMs / 4))] }
      })
    },
  }
}

export function updateFault(scenarioId: string, faultId: string, label: string, update: (fault: Fault) => Fault, coalesceKey?: string): Command {
  return {
    label,
    coalesceKey: coalesceKey && `fault:${faultId}:${coalesceKey}`,
    apply: doc => withScenario(doc, scenarioId, (s) => {
      if (!s.faults.some(f => f.id === faultId)) throw new CommandError('The fault no longer exists.')
      return { ...s, faults: s.faults.map(f => (f.id === faultId ? update(f) : f)) }
    }),
  }
}

export function removeFault(scenarioId: string, faultId: string): Command {
  return {
    label: 'Remove fault',
    apply: doc => withScenario(doc, scenarioId, s => ({ ...s, faults: s.faults.filter(f => f.id !== faultId) })),
  }
}

/** Retargets a fault, converting it to the new target's kind where the fault type allows both. */
export function retargetFault(fault: Fault, targetId: string, kind: 'node' | 'edge'): Fault {
  return { ...createFault(fault.type, fault.id, targetId, kind, fault.startMs, fault.durationMs), ...faultParameters(fault) } as Fault
}

function faultParameters(fault: Fault): Record<string, number> {
  switch (fault.type) {
    case 'errorRate': return { probability: fault.probability }
    case 'latency':
    case 'brokerDelay': return { addedUs: fault.addedUs }
    case 'dbSlowdown': return { factor: fault.factor }
    default: return {}
  }
}
