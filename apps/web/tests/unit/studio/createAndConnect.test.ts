import { MAX_NODES, type CascadeDocument, type NodeKind } from '@cascade/model'
import { describe, expect, it } from 'vitest'
import { addNode } from '~/studio/commands'
import { addAndConnect, createOutcome } from '~/studio/createAndConnect'
import { blank, createStore, expectLoadable, sequentialIds } from './helpers'

/** A blank document with one component of `kind`, id "src". */
function withSource(kind: NodeKind): CascadeDocument {
  return addNode(kind, { x: 0, y: 0 }, () => 'src').command.apply(blank())
}

describe('createOutcome', () => {
  it('labels a typed connection in the drawn direction, a flipped one and a draft', () => {
    expect(createOutcome(withSource('service'), 'src', 'database')).toEqual({ action: 'connect', label: 'Connects as SQL' })
    expect(createOutcome(withSource('database'), 'src', 'service')).toEqual({ action: 'flip', label: 'Connects in the other direction (SQL)' })
    expect(createOutcome(withSource('database'), 'src', 'cache')).toEqual({ action: 'draft', label: 'Draft: meaning not chosen' })
  })

  it('refuses when the design already has the most components allowed', () => {
    let doc = withSource('service')
    while (doc.nodes.length < MAX_NODES) doc = addNode('service', { x: doc.nodes.length * 300, y: 0 }).command.apply(doc)
    expect(createOutcome(doc, 'src', 'database')).toEqual({ action: 'refuse', label: `A design can have at most ${MAX_NODES} components.` })
    const { command } = addAndConnect('database', { x: 0, y: 200 }, 'src')
    const store = createStore(doc)
    expect(store.execute(command).ok).toBe(false)
    expect(store.document.value.nodes).toHaveLength(MAX_NODES)
  })
})

describe('addAndConnect', () => {
  it('adds and connects in the allowed direction as one undo step', () => {
    const store = createStore(withSource('database'))
    const { command, nodeId } = addAndConnect('service', { x: 0, y: 200 }, 'src', sequentialIds())
    expect(store.execute(command).ok).toBe(true)
    const doc = store.document.value
    expectLoadable(doc)
    expect(doc.nodes.map(node => node.id)).toEqual(['src', nodeId])
    expect(doc.edges).toHaveLength(1)
    expect(doc.edges[0]).toMatchObject({ kind: 'persistence', source: { nodeId }, target: { nodeId: 'src' } })
    store.undo()
    expect(store.document.value.nodes.map(node => node.id)).toEqual(['src'])
    expect(store.document.value.edges).toHaveLength(0)
  })

  it('creates a draft when no kind connects the pair, and redo recreates the same ids', () => {
    const store = createStore(withSource('database'))
    const { command } = addAndConnect('cache', { x: 0, y: 200 }, 'src', sequentialIds())
    store.execute(command)
    const first = store.document.value
    expect(first.edges[0]).toMatchObject({ kind: 'draft', source: { nodeId: 'src' } })
    store.undo()
    store.redo()
    expect(store.document.value.nodes.map(node => node.id)).toEqual(first.nodes.map(node => node.id))
    expect(store.document.value.edges.map(edge => edge.id)).toEqual(first.edges.map(edge => edge.id))
  })
})
