import type { CascadeDocument } from '@cascade/model'
import { describe, expect, it } from 'vitest'
import { groupItems } from '~/studio/cards'
import { addNode, renameGroup } from '~/studio/commands'
import { addAnnotation } from '~/studio/pageCommands'
import { clampFontSize, fontStyle, mergeShapeStyle } from '~/studio/styles'
import { blank, createStore, expectLoadable, components } from './helpers'
import { mixedStore } from './mixed'
import { setGroupStyle, setAnnotationColor, setAnnotationStyle, setCardColor, setCardLabelStyle } from '~/studio/lookCommands'

function styled(): ReturnType<typeof createStore> {
  const store = createStore(blank())
  store.execute(addNode('service', { x: 0, y: 0 }, () => 'n-a').command)
  store.execute(addNode('database', { x: 300, y: 0 }, () => 'n-b').command)
  store.execute(addAnnotation('overview', { shape: 'rectangle', x: 600, y: 0, width: 160, height: 72 }, () => 'box').command)
  store.execute(addAnnotation('overview', { shape: 'arrow', points: [{ x: 0, y: 0 }, { x: 10, y: 10 }] }, () => 'arrow').command)
  return store
}

const annotation = (doc: CascadeDocument, id: string) => doc.pages[0]!.annotations.find(a => a.id === id)!

describe('styles', () => {
  it('merge in the schema order and store nothing for the default look', () => {
    expect(Object.keys(mergeShapeStyle({ stroke: 'dashed' }, { bold: true, fill: 'blue' })!)).toEqual(['fill', 'bold', 'stroke'])
    expect(mergeShapeStyle({ bold: true }, { bold: null })).toBeUndefined()
    expect(Object.keys(mergeShapeStyle({ italic: true }, { fontFamily: 'mono', fontSize: 30, fill: 'pink' })!)).toEqual(['fill', 'fontSize', 'fontFamily', 'italic'])
  })

  it('take any whole text size from 8 to 96 pixels, and draw size and typeface inline', () => {
    expect(clampFontSize(17.4)).toBe(17)
    expect(clampFontSize(3)).toBe(8)
    expect(clampFontSize(500)).toBe(96)
    expect(clampFontSize(Number('abc'))).toBeUndefined()
    expect(fontStyle({ fontSize: 20, fontFamily: 'serif' }, 1.3)).toEqual({ fontSize: '20px', lineHeight: 1.3, fontFamily: 'var(--font-serif)' })
    expect(fontStyle({})).toEqual({})
  })

  it('apply to several annotations as one undo step, with arrowheads only on arrows', () => {
    const store = styled()
    store.execute(setAnnotationStyle('overview', ['box', 'arrow'], { strokeWidth: 'thick', arrowheads: 'both', fontSize: 18 }))
    const doc = store.document.value
    expectLoadable(doc)
    expect(annotation(doc, 'box').style).toEqual({ fontSize: 18, strokeWidth: 'thick' })
    expect(annotation(doc, 'arrow').style).toEqual({ fontSize: 18, strokeWidth: 'thick', arrowheads: 'both' })
    store.undo()
    expect(annotation(store.document.value, 'box').style).toBeUndefined()
  })

  it('survive color changes and keep annotation and node properties in schema order', () => {
    const store = styled()
    store.execute(setAnnotationStyle('overview', ['box'], { bold: true }))
    store.execute(setAnnotationColor('overview', 'box', 'teal'))
    expect(Object.keys(annotation(store.document.value, 'box'))).toEqual(['id', 'shape', 'x', 'y', 'width', 'height', 'text', 'color', 'style'])
    store.execute(setCardLabelStyle(components(['n-a', 'n-b']), { italic: true, fontFamily: 'serif', fontSize: 22 }))
    store.execute(setCardColor(components(['n-a']), 'violet'))
    const node = store.document.value.nodes.find(n => n.id === 'n-a')!
    expect(node.style).toEqual({ fontSize: 22, fontFamily: 'serif', italic: true })
    expect(Object.keys(node.style!)).toEqual(['fontSize', 'fontFamily', 'italic'])
    expect(Object.keys(node).slice(0, 6)).toEqual(['kind', 'id', 'name', 'slug', 'color', 'style'])
    expectLoadable(store.document.value)
  })

  it('fit services and stages like components, in one step, and go back to the default', () => {
    const { store, ids } = mixedStore()
    const cards = [
      { kind: 'component' as const, id: ids.service },
      { kind: 'service' as const, id: ids.cloud },
      { kind: 'stage' as const, id: ids.deploy },
    ]
    const design = JSON.stringify(store.document.value.design)
    const drawn = () => {
      const doc = store.document.value
      return [doc.nodes[0]!, doc.design.delivery.services[0]!, doc.design.delivery.pipeline.stages[0]!].map(({ color, style }) => ({ color, style }))
    }
    const before = drawn()
    store.execute(setCardColor(cards, 'pink'))
    store.execute(setCardLabelStyle(cards, { italic: true }))
    expect(drawn()).toEqual(Array.from({ length: 3 }, () => ({ color: 'pink', style: { italic: true } })))
    expectLoadable(store.document.value)
    store.execute(setCardLabelStyle(cards, { italic: null }))
    store.execute(setCardColor(cards, undefined))
    expect(drawn()).toEqual(before)
    expect(JSON.stringify(store.document.value.design)).toBe(design)
  })

  it('style a group without arrowheads and keep the style through a rename', () => {
    const store = styled()
    const { command, groupId } = groupItems(components(['n-a', 'n-b']), undefined, () => 'g-1')
    store.execute(command)
    store.execute(setGroupStyle(groupId, { fill: 'green', stroke: 'dotted', arrowheads: 'both' }))
    store.execute(renameGroup(groupId, 'Core'))
    const group = store.document.value.groups[0]!
    expect(group).toEqual({ id: 'g-1', name: 'Core', style: { fill: 'green', stroke: 'dotted' } })
    expectLoadable(store.document.value)
  })
})
