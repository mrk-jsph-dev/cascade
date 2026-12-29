import type { ArrowEnd, CascadeDocument } from '@cascade/model'
import { describe, expect, it } from 'vitest'
import { WHOLE_PAGE } from '~/studio/cardIds'
import { groupItems, itemsInGroup, moveGroup, placesOn } from '~/studio/cards'
import { copyItems, pasteItems, pieceText, readPiece } from '~/studio/clipboard'
import { canvasCards } from '~/studio/canvasCards'
import * as folding from '~/studio/folding'
import { addAnnotation } from '~/studio/pageCommands'
import { blank, components, createStore, example, expectLoadable, sequentialIds } from './helpers'
import { cards, pageOf } from './mixed'

const PROVENANCE = { app: '0.1.0', engine: '0.1.0' }
const none = { nodeIds: [], edgeIds: [] }
const PAYMENTS = 'g-payments'

const { closedOn, closeGroup, openGroup } = folding
const board = canvasCards({ folding })
const shown = (doc: CascadeDocument) => board.project({ doc, issues: [], validated: false, editable: true, previousNodes: new Map(), previousEdges: new Map() })

/** The shop with Payments closed. */
function shop() {
  const store = createStore(example('ecommerce'))
  const page = store.document.value.pages[0]!.id
  const run = (command: Parameters<typeof store.execute>[0]) => expect(store.execute(command)).toEqual({ ok: true })
  return { store, page, run, close: (id = PAYMENTS) => run(closeGroup(id, page)), open: (id = PAYMENTS) => run(openGroup(id, page)) }
}

describe('a group as one card', () => {
  it('stands for its parts, in the middle of where they are', () => {
    const { store, close } = shop()
    close()
    const doc = store.document.value
    expect(closedOn(doc, doc.pages[0])).toMatchObject([{ id: `group:${PAYMENTS}`, name: 'Payments', subtitle: '3 parts', box: { x: 1210, y: 50, width: 240, height: 72 } }])
    const { nodes } = shown(doc)
    expect(nodes.filter(n => n.type === 'arch')).toHaveLength(9)
    expect(nodes.filter(n => n.type === 'archGroup')).toHaveLength(0)
    expectLoadable(doc)
  })

  it('changes nothing about the design, and opening it brings back the same page', () => {
    const { store, close, open } = shop()
    const before = store.document.value
    close()
    expect({ ...store.document.value, pages: [] }).toEqual({ ...before, pages: [], updatedAt: store.document.value.updatedAt })
    open()
    expect(store.document.value.pages).toEqual(before.pages)
  })

  it('takes the lines from outside, and makes several between the same two cards one', () => {
    const { store, page, run, close } = shop()
    const { command, groupId } = groupItems(components(['n-orders', 'n-broker']), page, sequentialIds('g'))
    run(command)
    close()
    // Consume to Payment Service, and publish back from it.
    expect(shown(store.document.value).edges.filter(e => [e.source, e.target].includes(`group:${PAYMENTS}`)).map(e => [e.source, e.target])).toEqual([['n-broker', `group:${PAYMENTS}`], [`group:${PAYMENTS}`, 'n-broker']])
    close(groupId)
    const { edges } = shown(store.document.value)
    expect(edges.every(e => e.source !== e.target)).toBe(true)
    // The database and the cache are still two cards; the gateway has one line.
    expect(edges.filter(e => e.source === `group:${groupId}`).map(e => e.target).sort()).toEqual([`group:${PAYMENTS}`, 'n-inventory', 'n-orders-cache', 'n-orders-db'])

    const joined = createStore(example('ecommerce'))
    const both = groupItems(components(['n-orders-db', 'n-orders-cache']), page, sequentialIds('d'))
    joined.execute(both.command)
    joined.execute(closeGroup(both.groupId, page))
    expect(shown(joined.document.value).edges.filter(e => e.target === `group:${both.groupId}`)).toMatchObject([{ source: 'n-orders', selectable: false, data: { label: '2 connections' } }])
  })

  it('holds the whole page, with its groups, under the name of the project', () => {
    const { store, close, open } = shop()
    close(WHOLE_PAGE)
    const doc = store.document.value
    expect(closedOn(doc, doc.pages[0])).toMatchObject([{ id: `group:${WHOLE_PAGE}`, name: 'E-commerce Platform', subtitle: '12 parts' }])
    expect(shown(doc)).toMatchObject({ nodes: [{ type: 'closedGroup' }], edges: [] })
    expectLoadable(doc)
    open(WHOLE_PAGE)
    expect(doc.pages[0]!.layout.groups).toEqual(store.document.value.pages[0]!.layout.groups)
  })

  it('moves what came to lie in the way when it opens', () => {
    const { store, page, run, close, open } = shop()
    close()
    run(addAnnotation(page, { shape: 'rectangle', x: 1060, y: 0, width: 100, height: 60, text: 'New' }, () => 'new').command)
    open()
    const { layout, annotations } = store.document.value.pages[0]!
    const frame = layout.groups[0]!
    const box = annotations[0]!
    const apart = box.x! >= frame.x + frame.width || box.x! + box.width! <= frame.x || box.y! >= frame.y + frame.height || box.y! + box.height! <= frame.y
    expect(apart).toBe(true)
  })
})

describe('an arrow to a whole group', () => {
  const group = (id: string): ArrowEnd => ({ kind: 'group', id })
  function joined() {
    const at = shop()
    const { command, groupId } = groupItems(components(['n-inventory', 'n-inventory-db']), at.page, sequentialIds('stock'))
    at.run(command)
    const doc = at.store.document.value
    const result = cards.connect(doc, pageOf(doc), group(PAYMENTS), group(groupId))
    if (result.action !== 'connect') throw new Error(result.action)
    at.run(result.command)
    return { ...at, stock: groupId, arrow: () => at.store.document.value.pages[0]!.annotations.at(-1)! }
  }
  const edgeOf = (box: { x: number, y: number, width: number, height: number }, p: { x: number, y: number }) =>
    (p.x === box.x || p.x === box.x + box.width) !== (p.y === box.y || p.y === box.y + box.height)

  it('ends at its frame while it is open and at its card while it is closed', () => {
    const { store, page, close, open, arrow, stock } = joined()
    expect(arrow()).toMatchObject({ shape: 'arrow', start: group(PAYMENTS), end: group(stock) })
    const frame = (id: string) => store.document.value.pages[0]!.layout.groups.find(g => g.groupId === id)!
    expect(edgeOf(frame(PAYMENTS), arrow().points![0]!)).toBe(true)
    const open1 = arrow().points
    close()
    const [card] = closedOn(store.document.value, store.document.value.pages[0])
    expect(edgeOf(card!.box, arrow().points![0]!)).toBe(true)
    expect(edgeOf(frame(stock), arrow().points!.at(-1)!)).toBe(true)
    open()
    expect(arrow().points).toEqual(open1)
    store.execute(moveGroup(stock, 200, 100, page))
    expect(edgeOf(frame(stock), arrow().points!.at(-1)!)).toBe(true)
    expectLoadable(store.document.value)
  })

  it('is not drawn between a group and something inside it', () => {
    const { store } = shop()
    const doc = store.document.value
    expect(cards.connect(doc, pageOf(doc), group(PAYMENTS), { kind: 'component', id: 'n-payments' }).action).toBe('none')
  })

  it('lets go when the group ends', () => {
    const { store, arrow, stock } = joined()
    expect(itemsInGroup(store.document.value, store.document.value.pages[0], stock)).not.toEqual([])
    store.execute({ label: 'x', apply: doc => ({ ...doc, groups: doc.groups.filter(g => g.id !== stock), nodes: doc.nodes.map(({ groupId, ...n }) => (groupId === stock || groupId === undefined ? n : { ...n, groupId })) as typeof doc.nodes, pages: doc.pages.map(p => ({ ...p, layout: { ...p.layout, groups: p.layout.groups.filter(g => g.groupId !== stock) } })) }) })
    expect(itemsInGroup(store.document.value, store.document.value.pages[0], stock)).toEqual([])
    expect(arrow().end === undefined || arrow().end!.id !== stock).toBe(true)
    expectLoadable(store.document.value)
  })
})

describe('copying a closed design', () => {
  it('makes one closed group of it in another project, which can be joined to what is there', async () => {
    const { store, close } = shop()
    close(WHOLE_PAGE)
    const doc = store.document.value
    const read = (await readPiece(pieceText(copyItems(doc, { ...none, groupId: WHOLE_PAGE }, 'overview')!, PROVENANCE)))!
    const target = createStore(blank())
    const page = target.document.value.pages[0]!.id
    const ids = sequentialIds('new')
    for (const dy of [0, 900]) expect(target.execute(pasteItems(read, page, { dx: 0, dy }, 'Paste', ids).command)).toEqual({ ok: true })
    const after = target.document.value
    expectLoadable(after)
    expect(after.groups).toHaveLength(2)
    expect(after.pages[0]!.layout.groups.every(g => g.collapsed)).toBe(true)
    expect(after.nodes).toHaveLength(2 * doc.nodes.length)
    expect(after.edges).toHaveLength(2 * doc.edges.length)
    expect(after.contracts.length).toBeGreaterThanOrEqual(doc.contracts.length)
    expect(shown(after).nodes.map(n => n.type)).toEqual(['closedGroup', 'closedGroup'])
    const [a, b] = after.groups.map(g => ({ kind: 'group' as const, id: g.id }))
    expect(cards.connect(after, pageOf(after), a!, b!).action).toBe('connect')
    // The design it came from is as it was.
    expect(store.document.value.groups).toEqual(example('ecommerce').groups)
    expect(placesOn(after.pages[0]!)).toHaveLength(2 * doc.nodes.length)
  })

  it('takes along contracts that only other contracts refer to', () => {
    const doc = example('ecommerce')
    const nested = doc.contracts.flatMap(c => c.fields.map(f => f.refContractId)).find(Boolean)!
    const piece = copyItems(doc, { ...none, nodeIds: doc.nodes.map(n => n.id) }, 'overview')!
    const after = pasteItems(piece, blank().pages[0]!.id, { dx: 0, dy: 0 }, 'Paste', sequentialIds('n')).command.apply(blank())
    expectLoadable(after)
    expect(after.contracts.map(c => c.name)).toContain(doc.contracts.find(c => c.id === nested)!.name)
  })
})
