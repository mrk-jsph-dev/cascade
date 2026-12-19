import { describe, expect, it } from 'vitest'
import type { CascadeDocument, Fault } from '@cascade/model'
import {
  addFault, addScenario, addTraffic, deleteScenario, faultTargets, removeFault, retargetFault, setActiveScenario,
  setTrafficPattern, updateFault, updateScenario,
} from '~/studio/scenarioCommands'
import { createStore, example, expectLoadable, sequentialIds } from '../studio/helpers'

const ecommerce = (): CascadeDocument => example('ecommerce')
const active = (doc: CascadeDocument) => doc.simulation.scenarios.find(s => s.id === doc.simulation.activeScenarioId)!

describe('scenario commands', () => {
  it('switches, adds (copying the active scenario) and deletes scenarios', () => {
    const store = createStore(ecommerce())
    expect(store.execute(setActiveScenario('s-provider-outage'))).toEqual({ ok: true })
    const { command, scenarioId } = addScenario(sequentialIds())
    expect(store.execute(command)).toEqual({ ok: true })
    const copy = active(store.document.value)
    expect(copy.id).toBe(scenarioId)
    expect(copy.faults).toHaveLength(1)
    expect(copy.faults[0]!.id).not.toBe('f-provider-errors')
    expectLoadable(store.document.value)
    expect(store.execute(deleteScenario(scenarioId))).toEqual({ ok: true })
    expect(store.document.value.simulation.activeScenarioId).toBe('s-steady')
  })

  it('refuses to delete the last scenario', () => {
    const store = createStore(ecommerce())
    store.execute(deleteScenario('s-provider-outage'))
    expect(store.execute(deleteScenario('s-steady'))).toEqual({ ok: false, reason: 'A document needs at least one scenario to simulate.' })
  })

  it('edits seed and duration, rejecting values outside the schema', () => {
    const store = createStore(ecommerce())
    expect(store.execute(updateScenario('s-steady', 'Change seed', { seed: 7 }))).toEqual({ ok: true })
    expect(active(store.document.value).seed).toBe(7)
    expect(store.execute(updateScenario('s-steady', 'Change duration', { durationMs: 10 })).ok).toBe(false)
  })

  it('adds traffic and changes its pattern', () => {
    const store = createStore(ecommerce())
    store.execute(addTraffic('s-steady', sequentialIds('t')))
    const profile = active(store.document.value).traffic[1]!
    expect(profile.pattern).toEqual({ type: 'constant', rps: 100 })
    store.execute(setTrafficPattern('s-steady', profile.id, { type: 'ramp', fromRps: 0, toRps: 300 }))
    expect(active(store.document.value).traffic[1]!.pattern).toEqual({ type: 'ramp', fromRps: 0, toRps: 300 })
    expectLoadable(store.document.value)
  })

  it('adds, edits, retargets and removes faults', () => {
    const store = createStore(ecommerce())
    store.execute(addFault('s-steady', 'dbSlowdown', sequentialIds('f')))
    const fault = active(store.document.value).faults[0]!
    expect(fault).toMatchObject({ type: 'dbSlowdown', nodeId: 'n-orders-db', startMs: 15_000, durationMs: 15_000, factor: 5 })
    store.execute(updateFault('s-steady', fault.id, 'Change fault', f => ({ ...f, factor: 8 }) as Fault))
    store.execute(updateFault('s-steady', fault.id, 'Retarget', f => retargetFault(f, 'n-payments-db', 'node')))
    expect(active(store.document.value).faults[0]).toMatchObject({ nodeId: 'n-payments-db', factor: 8 })
    expectLoadable(store.document.value)
    store.execute(removeFault('s-steady', fault.id))
    expect(active(store.document.value).faults).toEqual([])
  })

  it('offers only compatible fault targets', () => {
    const doc = ecommerce()
    expect(faultTargets(doc, 'brokerDelay').map(t => t.value)).toEqual(['n-broker'])
    expect(faultTargets(doc, 'crash').some(t => t.value === 'n-shoppers')).toBe(false)
    expect(faultTargets(doc, 'partition').every(t => t.kind === 'edge')).toBe(true)
  })

  it('never offers a draft connection as a fault target, even when it comes first', () => {
    const base = ecommerce()
    const draft: CascadeDocument['edges'][number] = { kind: 'draft', id: 'e-draft', source: { nodeId: 'n-orders-db' }, target: { nodeId: 'n-shoppers' }, spec: {} }
    const doc: CascadeDocument = { ...base, edges: [draft, ...base.edges] }
    for (const type of ['partition', 'latency', 'errorRate'] as const) {
      expect(faultTargets(doc, type).some(t => t.value === 'e-draft'), type).toBe(false)
    }
    const store = createStore(doc)
    expect(store.execute(addFault('s-steady', 'partition', sequentialIds('f')))).toEqual({ ok: true })
    expect(active(store.document.value).faults.at(-1)).toMatchObject({ type: 'partition', edgeId: base.edges[0]!.id })
    expectLoadable(store.document.value)
  })

  it('converts error-rate faults between node and edge targets', () => {
    const fault: Fault = { type: 'errorRate', id: 'f', target: { nodeId: 'n-provider' }, startMs: 0, durationMs: 1000, probability: 0.3 }
    expect(retargetFault(fault, 'e-payments-provider', 'edge')).toEqual({ ...fault, target: { edgeId: 'e-payments-provider' } })
  })
})
