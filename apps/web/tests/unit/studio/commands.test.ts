import type { CascadeDocument } from '@cascade/model'
import { describe, expect, it } from 'vitest'
import { deleteItems, dragCards, fitGroup, frameItems, groupItems, moveCards, moveGroup, moveTogether, nextFreePosition, resizeGroup, ungroup } from '~/studio/cards'
import { addMessageHandler, addNode, connect, reconnect, renameNode, type Command } from '~/studio/commands'
import { arrangeItems } from '~/studio/arrange'
import { NODE_HEIGHT, NODE_WIDTH, roomOf, slugify, toIdentifier, uniqueName, uniqueSlug } from '~/studio/documentEdits'
import { addAnnotation, moveAnnotations } from '~/studio/pageCommands'
import { blank, createStore, example, expectLoadable, sequentialIds, components } from './helpers'
import { addChannel, addContract, addOperation, contractUsages, deleteChannel, deleteContract, deleteOperation } from '~/studio/behaviorCommands'

const run = (doc: CascadeDocument, ...commands: Command[]) => commands.reduce((d, c) => c.apply(d), doc)

describe('naming helpers', () => {
  it('derive slugs and identifiers from display names', () => {
    expect(slugify('Order Service')).toBe('order-service')
    expect(slugify('  42 Things!! ')).toBe('c-42-things')
    expect(slugify('')).toBe('component')
    expect(toIdentifier('place order', 'Op')).toBe('PlaceOrder')
    expect(toIdentifier('123', 'Op')).toBe('Op')
  })

  it('make names unique with the right separator', () => {
    expect(uniqueName('Service', ['Service', 'Service 2'])).toBe('Service 3')
    expect(uniqueName('Operation', ['Operation', 'Operation2'], '')).toBe('Operation3')
    expect(uniqueSlug('a'.repeat(40), ['a'.repeat(40)])).toBe(`${'a'.repeat(38)}-2`)
  })
})

describe('addNode', () => {
  it('adds a schema-valid node with a unique name, slug and position', () => {
    const ids = sequentialIds()
    const first = addNode('service', { x: 10.4, y: 20.6 }, ids)
    const second = addNode('service', { x: 300, y: 0 }, ids)
    const doc = run(blank(), first.command, second.command)
    expect(doc.nodes.map(n => [n.name, n.slug])).toEqual([['Service', 'service'], ['Service 2', 'service-2']])
    expect(doc.pages[0]!.layout.nodes[0]).toEqual({ nodeId: first.nodeId, x: 10, y: 21 })
    expectLoadable(doc)
  })

  it('creates every kind in a loadable form', () => {
    const ids = sequentialIds()
    const kinds = ['trafficSource', 'gateway', 'service', 'worker', 'broker', 'database', 'cache', 'external'] as const
    const doc = run(blank(), ...kinds.map((kind, i) => addNode(kind, { x: i * 300, y: 0 }, ids).command))
    expect(doc.nodes.map(n => n.kind)).toEqual(kinds)
    expectLoadable(doc)
  })
})

describe('connect', () => {
  it('derives the edge kind and adds no numbers nobody chose', () => {
    const ids = sequentialIds()
    const gateway = addNode('gateway', { x: 0, y: 0 }, ids)
    const service = addNode('service', { x: 300, y: 0 }, ids)
    const route = connect(gateway.nodeId, service.nodeId, { newId: ids })
    const doc = run(blank(), gateway.command, service.command, route.command)
    expect(doc.edges[0]).toMatchObject({ kind: 'http', id: route.edgeId, spec: {} })
    expectLoadable(doc)
  })

  it('throws a CommandError with the reason for an invalid pair', () => {
    const ids = sequentialIds()
    const db = addNode('database', { x: 0, y: 0 }, ids)
    const service = addNode('service', { x: 300, y: 0 }, ids)
    const doc = run(blank(), db.command, service.command)
    expect(() => connect(db.nodeId, service.nodeId).command.apply(doc)).toThrow('A database has no outgoing connections.')
  })

  it('attaches consume connections to a channel with an inbox', () => {
    const ids = sequentialIds()
    const broker = addNode('broker', { x: 0, y: 0 }, ids)
    const worker = addNode('worker', { x: 300, y: 0 }, ids)
    const doc = run(blank(), broker.command, worker.command, connect(broker.nodeId, worker.nodeId, { newId: ids }).command)
    expect(doc.edges[0]).toMatchObject({ kind: 'consume', source: { nodeId: broker.nodeId, channelId: 'id-2' }, spec: { idempotency: 'inbox' } })
  })
})

describe('reconnect', () => {
  it('keeps the edge id and settings and preserves undo history', () => {
    const initial = example('ecommerce')
    const original = initial.edges.find(edge => edge.id === 'e-gateway-orders')!
    const store = createStore(initial)
    const unusedService = addNode('service', { x: 500, y: 500 }, sequentialIds())
    expect(store.execute(unusedService.command)).toEqual({ ok: true })

    const ids = sequentialIds('extra')
    const gateway = addNode('gateway', { x: 300, y: 100 }, ids)
    const call = connect(gateway.nodeId, unusedService.nodeId, { newId: ids })
    expect(store.execute(gateway.command).ok).toBe(true)
    expect(store.execute(call.command).ok).toBe(true)
    const before = store.document.value
    expect(store.execute(reconnect(call.edgeId, gateway.nodeId, original.target.nodeId)).ok).toBe(true)
    expect(store.document.value.edges.at(-1)).toMatchObject({ id: call.edgeId, target: original.target, spec: {} })
    expect(store.undo()).toBeTruthy()
    expect(store.document.value).toBe(before)
  })
})

describe('arranging', () => {
  it('distributes the selected cards without moving the outer ones', () => {
    const doc = example('ecommerce')
    const places = (d: CascadeDocument) => d.pages[0]!.layout.nodes
    const selected = components(places(doc).slice(0, 3).map(position => position.nodeId))
    const after = arrangeItems(selected, 'distribute-y', 'overview').apply(doc)
    const coordinates = places(doc).slice(0, 3).map(position => position.y).sort((a, b) => a - b)
    expect(places(after).slice(0, 3).map(position => position.y).sort((a, b) => a - b)).toEqual([coordinates[0], Math.round((coordinates[0]! + coordinates[2]!) / 2), coordinates[2]])
    expect(places(after).slice(3)).toEqual(places(doc).slice(3))
  })
})

describe('deleteItems', () => {
  it('removes a node with everything that referred to it and stays loadable', () => {
    const doc = example('ecommerce')
    const next = deleteItems({ nodeIds: ['n-broker'], edgeIds: [] }).apply(doc)
    expect(next.edges.some(e => e.source.nodeId === 'n-broker' || e.target.nodeId === 'n-broker')).toBe(false)
    // The payment handler was triggered by a consume edge from the broker, so it goes too.
    const payments = next.nodes.find(n => n.id === 'n-payments')!
    expect(payments.kind === 'service' && payments.spec.operations).toEqual([])
    // Place order keeps its database write but loses the publish step.
    const orders = next.nodes.find(n => n.id === 'n-orders')!
    expect(orders.kind === 'service' && orders.spec.operations[0]!.steps.map(s => s.type)).toEqual(['query'])
    expectLoadable(next)
  })

  it('removes a group with its last member', () => {
    const next = deleteItems({ nodeIds: ['n-provider', 'n-payments', 'n-payments-db'], edgeIds: [] }).apply(example('ecommerce'))
    expect(next.groups).toEqual([])
    expect(next.pages[0]!.layout.groups).toEqual([])
    expectLoadable(next)
  })

  it('every single deletion from every example stays loadable', () => {
    for (const name of ['ecommerce', 'flash-sale', 'wallet', 'notifications']) {
      const doc = example(name)
      for (const node of doc.nodes) expectLoadable(deleteItems({ nodeIds: [node.id], edgeIds: [] }).apply(doc))
      for (const edge of doc.edges) expectLoadable(deleteItems({ nodeIds: [], edgeIds: [edge.id] }).apply(doc))
    }
  })
})

describe('groups', () => {
  it('frame their members and follow them when they move', () => {
    const doc = example('ecommerce')
    const { command, groupId } = groupItems(components(['n-orders', 'n-orders-db']), undefined, () => 'g-new')
    const grouped = command.apply(doc)
    const bounds = grouped.pages[0]!.layout.groups.find(g => g.groupId === groupId)!
    expect(bounds).toEqual({ groupId, x: 520 - 24, y: 240 - 24 - 28, width: NODE_WIDTH + 48, height: 180 + NODE_HEIGHT + 24 + 24 + 28 })
    const moved = moveCards([{ kind: 'component', id: 'n-orders-db', x: 600, y: 500 }]).apply(grouped)
    expect(moved.pages[0]!.layout.groups.find(g => g.groupId === groupId)!.height).toBe(260 + NODE_HEIGHT + 76)
    expectLoadable(moved)
  })

  it('keep their room when a member moves or leaves, and never widen for one that leaves', () => {
    const doc = example('ecommerce')
    const { command, groupId } = groupItems(components(['n-orders', 'n-orders-db', 'n-orders-cache']), undefined, () => 'g-new')
    const grouped = command.apply(doc)
    const page = grouped.pages[0]!.id
    const frame = (d: CascadeDocument) => d.pages[0]!.layout.groups.find(g => g.groupId === groupId)!
    const orders = grouped.pages[0]!.layout.nodes.find(n => n.nodeId === 'n-orders')!
    const out = dragCards([{ kind: 'component', id: 'n-orders', x: orders.x - 3000, y: orders.y - 2000 }], page).apply(grouped)
    expect(out.nodes.find(n => n.id === 'n-orders')!.groupId).toBeUndefined()
    expect(frame(out)).toEqual(frame(grouped))
    // Back where it was, it is a member again and the frame has not changed.
    const back = dragCards([{ kind: 'component', id: 'n-orders', x: orders.x, y: orders.y }], page).apply(out)
    expect(back.nodes.find(n => n.id === 'n-orders')!.groupId).toBe(groupId)
    expect(frame(back)).toEqual(frame(grouped))
    expectLoadable(back)
  })

  it('take in a drawing that is dragged into them without widening for where it was', () => {
    const doc = fitGroup('g-payments').apply(example('ecommerce'))
    const page = doc.pages[0]!.id
    const before = doc.pages[0]!.layout.groups[0]!
    const drawn = run(doc, addAnnotation(page, { shape: 'note', x: before.x - 2000, y: before.y - 2000, width: 60, height: 40 }, () => 'a-note').command)
    const move = { id: 'a-note', dx: 2000 + before.width / 2 - 30, dy: 2000 + before.height / 2 - 20 }
    const next = moveTogether([dragCards([], page, [move]), moveAnnotations(page, [move])]).apply(drawn)
    expect(next.pages[0]!.annotations[0]!.groupId).toBe(before.groupId)
    expect(next.pages[0]!.layout.groups[0]).toEqual(before)
  })

  it('are resized by the user, never below what their members need, and move with that size', () => {
    const doc = fitGroup('g-payments').apply(example('ecommerce'))
    const page = doc.pages[0]!.id
    const groupId = 'g-payments'
    const frame = (d: CascadeDocument) => d.pages[0]!.layout.groups.find(g => g.groupId === groupId)!
    const least = roomOf(doc, doc.pages[0]!, groupId)!
    const wide = { x: least.x - 10, y: least.y, width: least.width + 310, height: least.height + 100 }
    const larger = resizeGroup(groupId, wide, page).apply(doc)
    expect(frame(larger)).toEqual({ groupId, ...wide })
    expect(frame(moveGroup(groupId, 50, -20, page).apply(larger))).toEqual({ groupId, ...wide, x: wide.x + 50, y: wide.y - 20 })
    const smaller = resizeGroup(groupId, { x: least.x + 40, y: least.y + 40, width: 10, height: 10 }, page).apply(larger)
    expect(frame(smaller)).toEqual({ groupId, ...least })
    expect(frame(fitGroup(groupId).apply(larger))).toEqual({ groupId, ...least })
    expect(resizeGroup(groupId, wide, page).apply(larger)).toBe(larger)
    expectLoadable(larger)
  })

  it('take in what a larger frame reaches, unless it is in another group', () => {
    const doc = groupItems(components(['n-orders-db']), undefined, () => 'g-other').command.apply(example('ecommerce'))
    const page = doc.pages[0]!
    const everything = { x: -2000, y: -2000, width: 8000, height: 8000 }
    const next = resizeGroup('g-payments', everything, page.id).apply(doc)
    expect(next.nodes.filter(n => n.groupId === 'g-payments')).toHaveLength(11)
    expect(next.nodes.find(n => n.id === 'n-orders-db')!.groupId).toBe('g-other')
    expect(next.pages[0]!.layout.groups.find(g => g.groupId === 'g-payments')).toMatchObject(everything)
    expectLoadable(next)
  })

  it('keep the size they were drawn with', () => {
    const doc = example('ecommerce')
    const at = doc.pages[0]!.layout.nodes.find(n => n.nodeId === 'n-orders')!
    const drawn = { x: at.x - 100, y: at.y - 100, width: 460, height: 230 }
    const { command, groupId } = frameItems(drawn, undefined, () => 'g-drawn')
    expect(command.apply(doc).pages[0]!.layout.groups.find(g => g.groupId === groupId)).toEqual({ groupId, ...drawn })
  })

  it('ungrouping removes the group and its bounds', () => {
    const next = ungroup('g-payments').apply(example('ecommerce'))
    expect(next.groups).toEqual([])
    expect(next.nodes.some(n => n.groupId !== undefined)).toBe(false)
    expectLoadable(next)
  })

  it('regrouping every member of a group removes the emptied group', () => {
    const next = groupItems(components(['n-payments', 'n-payments-db', 'n-provider']), undefined, () => 'g-2').command.apply(example('ecommerce'))
    expect(next.groups.map(g => g.id)).toEqual(['g-2'])
    expectLoadable(next)
  })
})

describe('operations, contracts and channels', () => {
  it('renaming keeps a derived slug in step', () => {
    const doc = run(blank(), addNode('service', { x: 0, y: 0 }, () => 'n').command)
    expect(renameNode('n', 'Billing').apply(doc).nodes[0]).toMatchObject({ name: 'Billing', slug: 'billing' })
    const custom = example('ecommerce')
    expect(renameNode('n-orders', 'Orders').apply(custom).nodes.find(n => n.id === 'n-orders')!.slug).toBe('orders')
  })

  it('adds HTTP operations with unique names and paths', () => {
    const ids = sequentialIds()
    const service = addNode('service', { x: 0, y: 0 }, ids)
    const doc = run(blank(), service.command, addOperation(service.nodeId, 'http', ids).command, addOperation(service.nodeId, 'http', ids).command)
    const node = doc.nodes[0]!
    expect(node.kind === 'service' && node.spec.operations.map(o => [o.name, o.trigger.type === 'http' && o.trigger.path])).toEqual([['Operation', '/operation'], ['Operation2', '/operation2']])
    expectLoadable(doc)
  })

  it('adds a message handler using the contract publishers send', () => {
    const doc = example('ecommerce')
    const withConsumer = connect('n-broker', 'n-orders', { channelId: 'ch-payment-completed', newId: () => 'e-new' }).command.apply(doc)
    const { command, operationId } = addMessageHandler('e-new', () => 'op-new')
    const next = command.apply(withConsumer)
    const op = next.nodes.find(n => n.id === 'n-orders')!
    expect(op.kind === 'service' && op.spec.operations.find(o => o.id === operationId)).toMatchObject({
      name: 'HandlePaymentCompleted',
      trigger: { type: 'message', edgeId: 'e-new', contractId: 'c-payment-completed' },
    })
    expectLoadable(next)
  })

  it('creates a message contract named after the channel when none exists', () => {
    const ids = sequentialIds()
    const broker = addNode('broker', { x: 0, y: 0 }, ids)
    const worker = addNode('worker', { x: 300, y: 0 }, ids)
    const link = connect(broker.nodeId, worker.nodeId, { newId: ids })
    const doc = run(blank(), broker.command, worker.command, link.command, addMessageHandler(link.edgeId, ids).command)
    expect(doc.contracts).toEqual([{ id: expect.any(String), name: 'Events', kind: 'message', version: 1, fields: [] }])
    expectLoadable(doc)
  })

  it('refuses to delete a contract that is in use and lists its users', () => {
    const doc = example('ecommerce')
    expect(contractUsages(doc, 'c-order-line')).toEqual(['PlaceOrderRequest', 'OrderPlaced'])
    expect(() => deleteContract('c-order-line').apply(doc)).toThrow('PlaceOrderRequest, OrderPlaced')
    expect(deleteContract('c-charge').apply(doc).contracts.some(c => c.id === 'c-charge')).toBe(false)
    expect(addContract('message', () => 'c-new').command.apply(doc).contracts.at(-1)).toEqual({ id: 'c-new', name: 'Message', kind: 'message', version: 1, fields: [] })
  })

  it('deleting an operation leaves a loadable design', () => {
    const next = deleteOperation('n-orders', 'op-place-order').apply(example('ecommerce'))
    const orders = next.nodes.find(n => n.id === 'n-orders')!
    expect(orders.kind === 'service' && orders.spec.operations.some(o => o.id === 'op-place-order')).toBe(false)
    expectLoadable(next)
  })

  it('deleting a channel removes its connections, but a broker keeps one channel', () => {
    const doc = example('ecommerce')
    const next = deleteChannel('n-broker', 'ch-payment-completed').apply(doc)
    expect(next.edges.some(e => e.id === 'e-payments-publish')).toBe(false)
    expectLoadable(next)
    expect(() => deleteChannel('n-broker', 'ch-order-placed').apply(next)).toThrow('at least one channel')
    expect(addChannel('n-broker', () => 'ch-3').apply(doc).nodes.find(n => n.id === 'n-broker')!.spec).toMatchObject({ channels: [{}, {}, { id: 'ch-3', name: 'channel' }] })
  })

  // The placement cases below are laid out on the example's simulated components: its described
  // clients (web storefront, mobile app) are left out so the cells around Shoppers start free.
  const simulatedPart = (doc: CascadeDocument): CascadeDocument => {
    const described = new Set(['n-web-storefront', 'n-mobile-app'])
    return {
      ...doc,
      nodes: doc.nodes.filter(n => !described.has(n.id)),
      edges: doc.edges.filter(e => !described.has(e.source.nodeId) && !described.has(e.target.nodeId)),
      pages: doc.pages.map(p => ({ ...p, layout: { ...p.layout, nodes: p.layout.nodes.filter(n => !described.has(n.nodeId)) } })),
    }
  }

  it('places palette additions without stacking them', () => {
    const doc = simulatedPart(example('ecommerce'))
    // Shoppers sits at (0, 240): the nearest free cell in the first ring around it is up and left,
    // one card plus the 48 px gap away on each axis.
    expect(nextFreePosition(doc, { x: 0, y: 240 })).toEqual({ x: -288, y: 120 })
    expect(nextFreePosition(doc, { x: 0, y: 1000 })).toEqual({ x: 0, y: 1000 })
    expect(nextFreePosition(blank())).toEqual({ x: 0, y: 0 })
    expect(nextFreePosition(doc)).toEqual({ x: 1640, y: 120 })
  })

  it('prefers free spots inside the visible area, and searches beyond it only when none fits', () => {
    const doc = simulatedPart(example('ecommerce'))
    // A column one card wide around Shoppers (0, 240): up and left is outside it, so the free spot above wins.
    const column = { x: -10, y: 0, width: 260, height: 500 }
    expect(nextFreePosition(doc, { x: 0, y: 240 }, column)).toEqual({ x: 0, y: 120 })
    // A visible area too small for any free spot falls back to the unconstrained search.
    expect(nextFreePosition(doc, { x: 0, y: 240 }, { x: 0, y: 240, width: 240, height: 72 })).toEqual({ x: -288, y: 120 })
  })
})
