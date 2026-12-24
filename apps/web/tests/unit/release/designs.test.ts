import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { createBlankDocument, serializeDocument, type ArchitectureStyle, type CascadeDocument, type NodeKind } from '@cascade/model'
import { describe, expect, it } from 'vitest'
import { addMessageHandler, addNode, addOperation, addStep, connect, connectAsDraft, setStyle, setTrafficTarget, updateDocumentInfo, type StepChoice } from '~/studio/commands'
import { resolveNewConnection } from '~/studio/connectionIntent'
import { createStore, expectLoadable } from '../studio/helpers'

// Representative designs for release qualification, built through the same commands the editor
// runs, so each one is a design a person could make. They are written once to
// packages/model/fixtures/release/ and then compared byte for byte; the engine tests build their
// plan packages and the browser checks that its archive equals the CLI's. Rewrite them deliberately
// with CASCADE_UPDATE_RELEASE=1.
const DIR = resolve(import.meta.dirname, '../../../../../packages/model/fixtures/release')

interface Design {
  id: string
  name: string
  description: string
  style: ArchitectureStyle | null
  nodes: Array<[id: string, kind: NodeKind, x: number, y: number]>
  /** Connections in order; the n-th is edge `e-n`. */
  links: Array<[source: string, target: string]>
  /** The HTTP operation the traffic calls, on `node`, with its steps. */
  entry: { source: string, node: string, steps: StepChoice[] }
  /** Message handlers on the consumer of a broker connection, with their steps. */
  handlers?: Array<{ edge: string, consumer: string, steps: StepChoice[] }>
}

const DESIGNS: Design[] = [
  {
    id: 'crud',
    name: 'Task Tracker',
    description: 'A web app that creates, reads, updates and deletes tasks through one API backed by a database.',
    style: null,
    nodes: [['users', 'trafficSource', 0, 0], ['web', 'webApp', 0, 150], ['api', 'service', 300, 75], ['db', 'database', 600, 75]],
    links: [['users', 'api'], ['web', 'api'], ['api', 'db']],
    entry: { source: 'users', node: 'api', steps: [{ type: 'query', edgeId: 'e-3', mode: 'write' }] },
  },
  {
    id: 'modular-monolith',
    name: 'Clinic Booking',
    description: 'One deployable application with booking, billing and patient modules, a shared database and a cache.',
    style: 'modular-monolith',
    nodes: [['users', 'trafficSource', 0, 0], ['web', 'webApp', 0, 150], ['app', 'service', 300, 75], ['db', 'database', 600, 0], ['cache', 'cache', 600, 150]],
    links: [['users', 'app'], ['web', 'app'], ['app', 'db'], ['app', 'cache']],
    entry: { source: 'users', node: 'app', steps: [{ type: 'cacheGet', edgeId: 'e-4' }, { type: 'query', edgeId: 'e-3', mode: 'read' }] },
  },
  {
    id: 'event-driven',
    name: 'Order Events',
    description: 'Orders are accepted by an API and processed asynchronously by workers through a message broker.',
    style: 'event-driven',
    nodes: [['users', 'trafficSource', 0, 0], ['api', 'service', 300, 0], ['broker', 'broker', 600, 0], ['worker', 'worker', 900, 0], ['db', 'database', 1200, 0]],
    links: [['users', 'api'], ['api', 'broker'], ['broker', 'worker'], ['worker', 'db']],
    entry: { source: 'users', node: 'api', steps: [{ type: 'publish', edgeId: 'e-2' }] },
    handlers: [{ edge: 'e-3', consumer: 'worker', steps: [{ type: 'query', edgeId: 'e-4', mode: 'write' }] }],
  },
  {
    id: 'distributed',
    name: 'Marketplace Services',
    description: 'A gateway in front of independently deployed catalog, order and payment services, each with its own database, sharing events through a broker.',
    style: 'microservices',
    nodes: [
      ['users', 'trafficSource', 0, 150], ['gateway', 'gateway', 300, 150],
      ['catalog', 'service', 600, 0], ['orders', 'service', 600, 150], ['payments', 'service', 600, 300],
      ['catalog-db', 'database', 900, 0], ['orders-db', 'database', 900, 150], ['payments-db', 'database', 900, 300],
      ['events', 'broker', 1200, 225], ['psp', 'external', 300, 375],
    ],
    links: [
      ['users', 'gateway'], ['gateway', 'catalog'], ['gateway', 'orders'], ['gateway', 'payments'],
      ['catalog', 'catalog-db'], ['orders', 'orders-db'], ['payments', 'payments-db'],
      ['orders', 'events'], ['events', 'payments'], ['payments', 'psp'],
    ],
    entry: { source: 'users', node: 'orders', steps: [{ type: 'query', edgeId: 'e-6', mode: 'write' }, { type: 'publish', edgeId: 'e-8' }] },
    handlers: [{ edge: 'e-9', consumer: 'payments', steps: [{ type: 'query', edgeId: 'e-7', mode: 'write' }, { type: 'call', edgeId: 'e-10' }] }],
  },
]

function build(design: Design): CascadeDocument {
  const store = createStore(createBlankDocument({
    name: design.name, style: design.style ?? 'event-driven', provenance: { app: '0.1.0', engine: '0.1.0' }, id: `release-${design.id}`, now: new Date('2026-12-22T00:00:00Z'),
  }))
  store.execute(updateDocumentInfo({ description: design.description }))
  store.execute(setStyle(design.style ? { action: 'choose', style: design.style } : { action: 'clear' }))
  for (const [id, kind, x, y] of design.nodes) store.execute(addNode(kind, { x, y }, () => `n-${id}`).command)
  let edge = 0
  for (const [source, target] of design.links) {
    const outcome = resolveNewConnection(store.document.value, `n-${source}`, `n-${target}`)
    const newId = () => `e-${++edge}`
    if (outcome.action === 'connect') store.execute(connect(outcome.sourceId, outcome.targetId, { newId }).command)
    else if (outcome.action === 'draft') store.execute(connectAsDraft(outcome.sourceId, outcome.targetId, { newId }).command)
    else throw new Error(`${design.id}: ${source} → ${target}: ${JSON.stringify(outcome)}`)
  }
  let next = 0
  const newId = () => `op-${++next}`
  const entry = addOperation(`n-${design.entry.node}`, 'http', newId)
  store.execute(entry.command)
  for (const step of design.entry.steps) store.execute(addStep(`n-${design.entry.node}`, entry.operationId, step, newId))
  store.execute(setTrafficTarget(`n-${design.entry.source}`, entry.operationId))
  for (const handler of design.handlers ?? []) {
    const added = addMessageHandler(handler.edge, newId)
    store.execute(added.command)
    for (const step of handler.steps) store.execute(addStep(`n-${handler.consumer}`, added.operationId, step, newId))
  }
  return store.document.value
}

describe('representative release designs', () => {
  for (const design of DESIGNS) {
    it(`${design.id} is a loadable design, pinned as a fixture`, () => {
      const doc = build(design)
      expectLoadable(doc)
      expect(doc.edges.filter(e => e.kind === 'draft')).toEqual([])
      const text = serializeDocument(doc)
      const path = resolve(DIR, `${design.id}.cascade.json`)
      if (process.env.CASCADE_UPDATE_RELEASE === '1' || !existsSync(path)) writeFileSync(path, text)
      expect(readFileSync(path, 'utf8')).toBe(text)
    })
  }
})
