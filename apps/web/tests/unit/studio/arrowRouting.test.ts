import type { CascadeDocument } from '@cascade/model'
import { describe, expect, it } from 'vitest'
import { deleteItems, dragCards, groupItems, hideCards, moveGroup } from '~/studio/cards'
import { routeArrows, routePoints, sidePoint, type TargetBox } from '~/studio/arrowRouting'
import { addNode } from '~/studio/commands'
import { layoutOf, NODE_HEIGHT, NODE_WIDTH } from '~/studio/documentEdits'
import { addAnnotation, moveAnnotations, moveArrowEnd } from '~/studio/pageCommands'
import { blank, createStore, expectLoadable, components } from './helpers'
import { resizeAnnotation, setArrowEnd } from '~/studio/drawingCommands'

const box = (outline: TargetBox['outline']): TargetBox => ({ x: 0, y: 0, width: 200, height: 100, outline })

describe('sidePoint', () => {
  it('is the middle of each side, which lies on every outline', () => {
    for (const outline of ['rectangle', 'ellipse', 'diamond'] as const) {
      expect([sidePoint(box(outline), 'left'), sidePoint(box(outline), 'right'), sidePoint(box(outline), 'top'), sidePoint(box(outline), 'bottom')])
        .toEqual([{ x: 0, y: 50 }, { x: 200, y: 50 }, { x: 100, y: 0 }, { x: 100, y: 100 }])
    }
  })
})

describe('routePoints', () => {
  const right: TargetBox = { x: 400, y: 0, width: 200, height: 100, outline: 'ellipse' }
  const lowRight: TargetBox = { x: 400, y: 120, width: 200, height: 100, outline: 'rectangle' }
  const below: TargetBox = { x: 40, y: 400, width: 200, height: 100, outline: 'diamond' }

  it('joins facing sides with no gap, straight when they line up', () => {
    expect(routePoints([{ x: 0, y: 0 }, { x: 0, y: 0 }], box('rectangle'), right)).toEqual([{ x: 200, y: 50 }, { x: 400, y: 50 }])
  })

  it('bends twice, halfway across, when the sides do not line up, as a connection does', () => {
    expect(routePoints([{ x: 0, y: 0 }, { x: 0, y: 0 }], box('rectangle'), lowRight)).toEqual([{ x: 200, y: 50 }, { x: 300, y: 50 }, { x: 300, y: 170 }, { x: 400, y: 170 }])
    // Mostly below: bottom side to top side, bending halfway down.
    expect(routePoints([{ x: 0, y: 0 }, { x: 0, y: 0 }], box('rectangle'), below)).toEqual([{ x: 100, y: 100 }, { x: 100, y: 250 }, { x: 140, y: 250 }, { x: 140, y: 400 }])
  })

  it('routes an arrow attached at one end to its free end with one bend', () => {
    expect(routePoints([{ x: 0, y: 0 }, { x: 500, y: 300 }], box('rectangle'))).toEqual([{ x: 200, y: 50 }, { x: 500, y: 50 }, { x: 500, y: 300 }])
    expect(routePoints([{ x: 500, y: 300 }, { x: 0, y: 0 }], undefined, box('rectangle'))).toEqual([{ x: 500, y: 300 }, { x: 500, y: 50 }, { x: 200, y: 50 }])
  })

  it('draws ends that nearly line up as one straight line, so the head never follows a tiny bend', () => {
    const diamond = box('diamond')
    expect(routePoints([{ x: 205, y: 52 }, { x: 500, y: 56 }], diamond)).toEqual([{ x: 200, y: 50 }, { x: 500, y: 50 }])
    expect(routePoints([{ x: 110, y: 400 }, { x: 100, y: 105 }], undefined, diamond)).toEqual([{ x: 100, y: 400 }, { x: 100, y: 100 }])
    // Two straight sides meet halfway; a pointed or round one is met at its tip.
    const lower: TargetBox = { x: 400, y: 10, width: 200, height: 100, outline: 'rectangle' }
    expect(routePoints([{ x: 0, y: 0 }, { x: 0, y: 0 }], box('rectangle'), lower)).toEqual([{ x: 200, y: 55 }, { x: 400, y: 55 }])
    expect(routePoints([{ x: 0, y: 0 }, { x: 0, y: 0 }], diamond, lower)).toEqual([{ x: 200, y: 50 }, { x: 400, y: 50 }])
    expect(routePoints([{ x: 0, y: 0 }, { x: 0, y: 0 }], diamond, { ...lower, outline: 'ellipse' })).toEqual([{ x: 200, y: 50 }, { x: 400, y: 60 }])
  })

  it('leaves a wide box on the side the free end lies beyond, never back over the box', () => {
    expect(routePoints([{ x: 0, y: 0 }, { x: 190, y: 130 }], box('rectangle'))).toEqual([{ x: 100, y: 100 }, { x: 100, y: 130 }, { x: 190, y: 130 }])
  })

  it('keeps an unattached arrow as drawn', () => {
    expect(routePoints([{ x: 0, y: 0 }, { x: 300, y: 300 }, { x: 10, y: 0 }])).toEqual([{ x: 0, y: 0 }, { x: 300, y: 300 }, { x: 10, y: 0 }])
  })
})

/** A blank design with a component at (0, 0) and a rectangle to its right, joined by an arrow. */
function joined(): CascadeDocument {
  const store = createStore(blank())
  store.execute(addNode('service', { x: 0, y: 0 }, () => 'n-a').command)
  store.execute(addAnnotation('overview', { shape: 'rectangle', x: 600, y: 0, width: 160, height: 72 }, () => 'box').command)
  store.execute(addAnnotation('overview', { shape: 'arrow', points: [{ x: 0, y: 0 }, { x: 10, y: 10 }], start: { kind: 'component', id: 'n-a' }, end: { kind: 'shape', id: 'box' } }, () => 'arrow').command)
  return store.document.value
}

const arrow = (doc: CascadeDocument) => doc.pages[0]!.annotations.find(a => a.id === 'arrow')!

describe('attached arrows in the store', () => {
  it('route as they are drawn, and follow a target that moves or grows, in the same undo step', () => {
    const doc = joined()
    expectLoadable(doc)
    expect(arrow(doc).points).toEqual([{ x: NODE_WIDTH, y: NODE_HEIGHT / 2 }, { x: 600, y: 36 }])

    const store = createStore(doc)
    store.execute(dragCards([{ kind: 'component', id: 'n-a', x: 0, y: 200 }]))
    // The component now sits below-left; the end leaves its outline towards the box's centre.
    const moved = arrow(store.document.value).points!
    expect(moved[1]).not.toEqual(arrow(doc).points![1])
    expectLoadable(store.document.value)
    store.undo()
    expect(arrow(store.document.value).points).toEqual(arrow(doc).points)

    store.execute(resizeAnnotation('overview', 'box', { x: 700, y: 0, width: 160, height: 72 }))
    expect(arrow(store.document.value).points!.at(-1)).toEqual({ x: 700, y: 36 })
  })

  it('free an end whose target is deleted or taken off the page, keeping where it was', () => {
    const doc = joined()
    const store = createStore(doc)
    store.execute(deleteItems({ annotationIds: ['box'] }, 'overview'))
    expect(arrow(store.document.value).end).toBeUndefined()
    expect(arrow(store.document.value).points![1]).toEqual(arrow(doc).points![1])
    store.execute(hideCards(components(['n-a']), 'overview'))
    expect(arrow(store.document.value).start).toBeUndefined()
    expectLoadable(store.document.value)
  })

  it('let go of ends when the arrow alone is dragged, but not when its targets move with it', () => {
    const alone = moveAnnotations('overview', [{ id: 'arrow', dx: 0, dy: 300 }]).apply(joined())
    expect(arrow(alone)).toMatchObject({ points: [{ y: 336 }, { y: 336 }] })
    expect(arrow(alone).start).toBeUndefined()
    expect(arrow(alone).end).toBeUndefined()
    // A nudge is not a drag: the arrow stays where it was, and stays attached.
    const store = createStore(joined())
    store.execute(moveAnnotations('overview', [{ id: 'arrow', dx: 3, dy: 8 }]))
    expect(arrow(store.document.value)).toEqual(arrow(joined()))
    const together = moveAnnotations('overview', [{ id: 'arrow', dx: 0, dy: 300 }, { id: 'box', dx: 0, dy: 300 }], components(['n-a'])).apply(joined())
    expect(arrow(together).start).toEqual({ kind: 'component', id: 'n-a' })
    expect(arrow(together).end).toEqual({ kind: 'shape', id: 'box' })
  })

  it('attach, detach and re-aim one end, refusing a target off the page or the other end’s target', () => {
    const store = createStore(joined())
    expect(store.execute(setArrowEnd('overview', 'arrow', 'end', undefined))).toEqual({ ok: true })
    expect(arrow(store.document.value).end).toBeUndefined()
    store.execute(moveArrowEnd('overview', 'arrow', 'end', { x: 900, y: 500 }, undefined))
    // Attached at its start only, the arrow runs out of the component's right side and bends once to the free end.
    expect(arrow(store.document.value).points).toEqual([{ x: NODE_WIDTH, y: NODE_HEIGHT / 2 }, { x: 900, y: 36 }, { x: 900, y: 500 }])
    store.execute(moveArrowEnd('overview', 'arrow', 'end', { x: 650, y: 30 }, { kind: 'shape', id: 'box' }))
    expect(arrow(store.document.value).end).toEqual({ kind: 'shape', id: 'box' })
    expect(arrow(store.document.value).points!.at(-1)).toEqual({ x: 600, y: 36 })
    expect(store.execute(setArrowEnd('overview', 'arrow', 'end', { kind: 'component', id: 'n-a' }))).toEqual({ ok: false, reason: 'An arrow cannot start and end on the same shape.' })
    expect(store.execute(setArrowEnd('overview', 'arrow', 'end', { kind: 'shape', id: 'gone' }))).toEqual({ ok: false, reason: 'An arrow attaches to a card or a shape on its page.' })
  })

  it('keep the schema property order, so documents stay canonical', () => {
    expect(Object.keys(arrow(joined()))).toEqual(['id', 'shape', 'points', 'start', 'end', 'text'])
  })

  it('routing returns the same document when nothing moves', () => {
    const doc = joined()
    expect(routeArrows(doc)).toBe(doc)
  })
})

describe('moveGroup', () => {
  it('moves every member on the page by the offset as one step, keeping membership, and carries attached arrows', () => {
    const store = createStore(blank())
    store.execute(addNode('service', { x: 0, y: 0 }, () => 'n-a').command)
    store.execute(addNode('service', { x: 400, y: 0 }, () => 'n-b').command)
    const { command, groupId } = groupItems(components(['n-a', 'n-b']), undefined, () => 'g-1')
    store.execute(command)
    store.execute(addAnnotation('overview', { shape: 'arrow', points: [{ x: 0, y: 0 }, { x: 0, y: 400 }], start: { kind: 'component', id: 'n-b' } }, () => 'arrow').command)
    const before = arrow(store.document.value).points![0]!
    store.execute(moveGroup(groupId, 50, 120))
    const doc = store.document.value
    expect(layoutOf(doc).nodes.map(p => [p.nodeId, p.x, p.y])).toEqual([['n-a', 50, 120], ['n-b', 450, 120]])
    expect(doc.nodes.every(n => n.groupId === 'g-1')).toBe(true)
    // The free end stays put, so the aim shifts a little: the attached end moves about as far.
    expect(Math.abs(arrow(doc).points![0]!.y - (before.y + 120))).toBeLessThanOrEqual(2)
    expectLoadable(doc)
    store.undo()
    expect(layoutOf(store.document.value).nodes.map(p => [p.x, p.y])).toEqual([[0, 0], [400, 0]])
  })
})
