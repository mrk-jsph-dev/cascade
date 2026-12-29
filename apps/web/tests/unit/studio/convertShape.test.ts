import { describe, expect, it } from 'vitest'
import { convertBoxes } from '~/studio/convertShape'
import { addAnnotation, setAnnotationText } from '~/studio/pageCommands'
import { blank, createStore, expectLoadable } from './helpers'
import { cards, mixedStore, pageOf } from './mixed'
import { setAnnotationColor } from '~/studio/lookCommands'

/** Two labelled boxes joined by an arrow with a text. */
function drawing() {
  const store = createStore(blank())
  const box = (id: string, x: number, text: string) => store.execute(addAnnotation('overview', { shape: 'rectangle', x, y: 0, width: 300, height: 140, text }, () => id).command)
  box('a', 0, 'Checkout')
  box('b', 600, 'Orders')
  store.execute(addAnnotation('overview', { shape: 'arrow', points: [{ x: 300, y: 70 }, { x: 600, y: 70 }], start: { kind: 'shape', id: 'a' }, end: { kind: 'shape', id: 'b' } }, () => 'arrow').command)
  store.execute(setAnnotationText('overview', 'arrow', 'saves'))
  store.execute(setAnnotationColor('overview', 'a', 'violet'))
  return store
}

describe('saying what a box is', () => {
  it('keeps its text, place, size, color and arrows, in one step that undo takes back exactly', () => {
    const store = drawing()
    const before = store.document.value
    const { command, cards: [card] } = convertBoxes(before, cards, 'overview', ['a'], 'service')
    expect(command.label).toBe('Make the box a Service')
    expect(store.execute(command)).toEqual({ ok: true })
    const doc = store.document.value
    expectLoadable(doc)
    expect(doc.nodes).toMatchObject([{ id: card!.id, kind: 'service', name: 'Checkout', color: 'violet' }])
    expect(pageOf(doc).layout.nodes).toEqual([{ nodeId: card!.id, x: 0, y: 0, width: 300, height: 140 }])
    // Its other end is still a plain box, so the arrow stays an arrow.
    expect(pageOf(doc).annotations.map(a => a.id)).toEqual(['b', 'arrow'])
    expect(pageOf(doc).annotations[1]).toMatchObject({ start: card, end: { kind: 'shape', id: 'b' }, text: 'saves' })
    store.undo()
    expect(store.document.value).toBe(before)
  })

  it('gives an arrow its meaning once both ends have a type', () => {
    const store = drawing()
    store.execute(convertBoxes(store.document.value, cards, 'overview', ['a'], 'service').command)
    const { command, joined } = convertBoxes(store.document.value, cards, 'overview', ['b'], 'database')
    store.execute(command)
    const doc = store.document.value
    expect(joined).toBe(1)
    expect(doc.edges).toMatchObject([{ kind: 'persistence' }])
    // The connection has no words of its own, so the arrow's text stays on the page.
    expect(pageOf(doc).annotations).toMatchObject([{ shape: 'text', text: 'saves' }])
    expectLoadable(doc)
  })

  it('makes a cloud service or a stage of a box, and joins it by the same rule as a drawn arrow', () => {
    const { store, ids } = mixedStore()
    store.execute(addAnnotation('overview', { shape: 'ellipse', x: 900, y: 0, width: 200, height: 100, text: 'Secrets' }, () => 'box').command)
    store.execute(addAnnotation('overview', { shape: 'arrow', points: [{ x: 0, y: 0 }, { x: 9, y: 9 }], start: { kind: 'service', id: ids.cloud }, end: { kind: 'shape', id: 'box' } }, () => 'arrow').command)
    store.execute(setAnnotationText('overview', 'arrow', 'reads'))
    const { command, cards: [card] } = convertBoxes(store.document.value, cards, 'overview', ['box'], 'service:azure-key-vault')
    store.execute(command)
    const { services, connections } = store.document.value.design.delivery
    expect(services.at(-1)).toMatchObject({ id: card!.id, name: 'Secrets', mappingId: 'azure-key-vault' })
    expect(connections).toMatchObject([{ from: ids.cloud, to: card!.id, label: 'reads' }])
    expectLoadable(store.document.value)
  })

  it('turns several boxes into the same type at once, and keeps a text too long for a name', () => {
    const store = createStore(blank())
    const long = `Payments ${'and more '.repeat(20)}`.trim()
    for (const [i, text] of [long, '', 'Payments'].entries()) store.execute(addAnnotation('overview', { shape: 'diamond', x: i * 400, y: 0, width: 20, height: 20, text }, () => `b${i}`).command)
    store.execute(convertBoxes(store.document.value, cards, 'overview', ['b0', 'b1', 'b2'], 'webApp').command)
    const doc = store.document.value
    expect(doc.nodes).toHaveLength(3)
    expect(new Set(doc.nodes.map(n => n.slug)).size).toBe(3)
    expect(pageOf(doc).layout.nodes.every(n => n.width === 120 && n.height === 48)).toBe(true)
    expect(pageOf(doc).annotations).toMatchObject([{ shape: 'text', text: long }])
    expectLoadable(doc)
  })
})
