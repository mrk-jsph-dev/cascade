import type { CascadeDocument, Edge } from '@cascade/model'
import { describe, expect, it } from 'vitest'
import { deleteItems } from '~/studio/cards'
import type { ValidationIssue } from '~/engine/protocol'
import { addNode, CommandError, connect, connectAsDraft, reconnect, type Command } from '~/studio/commands'
import { assessReadiness, describeDecision } from '~/studio/readiness'
import { bareExample, blank, createStore, example, expectLoadable, sequentialIds } from './helpers'
import { refineDraft, setDraftIntent } from '~/studio/connectionCommands'
import { setStyle } from '~/studio/designCommands'

const run = (doc: CascadeDocument, ...commands: Command[]) => commands.reduce((d, c) => c.apply(d), doc)

function withDraft(doc: CascadeDocument, source: string, target: string, id = 'e-draft'): CascadeDocument {
  return connectAsDraft(source, target, { newId: () => id }).command.apply(doc)
}

describe('draft connections', () => {
  it('link any two different components as a draft', () => {
    const doc = withDraft(example('ecommerce'), 'n-orders-db', 'n-web-storefront')
    expect(doc.edges.at(-1)).toEqual({ kind: 'draft', id: 'e-draft', source: { nodeId: 'n-orders-db' }, target: { nodeId: 'n-web-storefront' }, spec: {} })
    expectLoadable(doc)
    expect(() => connectAsDraft('n-orders', 'n-orders').command.apply(doc)).toThrow(CommandError)
  })

  it('record and clear the intent the user states', () => {
    const doc = withDraft(example('ecommerce'), 'n-orders', 'n-payments')
    const described = setDraftIntent('e-draft', 'Settles the order').apply(doc)
    expect((described.edges.at(-1) as Extract<Edge, { kind: 'draft' }>).spec).toEqual({ intent: 'Settles the order' })
    expect((setDraftIntent('e-draft', '').apply(described).edges.at(-1) as Extract<Edge, { kind: 'draft' }>).spec).toEqual({})
    expectLoadable(described)
  })

  /** A service and a database linked by a draft, with known ids. */
  function serviceAndDatabase(): CascadeDocument {
    const service = addNode('service', { x: 0, y: 0 }, sequentialIds('svc'))
    const database = addNode('database', { x: 300, y: 0 }, sequentialIds('db'))
    return withDraft(run(blank(), service.command, database.command), service.nodeId, database.nodeId)
  }

  it('refine to the kind the endpoints allow, keeping the id and position, in one undo step', () => {
    const [service, database] = serviceAndDatabase().nodes.map(n => n.id)
    // When the typed connection already exists, refining the draft would duplicate it.
    const duplicated = run(serviceAndDatabase(), connect(service!, database!, { newId: () => 'typed' }).command)
    expect(() => refineDraft('e-draft').apply(duplicated)).toThrow('Service is already connected to Database.')

    const store = createStore(serviceAndDatabase())
    const before = store.document.value
    expect(store.execute(refineDraft('e-draft'))).toEqual({ ok: true })
    const refined = store.document.value.edges.at(-1)!
    expect(refined).toMatchObject({ kind: 'persistence', id: 'e-draft', source: { nodeId: service }, target: { nodeId: database } })
    expectLoadable(store.document.value)
    expect(store.undo()).toBeTruthy()
    expect(store.document.value).toBe(before)
  })

  it('refuse to refine a draft whose endpoints have no allowed kind, leaving the document unchanged', () => {
    const doc = withDraft(example('ecommerce'), 'n-orders-db', 'n-orders-cache')
    expect(() => refineDraft('e-draft').apply(doc)).toThrow('A database has no outgoing connections.')
    const store = createStore(doc)
    expect(store.execute(refineDraft('e-draft'))).toMatchObject({ ok: false })
    expect(store.document.value).toBe(doc)
  })

  it('reconnect to any other component and keep the draft', () => {
    const doc = withDraft(example('ecommerce'), 'n-orders-db', 'n-web-storefront')
    const moved = reconnect('e-draft', 'n-orders-db', 'n-provider').apply(doc)
    expect(moved.edges.at(-1)).toMatchObject({ kind: 'draft', id: 'e-draft', target: { nodeId: 'n-provider' } })
    expect(() => reconnect('e-draft', 'n-orders-db', 'n-orders-db').apply(doc)).toThrow('A component cannot connect to itself.')
  })

  it('go with a deleted component', () => {
    const doc = withDraft(example('ecommerce'), 'n-orders-db', 'n-web-storefront')
    const pruned = deleteItems({ nodeIds: ['n-web-storefront'], edgeIds: [] }).apply(doc)
    expect(pruned.edges.some(e => e.id === 'e-draft')).toBe(false)
    expectLoadable(pruned)
  })
})

describe('architecture style provenance', () => {
  it('records a chosen style as the user decision and keeps value and provenance in step', () => {
    const doc = blank()
    const cleared = setStyle({ action: 'clear' }).apply(doc)
    expect(cleared.style).toBeNull()
    expect(cleared.design.system.styleDecision).toEqual({ status: 'unresolved' })
    expectLoadable(cleared)

    const delegated = setStyle({ action: 'delegate' }).apply(cleared)
    expect(delegated.style).toBeNull()
    expect(delegated.design.system.styleDecision).toEqual({ status: 'delegated' })
    expectLoadable(delegated)

    const chosen = setStyle({ action: 'choose', style: 'microservices' }).apply(delegated)
    expect(chosen.style).toBe('microservices')
    expect(chosen.design.system.styleDecision).toEqual({ status: 'confirmed', source: 'user' })
    expectLoadable(chosen)
  })

  it('confirms an inherited style without changing it, and refuses to confirm nothing', () => {
    const inherited = example('ecommerce')
    expect(inherited.design.system.styleDecision.status).toBe('proposed')
    const confirmed = setStyle({ action: 'confirm' }).apply(inherited)
    expect(confirmed.style).toBe(inherited.style)
    expect(confirmed.design.system.styleDecision).toEqual({ status: 'confirmed', source: 'user' })
    expect(() => setStyle({ action: 'confirm' }).apply(setStyle({ action: 'clear' }).apply(inherited))).toThrow(CommandError)
  })

  it('describes each provenance in plain language', () => {
    expect(describeDecision({ status: 'proposed', source: 'inherited' })).toBe('Carried over, not confirmed')
    expect(describeDecision({ status: 'proposed', source: 'default' })).toBe('Filled in by Cascade, not confirmed')
    expect(describeDecision({ status: 'confirmed', source: 'recommendation' })).toBe('Recommendation accepted by you')
    expect(describeDecision({ status: 'delegated' })).toBe('Left to the coding agent')
  })
})

describe('design records on deletion', () => {
  it('drop records about removed components and connections, and the references to them', () => {
    const doc: CascadeDocument = {
      ...example('ecommerce'),
      design: {
        ...example('ecommerce').design,
        components: [{ nodeId: 'n-orders', responsibilities: ['Take orders'] }, { nodeId: 'n-payments', responsibilities: [] }],
        applications: [{ id: 'app', name: 'Shop', nodeIds: ['n-orders', 'n-payments'], organizationDecision: { status: 'unresolved' }, modules: [], dependencyRules: [], conventions: [] }],
        technologies: [
          { id: 't-orders', capability: 'database', scope: { level: 'component', targetId: 'n-orders' }, decision: { status: 'unresolved' } },
          { id: 't-system', capability: 'observability', scope: { level: 'system' }, decision: { status: 'delegated' } },
        ],
        patterns: [{ id: 'p-db', pattern: 'retry', scope: { level: 'connection', targetId: 'e-orders-db' }, purpose: '', decision: { status: 'unresolved' }, verification: [] }],
        decisions: [{ id: 'd', title: 'Keep orders separate', statement: '', rationale: '', status: 'accepted', relatedIds: ['n-orders', 'n-payments', 't-orders', 't-system'] }],
      },
    }
    expectLoadable(doc)
    const pruned = deleteItems({ nodeIds: ['n-orders'], edgeIds: [] }).apply(doc)
    expect(pruned.design.components).toEqual([{ nodeId: 'n-payments', responsibilities: [] }])
    expect(pruned.design.applications[0]!.nodeIds).toEqual(['n-payments'])
    expect(pruned.design.technologies.map(t => t.id)).toEqual(['t-system'])
    expect(pruned.design.patterns).toEqual([])
    expect(pruned.design.decisions[0]!.relatedIds).toEqual(['n-payments', 't-system'])
    expectLoadable(pruned)
  })

  it('leave the design untouched when nothing it refers to is removed', () => {
    const doc = bareExample('ecommerce')
    expect(deleteItems({ nodeIds: ['n-inventory'], edgeIds: [] }).apply(doc).design).toBe(doc.design)
  })
})

describe('readiness', () => {
  const issue = (severity: ValidationIssue['severity'], scope: ValidationIssue['scope']): ValidationIssue =>
    ({ code: 'CAS-X', severity, scope, target: { path: '/' }, message: '' })

  it('treats an empty or partly drafted design as a conceptual draft', () => {
    expect(assessReadiness(blank(), []).level).toBe('conceptual-draft')
    const drafted = withDraft(setStyle({ action: 'confirm' }).apply(example('ecommerce')), 'n-orders-db', 'n-web-storefront')
    const readiness = assessReadiness(drafted, [])
    expect(readiness.level).toBe('conceptual-draft')
    expect(readiness.open).toEqual([{ key: 'edge:e-draft', label: 'Draft connection Orders DB → Web storefront', state: 'draft', target: { edgeId: 'e-draft' } }])
  })

  it('lists unconfirmed and unresolved decisions, and does not count delegated ones as open', () => {
    const inherited = example('ecommerce')
    expect(assessReadiness(inherited, [])).toMatchObject({ level: 'configured', open: [{ key: 'style', state: 'unconfirmed' }] })
    const delegated = setStyle({ action: 'delegate' }).apply(inherited)
    expect(assessReadiness(delegated, [])).toEqual({ level: 'planning-ready', open: [], delegated: 1, contradictions: 0 })
  })

  it('puts model errors first and ignores warnings and other scopes', () => {
    const doc = setStyle({ action: 'confirm' }).apply(example('ecommerce'))
    expect(assessReadiness(doc, [issue('warning', 'model'), issue('error', 'generation'), issue('error', 'simulation')]).level).toBe('planning-ready')
    expect(assessReadiness(doc, [issue('error', 'model')])).toMatchObject({ level: 'contradiction', contradictions: 1 })
  })
})
