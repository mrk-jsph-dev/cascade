import { describe, expect, it } from 'vitest'
import { addNode, moveNodes, updateNode } from '~/studio/commands'
import { COALESCE_WINDOW_MS, MAX_HISTORY } from '~/studio/history'
import { blank, createStore, example } from './helpers'

describe('DocumentStore', () => {
  it('applies commands and undoes and redoes them exactly', () => {
    const store = createStore(blank())
    const initial = store.document.value
    expect(store.execute(addNode('service', { x: 0, y: 0 }, () => 's').command)).toEqual({ ok: true })
    const added = store.document.value
    expect(store.historyState.value).toEqual({ undo: 'Add Service', redo: undefined })
    expect(store.undo()).toBeTruthy()
    expect(store.document.value).toBe(initial)
    expect(store.historyState.value).toEqual({ undo: undefined, redo: 'Add Service' })
    expect(store.redo()).toBeTruthy()
    expect(store.document.value).toBe(added)
  })

  it('rejects a command whose result is not schema-valid and keeps the document', () => {
    const store = createStore(example('ecommerce'))
    const before = store.document.value
    const result = store.execute(updateNode('n-orders', 'Set replicas', n => (n.kind === 'service' ? { ...n, spec: { ...n.spec, replicas: 0 } } : n)))
    expect(result.ok).toBe(false)
    expect(store.document.value).toBe(before)
    expect(store.historyState.value.undo).toBeUndefined()
  })

  it('reports CommandErrors as rejections', () => {
    const store = createStore(blank())
    expect(store.execute(updateNode('missing', 'x', n => n))).toEqual({ ok: false, reason: 'The component no longer exists.' })
  })

  it('coalesces same-key commands inside the window into one undo step', () => {
    let now = 0
    const store = createStore(example('ecommerce'), () => now)
    const setReplicas = (replicas: number) => updateNode('n-orders', 'Change replicas', n => (n.kind === 'service' ? { ...n, spec: { ...n.spec, replicas } } : n), 'replicas')
    const initial = store.document.value
    store.execute(setReplicas(4))
    now += COALESCE_WINDOW_MS - 1
    store.execute(setReplicas(5))
    now += COALESCE_WINDOW_MS + 1
    store.execute(setReplicas(6))
    store.undo()
    const afterFirstUndo = store.document.value.nodes.find(n => n.id === 'n-orders')!
    expect(afterFirstUndo.kind === 'service' && afterFirstUndo.spec.replicas).toBe(5)
    store.undo()
    expect(store.document.value).toBe(initial)
  })

  it('seal() ends coalescing', () => {
    const store = createStore(example('ecommerce'))
    const set = (replicas: number) => updateNode('n-orders', 'Change replicas', n => (n.kind === 'service' ? { ...n, spec: { ...n.spec, replicas } } : n), 'replicas')
    store.execute(set(4))
    store.seal()
    store.execute(set(5))
    store.undo()
    const node = store.document.value.nodes.find(n => n.id === 'n-orders')!
    expect(node.kind === 'service' && node.spec.replicas).toBe(4)
  })

  it('a new command clears the redo stack, and history is bounded', () => {
    const store = createStore(blank())
    store.execute(addNode('cache', { x: 0, y: 0 }, () => 'n').command)
    store.undo()
    store.execute(addNode('cache', { x: 0, y: 0 }, () => 'n').command)
    expect(store.historyState.value.redo).toBeUndefined()
    for (let k = 1; k <= MAX_HISTORY + 5; k++) store.execute(moveNodes([{ nodeId: 'n', x: k, y: 0 }]))
    let undos = 0
    while (store.undo()) undos++
    expect(undos).toBe(MAX_HISTORY)
  })

  it('refuses changes while read-only', () => {
    const store = createStore(blank())
    store.readOnly.value = true
    expect(store.execute(addNode('cache', { x: 0, y: 0 }).command)).toEqual({ ok: false, reason: 'This project is read-only here.' })
  })

  it('notifies onChange for commands, undo and redo', async () => {
    const { loadDocumentSchemaValidator } = await import('@cascade/model')
    const { DocumentStore } = await import('~/studio/documentStore')
    const seen: number[] = []
    const store = new DocumentStore(blank(), { validateSchema: await loadDocumentSchemaValidator(), onChange: doc => seen.push(doc.nodes.length) })
    store.execute(addNode('cache', { x: 0, y: 0 }).command)
    store.undo()
    store.redo()
    expect(seen).toEqual([1, 0, 1])
  })
})
