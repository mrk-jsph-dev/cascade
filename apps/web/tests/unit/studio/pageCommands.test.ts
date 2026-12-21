import { MAX_PAGES, type CascadeDocument } from '@cascade/model'
import { describe, expect, it } from 'vitest'
import { addNode, deleteElements, dragNodes, frameGroup, type Command } from '~/studio/commands'
import { layoutOf, NODE_HEIGHT, NODE_WIDTH, pagesShowing } from '~/studio/documentEdits'
import {
  addAnnotation, addPage, deleteAnnotations, deletePage, duplicatePage, hideFromPage, moveAnnotations, movePage, renamePage,
  resizeAnnotation, setAnnotationColor, setGroupLink, setNoteInPlan, setNoteLink, showOnPage,
} from '~/studio/pageCommands'
import { blank, createStore, example, expectLoadable, sequentialIds } from './helpers'

const run = (doc: CascadeDocument, ...commands: Command[]) => commands.reduce((d, c) => c.apply(d), doc)

/** The e-commerce example with a second architecture page showing the orders service. */
function twoPages(): CascadeDocument {
  const doc = example('ecommerce')
  const { command } = addPage('architecture', () => 'p-detail', 'Orders detail')
  return run(doc, command, showOnPage('p-detail', 'n-orders', { x: 0, y: 0 }))
}

describe('pages', () => {
  it('add, rename, duplicate, move and delete, each as one loadable step', () => {
    const doc = twoPages()
    expect(doc.pages.map(p => p.name)).toEqual(['Overview', 'Orders detail'])
    const copy = duplicatePage('p-detail', () => 'p-copy')
    const next = run(doc, renamePage('p-detail', 'Orders'), copy.command, movePage('p-copy', 0))
    expect(next.pages.map(p => p.name)).toEqual(['Orders copy', 'Overview', 'Orders'])
    // A duplicate shows the same components, not copies of them.
    expect(next.nodes).toHaveLength(doc.nodes.length)
    expect(layoutOf(next, 'p-copy').nodes).toEqual(layoutOf(next, 'p-detail').nodes)
    expectLoadable(next)
    const deleted = deletePage('p-copy').apply(next)
    expect(deleted.pages.map(p => p.id)).toEqual(['overview', 'p-detail'])
    expect(deleted.nodes).toEqual(next.nodes)
    expectLoadable(deleted)
  })

  it('refuse to delete the last page or to pass the page limit', () => {
    expect(() => deletePage('overview').apply(blank())).toThrow(/at least one page/)
    let doc = blank()
    for (let i = 1; i < MAX_PAGES; i++) doc = addPage('architecture', () => `p-${i}`).command.apply(doc)
    expect(doc.pages).toHaveLength(MAX_PAGES)
    expect(() => addPage('planning', () => 'p-extra').command.apply(doc)).toThrow(/at most 20 pages/)
    expect(() => duplicatePage('overview', () => 'p-extra').command.apply(doc)).toThrow(/at most 20 pages/)
  })

  it('drop links to a deleted page from notes and groups', () => {
    const doc = twoPages()
    const note = addAnnotation('overview', { shape: 'note', x: 0, y: 600, width: 160, height: 100 }, () => 'a-note')
    const linked = run(doc, note.command, setNoteLink('overview', 'a-note', 'p-detail'), setGroupLink('g-payments', 'p-detail'))
    expect(linked.pages[0]!.annotations[0]!.linkPageId).toBe('p-detail')
    expect(linked.groups[0]!.linkPageId).toBe('p-detail')
    const next = deletePage('p-detail').apply(linked)
    expect(next.pages[0]!.annotations[0]!.linkPageId).toBeUndefined()
    expect(next.groups[0]!.linkPageId).toBeUndefined()
    expectLoadable(next)
  })

  it('remove from page only hides a component; deleting it removes it from every page', () => {
    const doc = twoPages()
    const hidden = hideFromPage('p-detail', ['n-orders']).apply(doc)
    expect(hidden.nodes).toEqual(doc.nodes)
    expect(pagesShowing(hidden, 'n-orders').map(p => p.id)).toEqual(['overview'])
    expectLoadable(hidden)
    const deleted = deleteElements({ nodeIds: ['n-orders'], edgeIds: [] }).apply(doc)
    expect(pagesShowing(deleted, 'n-orders')).toEqual([])
    expect(deleted.pages.every(p => p.layout.nodes.every(n => n.nodeId !== 'n-orders'))).toBe(true)
    expectLoadable(deleted)
  })

  it('show an existing component on another page once, at the given place', () => {
    const doc = twoPages()
    const next = showOnPage('p-detail', 'n-orders-db', { x: 300, y: 0 }).apply(doc)
    expect(layoutOf(next, 'p-detail').nodes).toContainEqual({ nodeId: 'n-orders-db', x: 300, y: 0 })
    expect(() => showOnPage('p-detail', 'n-orders-db', { x: 0, y: 0 }).apply(next)).toThrow(/already shows/)
    expectLoadable(next)
  })

  it('keep components off a planning page', () => {
    const { command } = addPage('planning', () => 'p-plan')
    const doc = command.apply(blank())
    expect(() => addNode('service', { x: 0, y: 0 }, sequentialIds(), 'p-plan').command.apply(doc)).toThrow(/planning page/)
    const note = addAnnotation('p-plan', { shape: 'note', x: 0, y: 0, width: 100, height: 80, text: 'Ideas' }, () => 'a-1')
    expectLoadable(note.command.apply(doc))
  })
})

describe('annotations', () => {
  it('add, style, move, resize and delete shapes in schema order', () => {
    const doc = blank()
    const box = addAnnotation('overview', { shape: 'rectangle', x: 10.4, y: 20.6, width: 2, height: 50 }, () => 'a-box')
    const arrow = addAnnotation('overview', { shape: 'arrow', points: [{ x: 0, y: 0 }, { x: 100, y: 40 }] }, () => 'a-arrow')
    let next = run(doc, box.command, arrow.command, setAnnotationColor('overview', 'a-box', 'blue'))
    expect(next.pages[0]!.annotations[0]).toEqual({ id: 'a-box', shape: 'rectangle', x: 10, y: 21, width: 8, height: 50, text: '', color: 'blue' })
    expect(Object.keys(next.pages[0]!.annotations[0]!)).toEqual(['id', 'shape', 'x', 'y', 'width', 'height', 'text', 'color'])
    next = run(next, moveAnnotations('overview', [{ id: 'a-box', dx: 5, dy: 5 }, { id: 'a-arrow', dx: 10, dy: 0 }]), resizeAnnotation('overview', 'a-box', { x: 0, y: 0, width: 200, height: 100 }))
    expect(next.pages[0]!.annotations[1]!.points).toEqual([{ x: 10, y: 0 }, { x: 110, y: 40 }])
    expect(next.pages[0]!.annotations[0]).toMatchObject({ x: 0, y: 0, width: 200, height: 100 })
    expectLoadable(next)
    expect(deleteAnnotations('overview', ['a-box', 'a-arrow']).apply(next).pages[0]!.annotations).toEqual([])
  })

  it('let only a note join the plan or link to another page, never its own', () => {
    const doc = run(blank(), addPage('architecture', () => 'p-2').command)
    const note = addAnnotation('overview', { shape: 'note', x: 0, y: 0, width: 100, height: 80 }, () => 'a-note')
    const box = addAnnotation('overview', { shape: 'rectangle', x: 0, y: 0, width: 100, height: 80 }, () => 'a-box')
    const next = run(doc, note.command, box.command, setNoteInPlan('overview', 'a-note', true), setNoteLink('overview', 'a-note', 'p-2'))
    expect(next.pages[0]!.annotations[0]).toMatchObject({ includeInPlan: true, linkPageId: 'p-2' })
    expect(() => setNoteInPlan('overview', 'a-box', true).apply(next)).toThrow(/Only a note/)
    expect(() => setNoteLink('overview', 'a-note', 'overview').apply(next)).toThrow(/own page/)
    expectLoadable(next)
  })
})

describe('groups on the canvas', () => {
  it('the frame tool groups the components fully inside the rectangle, in one step', () => {
    const doc = example('ecommerce')
    // Around Order Service and Orders DB (520,240) and (520,420); the cache at (520,60) is outside.
    const { command, groupId } = frameGroup({ x: 500, y: 200, width: NODE_WIDTH + 40, height: 420 + NODE_HEIGHT - 200 + 20 }, undefined, () => 'g-frame')
    const next = command.apply(doc)
    expect(next.nodes.filter(n => n.groupId === groupId).map(n => n.id).sort()).toEqual(['n-orders', 'n-orders-db'])
    expectLoadable(next)
    expect(() => frameGroup({ x: -5000, y: -5000, width: 10, height: 10 }).command.apply(doc)).toThrow(/around the components/)
  })

  it('dragging a component into a group frame joins it, and out of its frame leaves it', () => {
    const doc = example('ecommerce')
    // The payments frame spans x 1040–1600, y -40–220.
    const joined = dragNodes([{ nodeId: 'n-inventory', x: 1100, y: 40 }]).apply(doc)
    expect(joined.nodes.find(n => n.id === 'n-inventory')!.groupId).toBe('g-payments')
    expectLoadable(joined)
    const left = dragNodes([{ nodeId: 'n-provider', x: 1340, y: 700 }]).apply(doc)
    expect(left.nodes.find(n => n.id === 'n-provider')!.groupId).toBeUndefined()
    expectLoadable(left)
    // Moving inside its own frame keeps the membership.
    const inside = dragNodes([{ nodeId: 'n-provider', x: 1300, y: 10 }]).apply(doc)
    expect(inside.nodes.find(n => n.id === 'n-provider')!.groupId).toBe('g-payments')
  })
})

describe('undo across pages', () => {
  it('records the page of each edit so undo and redo can show it', () => {
    const store = createStore(twoPages())
    expect(store.execute(hideFromPage('p-detail', ['n-orders']), { pageId: 'p-detail' }).ok).toBe(true)
    expect(store.execute(setGroupLink('g-payments', 'p-detail'), { pageId: 'overview' }).ok).toBe(true)
    expect(store.undo()).toEqual({ pageId: 'overview' })
    expect(store.undo()).toEqual({ pageId: 'p-detail' })
    expect(store.undo()).toBe(false)
    expect(store.redo()).toEqual({ pageId: 'p-detail' })
  })

  it('refuses a component edit on a planning page without changing the document', () => {
    const doc = addPage('planning', () => 'p-plan').command.apply(blank())
    const store = createStore(doc)
    const result = store.execute(addNode('service', { x: 0, y: 0 }, sequentialIds(), 'p-plan').command)
    expect(result.ok).toBe(false)
    expect(store.document.value).toBe(doc)
  })
})
