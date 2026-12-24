import type { CascadeDocument } from '@cascade/model'
import { describe, expect, it } from 'vitest'
import { addNode, setNodeColor } from '~/studio/commands'
import { KIND_DEFINITIONS } from '~/studio/kindCatalog'
import { setTechnology } from '~/studio/designCommands'
import { changeNodeKind, previewKindChange } from '~/studio/kindChange'
import { describedSubtitle } from '~/studio/projection'
import { createStore, example, expectLoadable, sequentialIds } from './helpers'

const node = (doc: CascadeDocument, id: string) => doc.nodes.find(n => n.id === id)!
const edgesOf = (doc: CascadeDocument, id: string) => doc.edges.filter(e => e.source.nodeId === id || e.target.nodeId === id)

describe('changing a component kind', () => {
  it('keeps the identity, looks and place, and converts connections the new pair allows', () => {
    const store = createStore(example('ecommerce'))
    store.execute(setNodeColor('n-shoppers', 'violet'))
    const before = store.document.value
    expect(previewKindChange(before, 'n-shoppers', 'webApp')).toEqual({ kept: 0, converted: 1, drafted: 0, technologies: 0, patterns: 0, requirements: 0, faults: 0 })

    store.execute(changeNodeKind('n-shoppers', 'webApp', sequentialIds()))
    const after = store.document.value
    expectLoadable(after)
    const web = node(after, 'n-shoppers')
    expect(web).toMatchObject({ kind: 'webApp', name: 'Shoppers', slug: node(before, 'n-shoppers').slug, color: 'violet', spec: {}, sim: {} })
    // The http call becomes the described "uses" relationship, with the same id.
    const [edge] = edgesOf(after, 'n-shoppers')
    expect(edge).toMatchObject({ id: edgesOf(before, 'n-shoppers')[0]!.id, kind: 'uses' })
    // A web app generates no simulated load, so the traffic profiles go with the old kind.
    expect(after.simulation.scenarios.every(s => s.traffic.every(t => t.sourceNodeId !== 'n-shoppers'))).toBe(true)
    expect(after.pages.every(p => p.layout.nodes.some(n => n.nodeId === 'n-shoppers') === before.pages.find(b => b.id === p.id)!.layout.nodes.some(n => n.nodeId === 'n-shoppers'))).toBe(true)

    store.undo()
    expect(store.document.value).toEqual(before)
  })

  it('re-makes or drafts connections that the new kind cannot keep, never dropping one', () => {
    const doc = example('ecommerce')
    const count = edgesOf(doc, 'n-broker').length
    // A broker turned into a database: publishers now persist to it; the consumers it fed have no
    // allowed kind back from a database, so those become drafts.
    expect(previewKindChange(doc, 'n-broker', 'database')).toMatchObject({ kept: 0, converted: 2, drafted: 2 })
    const store = createStore(doc)
    store.execute(changeNodeKind('n-broker', 'database', sequentialIds()))
    const after = store.document.value
    expectLoadable(after)
    expect(edgesOf(after, 'n-broker')).toHaveLength(count)
    expect(edgesOf(after, 'n-broker').map(e => e.kind).sort()).toEqual(['draft', 'draft', 'persistence', 'persistence'])
  })

  it('works between every pair of kinds and always leaves a loadable document', () => {
    for (const from of KIND_DEFINITIONS) {
      for (const to of KIND_DEFINITIONS) {
        if (from.kind === to.kind) continue
        const store = createStore(example('ecommerce'))
        store.execute(addNode(from.kind, { x: 0, y: 900 }, () => 'n-x').command)
        expect(store.execute(changeNodeKind('n-x', to.kind, sequentialIds()))).toEqual({ ok: true })
        expect(node(store.document.value, 'n-x').kind).toBe(to.kind)
        expectLoadable(store.document.value)
      }
    }
  })

  it('removes simulation faults that no longer fit, for every kind, and says how many', () => {
    // The flash-sale database has a database slowdown; the notifications broker a broker delay, and
    // the SMS provider's connection an error rate.
    const cases: Array<[string, string]> = [['flash-sale', 'n-inventory-db'], ['notifications', 'n-broker'], ['notifications', 'n-sms']]
    for (const [name, id] of cases) {
      for (const { kind } of KIND_DEFINITIONS) {
        const store = createStore(example(name))
        if (node(store.document.value, id).kind === kind) continue
        store.execute(changeNodeKind(id, kind, sequentialIds()))
        expectLoadable(store.document.value)
      }
    }
    const notifications = example('notifications')
    expect(previewKindChange(notifications, 'n-broker', 'database').faults).toBe(1)
    expect(previewKindChange(notifications, 'n-broker', 'service').faults).toBe(1)
    expect(previewKindChange(example('flash-sale'), 'n-inventory-db', 'cache').faults).toBe(1)
    // A provider that becomes a CDN is described, not simulated: the worker's call becomes a "uses"
    // relationship and its error-rate fault goes; a provider that becomes a database keeps it.
    expect(previewKindChange(notifications, 'n-sms', 'cdn')).toMatchObject({ converted: 1, faults: 1 })
    expect(previewKindChange(notifications, 'n-sms', 'database')).toMatchObject({ converted: 1, faults: 0 })
  })

  it('gives a new traffic source a traffic profile, and refuses a change to the same kind', () => {
    const store = createStore(example('ecommerce'))
    store.execute(changeNodeKind('n-provider', 'trafficSource', sequentialIds()))
    const active = store.document.value.simulation.scenarios.find(s => s.id === store.document.value.simulation.activeScenarioId)!
    expect(active.traffic.some(t => t.sourceNodeId === 'n-provider')).toBe(true)
    expectLoadable(store.document.value)
    expect(store.execute(changeNodeKind('n-orders', 'service'))).toMatchObject({ ok: false })
  })
})

describe('a described component on the canvas', () => {
  it('shows its chosen technology, or what it is', () => {
    const store = createStore(example('ecommerce'))
    store.execute(changeNodeKind('n-shoppers', 'webApp', sequentialIds()))
    const labels = new Map([['react', 'React 19']])
    expect(describedSubtitle(node(store.document.value, 'n-shoppers'), store.document.value, labels)).toBe('Web app')
    store.execute(setTechnology({ level: 'component', targetId: 'n-shoppers' }, 'language-framework', { choice: 'react' }, sequentialIds('t')))
    expect(describedSubtitle(node(store.document.value, 'n-shoppers'), store.document.value, labels)).toBe('React 19')
  })
})
