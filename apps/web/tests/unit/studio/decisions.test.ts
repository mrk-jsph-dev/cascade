import { describe, expect, it } from 'vitest'
import { deleteElements } from '~/studio/commands'
import {
  addDecision, decisionErrors, MAX_DECISIONS, recordNumber, relatedOptions, removeDecision, supersedeDecision, updateDecision, type DecisionInput,
} from '~/studio/decisions'
import { assessReadiness } from '~/studio/readiness'
import { createStore, example, expectLoadable } from './helpers'

const INPUT: DecisionInput = { title: ' Use an outbox ', statement: 'Events are stored with the order.\nThen published.', rationale: '', status: 'accepted', relatedIds: ['n-orders'] }

function storeWith(...ids: string[]) {
  const store = createStore(example('ecommerce'))
  const start = store.document.value.design.decisions.length
  for (const id of ids) expect(store.execute(addDecision({ ...INPUT, title: id }, () => id).command)).toEqual({ ok: true })
  return { store, start, decisions: () => store.document.value.design.decisions.slice(start) }
}

describe('decision commands', () => {
  it('adds a trimmed, loadable decision last, in one undo step', () => {
    const store = createStore(example('ecommerce'))
    const before = store.document.value
    expect(store.execute(addDecision(INPUT, () => 'd-1').command)).toEqual({ ok: true })
    expectLoadable(store.document.value)
    expect(store.document.value.design.decisions.at(-1)).toEqual({ ...INPUT, id: 'd-1', title: 'Use an outbox' })
    store.undo()
    expect(store.document.value).toBe(before)
  })

  it('edits and supersedes in place, keeping the id and the order', () => {
    const { store, decisions } = storeWith('d-1', 'd-2', 'd-3')
    store.execute(updateDecision('d-2', { ...INPUT, title: 'Changed', status: 'proposed' }))
    store.execute(supersedeDecision('d-1'))
    expect(decisions().map(d => [d.id, d.title, d.status])).toEqual([['d-1', 'd-1', 'superseded'], ['d-2', 'Changed', 'proposed'], ['d-3', 'd-3', 'accepted']])
  })

  it('deletes a decision together with the links to it', () => {
    const { store, decisions } = storeWith('d-1', 'd-2')
    store.execute(updateDecision('d-2', { ...INPUT, relatedIds: ['d-1', 'n-orders'] }))
    store.execute(removeDecision('d-1'))
    expect(decisions()).toHaveLength(1)
    expect(decisions()[0]!.relatedIds).toEqual(['n-orders'])
    expectLoadable(store.document.value)
  })

  it('drops a link when the linked component is deleted', () => {
    const { store, decisions } = storeWith('d-1')
    store.execute(deleteElements({ nodeIds: ['n-orders'], edgeIds: [] }))
    expect(decisions()[0]!.relatedIds).toEqual([])
    expectLoadable(store.document.value)
  })

  it('refuses a missing decision and one past the limit', () => {
    const { store, start } = storeWith()
    expect(store.execute(removeDecision('nope'))).toEqual({ ok: false, reason: 'The decision no longer exists.' })
    for (let i = start; i < MAX_DECISIONS; i++) store.execute(addDecision(INPUT, () => `d-${i}`).command)
    expect(store.document.value.design.decisions).toHaveLength(MAX_DECISIONS)
    expect(store.execute(addDecision(INPUT, () => 'd-more').command)).toEqual({ ok: false, reason: 'A project can have at most 100 decisions.' })
  })

  it('does not change readiness, whatever the status', () => {
    const before = assessReadiness(example('ecommerce'), [])
    for (const status of ['proposed', 'accepted', 'superseded'] as const) {
      const store = createStore(example('ecommerce'))
      store.execute(addDecision({ ...INPUT, status }).command)
      expect(assessReadiness(store.document.value, [])).toEqual(before)
    }
  })
})

describe('decision form helpers', () => {
  it('says what to correct, by field', () => {
    expect(decisionErrors(INPUT)).toEqual({})
    expect(decisionErrors({ title: ' ', statement: ' ', rationale: 'x'.repeat(2001) })).toEqual({
      title: 'Enter a name.', statement: 'Say what was decided.', rationale: 'Use at most 2000 characters.',
    })
    expect(decisionErrors({ ...INPUT, title: 'x'.repeat(81) }).title).toBe('Use at most 80 characters.')
  })

  it('numbers records as the plan does', () => {
    expect([0, 9, 99].map(recordNumber)).toEqual(['0001', '0010', '0100'])
  })

  it('offers every linkable part once, but not the decision itself', () => {
    const { store } = storeWith('d-1', 'd-2')
    const doc = store.document.value
    const values = relatedOptions(doc, 'd-1').map(o => o.value)
    expect(new Set(values).size).toBe(values.length)
    expect(values).toEqual(expect.arrayContaining([...doc.nodes.map(n => n.id), ...doc.edges.map(e => e.id), 'd-2']))
    expect(values).not.toContain('d-1')
  })
})
