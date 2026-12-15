import type { CascadeDocument } from '@cascade/model'
import { describe, expect, it } from 'vitest'
import {
  addChannel, addContract, addMessageHandler, addNode, addOperation, connect, contractUsages, deleteChannel, deleteContract,
  deleteElements, deleteOperation, groupNodes, moveNodes, nextFreePosition, renameNode, setTrafficTarget, ungroup, type Command,
} from '~/studio/commands'
import { NODE_HEIGHT, NODE_WIDTH, slugify, toIdentifier, uniqueName, uniqueSlug } from '~/studio/documentEdits'
import { blank, example, expectLoadable, sequentialIds } from './helpers'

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
    expect(doc.layout.nodes[0]).toEqual({ nodeId: first.nodeId, x: 10, y: 21 })
    expectLoadable(doc)
  })

  it('gives a new traffic source steady traffic in the active scenario', () => {
    const doc = run(blank(), addNode('trafficSource', { x: 0, y: 0 }, sequentialIds()).command)
    expect(doc.simulation.scenarios[0]!.traffic).toEqual([{ id: 'id-3', sourceNodeId: 'id-1', pattern: { type: 'constant', rps: 100 } }])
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
  it('derives the edge kind and gives gateway routes a timeout', () => {
    const ids = sequentialIds()
    const gateway = addNode('gateway', { x: 0, y: 0 }, ids)
    const service = addNode('service', { x: 300, y: 0 }, ids)
    const route = connect(gateway.nodeId, service.nodeId, { newId: ids })
    const doc = run(blank(), gateway.command, service.command, route.command)
    expect(doc.edges[0]).toMatchObject({ kind: 'http', id: route.edgeId, spec: { timeoutMs: 3000 } })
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

describe('deleteElements', () => {
  it('removes a node with everything that referred to it and stays loadable', () => {
    const doc = example('ecommerce')
    const next = deleteElements({ nodeIds: ['n-broker'], edgeIds: [] }).apply(doc)
    expect(next.edges.some(e => e.source.nodeId === 'n-broker' || e.target.nodeId === 'n-broker')).toBe(false)
    // The payment handler was triggered by a consume edge from the broker, so it goes too.
    const payments = next.nodes.find(n => n.id === 'n-payments')!
    expect(payments.kind === 'service' && payments.spec.operations).toEqual([])
    // Place order keeps its database write but loses the publish step.
    const orders = next.nodes.find(n => n.id === 'n-orders')!
    expect(orders.kind === 'service' && orders.spec.operations[0]!.steps.map(s => s.type)).toEqual(['query'])
    expectLoadable(next)
  })

  it('clears a traffic target that is no longer reachable', () => {
    const next = deleteElements({ nodeIds: [], edgeIds: ['e-gateway-orders'] }).apply(example('ecommerce'))
    expect(next.nodes.find(n => n.id === 'n-shoppers')!.spec).toEqual({})
    expectLoadable(next)
  })

  it('removes faults aimed at deleted components and empty groups', () => {
    const next = deleteElements({ nodeIds: ['n-provider', 'n-payments', 'n-payments-db'], edgeIds: [] }).apply(example('ecommerce'))
    expect(next.simulation.scenarios[1]!.faults).toEqual([])
    expect(next.groups).toEqual([])
    expect(next.layout.groups).toEqual([])
    expectLoadable(next)
  })

  it('every single deletion from every example stays loadable', () => {
    for (const name of ['ecommerce', 'flash-sale', 'wallet', 'notifications']) {
      const doc = example(name)
      for (const node of doc.nodes) expectLoadable(deleteElements({ nodeIds: [node.id], edgeIds: [] }).apply(doc))
      for (const edge of doc.edges) expectLoadable(deleteElements({ nodeIds: [], edgeIds: [edge.id] }).apply(doc))
    }
  })
})

describe('groups', () => {
  it('frame their members and follow them when they move', () => {
    const doc = example('ecommerce')
    const { command, groupId } = groupNodes(['n-orders', 'n-orders-db'], () => 'g-new')
    const grouped = command.apply(doc)
    const bounds = grouped.layout.groups.find(g => g.groupId === groupId)!
    expect(bounds).toEqual({ groupId, x: 520 - 24, y: 240 - 24 - 28, width: NODE_WIDTH + 48, height: 180 + NODE_HEIGHT + 24 + 24 + 28 })
    const moved = moveNodes([{ nodeId: 'n-orders-db', x: 600, y: 500 }]).apply(grouped)
    expect(moved.layout.groups.find(g => g.groupId === groupId)!.height).toBe(260 + NODE_HEIGHT + 76)
    expectLoadable(moved)
  })

  it('ungrouping removes the group and its bounds', () => {
    const next = ungroup('g-payments').apply(example('ecommerce'))
    expect(next.groups).toEqual([])
    expect(next.nodes.some(n => n.groupId !== undefined)).toBe(false)
    expectLoadable(next)
  })

  it('regrouping every member of a group removes the emptied group', () => {
    const next = groupNodes(['n-payments', 'n-payments-db', 'n-provider'], () => 'g-2').command.apply(example('ecommerce'))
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

  it('deleting an operation removes calls to it and traffic aimed at it', () => {
    const next = deleteOperation('n-orders', 'op-place-order').apply(example('ecommerce'))
    expect(next.nodes.find(n => n.id === 'n-shoppers')!.spec).toEqual({})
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

  it('sets and clears a traffic target', () => {
    const doc = example('ecommerce')
    expect(setTrafficTarget('n-shoppers', undefined).apply(doc).nodes[0]!.spec).toEqual({})
    expect(setTrafficTarget('n-shoppers', 'op-get-order').apply(doc).nodes[0]!.spec).toEqual({ operationId: 'op-get-order' })
  })

  it('places palette additions without stacking them', () => {
    const doc = example('ecommerce')
    // Shoppers sits at (0, 240): the nearest free cell in the first ring around it is up and left.
    expect(nextFreePosition(doc, { x: 0, y: 240 })).toEqual({ x: -260, y: 148 })
    expect(nextFreePosition(doc, { x: 0, y: 1000 })).toEqual({ x: 0, y: 1000 })
    expect(nextFreePosition(blank())).toEqual({ x: 0, y: 0 })
    expect(nextFreePosition(doc)).toEqual({ x: 1640, y: 120 })
  })
})
