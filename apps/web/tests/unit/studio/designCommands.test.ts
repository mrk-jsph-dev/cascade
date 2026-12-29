import type { CascadeDocument, DesignScope } from '@cascade/model'
import { describe, expect, it } from 'vitest'
import { deleteItems } from '~/studio/cards'
import catalogJson from '../../../../../catalog/catalog.json'
import providersJson from '../../../../../catalog/providers.json'
import type { CatalogBundle } from '~/engine/catalog'
import { addNode, connectAsDraft, type Command } from '~/studio/commands'
import {
  addQualityRequirement, applicationOf, removeQualityRequirement, setApplicationStructure, setPattern, setTechnology, updateQualityRequirement,
  type RequirementInput,
} from '~/studio/designCommands'
import { requirementChips, reviewChips, shortened } from '~/studio/overlays'
import { assessReadiness } from '~/studio/readiness'
import { patternApplies, patternOffered } from '~/studio/designOptions'
import { capabilitiesFor, choiceLabel } from '~/studio/technologyOptions'
import { bareExample, blank, createStore, example, expectLoadable } from './helpers'

const catalog = { dependencies: catalogJson, providers: providersJson } as unknown as CatalogBundle
const orders: DesignScope = { level: 'component', targetId: 'n-orders' }
const ids = (...values: string[]) => () => values.shift() ?? 'unused'

/** Applies one command through a store and checks it is accepted and undoes in one step. */
function applyOnce(doc: CascadeDocument, command: Command): CascadeDocument {
  const store = createStore(doc)
  expect(store.execute(command)).toEqual({ ok: true })
  const after = store.document.value
  expectLoadable(after)
  expect(store.undo()).toBeTruthy()
  expect(store.document.value).toBe(doc)
  return after
}

const requirement = (patch: Partial<RequirementInput> = {}): RequirementInput => ({
  requirement: 'Checkout stays responsive at peak',
  mechanisms: [],
  implementation: [],
  verification: [],
  decision: 'confirmed',
  ...patch,
})

describe('setTechnology', () => {
  it('records a user choice, replaces it in place and clears it', () => {
    const chosen = applyOnce(example('ecommerce'), setTechnology(orders, 'hosting', { choice: 'local' }, ids('t-1')))
    expect(chosen.design.technologies).toEqual([{ id: 't-1', capability: 'hosting', scope: orders, choice: 'local', decision: { status: 'confirmed', source: 'user' } }])

    const delegated = applyOnce(chosen, setTechnology(orders, 'hosting', 'delegated', ids('t-2')))
    expect(delegated.design.technologies).toEqual([{ id: 't-1', capability: 'hosting', scope: orders, decision: { status: 'delegated' } }])

    const unresolved = applyOnce(delegated, setTechnology(orders, 'hosting', 'unresolved'))
    expect(unresolved.design.technologies[0]!.decision).toEqual({ status: 'unresolved' })
    expect(applyOnce(unresolved, setTechnology(orders, 'hosting', 'clear')).design.technologies).toEqual([])
  })

  it('is removed with its component', () => {
    const chosen = setTechnology(orders, 'hosting', { choice: 'local' }).apply(example('ecommerce'))
    const deleted = deleteItems({ nodeIds: ['n-orders'], edgeIds: [] }).apply(chosen)
    expect(deleted.design.technologies).toEqual([])
    expectLoadable(deleted)
  })
})

describe('setApplicationStructure', () => {
  const modules = [{ id: 'm-orders', name: 'Orders', responsibility: 'Order lifecycle' }, { id: 'm-pay', name: 'Payments', responsibility: '' }]

  it('creates an application for the component and updates it in one undo step', () => {
    const created = applyOnce(example('ecommerce'), setApplicationStructure('n-orders', {
      organization: 'vertical-slice',
      modules,
      dependencyRules: [{ id: 'r-1', fromModuleId: 'm-orders', toModuleId: 'm-pay', rule: 'allowed' }],
      conventions: ['Feature and integration tests per slice'],
    }, ids('app-1')))
    const app = applicationOf(created, 'n-orders')!
    expect(app).toMatchObject({ id: 'app-1', name: 'Order Service', nodeIds: ['n-orders'], organization: 'vertical-slice', organizationDecision: { status: 'confirmed', source: 'user' } })

    // Removing a module drops the rules that name it; delegating removes the organization value.
    const updated = applyOnce(created, setApplicationStructure('n-orders', { organization: 'delegated', modules: [modules[0]!], dependencyRules: app.dependencyRules, conventions: [] }))
    const next = applicationOf(updated, 'n-orders')!
    expect(next.id).toBe('app-1')
    expect(next.organization).toBeUndefined()
    expect(next.organizationDecision).toEqual({ status: 'delegated' })
    expect(next.dependencyRules).toEqual([])
  })
})

describe('quality requirements', () => {
  it('keep a target only when the user confirms the requirement', () => {
    const target = { metric: 'p95 latency', comparator: 'at-most' as const, value: 200, unit: 'ms' }
    const { command } = addQualityRequirement(orders, 'performance-scaling', requirement({ target }), ids('q-1'))
    const added = applyOnce(bareExample('ecommerce'), command)
    expect(added.design.qualityRequirements[0]).toMatchObject({ id: 'q-1', target, decision: { status: 'confirmed', source: 'user' } })

    const open = applyOnce(added, updateQualityRequirement('q-1', requirement({ target, decision: 'unresolved' })))
    expect(open.design.qualityRequirements[0]!.target).toBeUndefined()
    expect(open.design.qualityRequirements[0]!.decision).toEqual({ status: 'unresolved' })

    expect(applyOnce(open, removeQualityRequirement('q-1')).design.qualityRequirements).toEqual([])
  })

  it('are refused when the scope target does not exist', () => {
    const store = createStore(example('ecommerce'))
    const result = store.execute(addQualityRequirement({ level: 'component', targetId: 'missing' }, 'reliability', requirement()).command)
    expect(result.ok).toBe(false)
  })
})

describe('setPattern', () => {
  it('opts a scope in once, updates it and removes it', () => {
    const input = { purpose: 'Survive slow payments', verification: ['Fault test with delayed payments'], decision: 'confirmed' as const }
    const used = applyOnce(bareExample('ecommerce'), setPattern(orders, 'circuit-breaker', input, ids('p-1')))
    expect(used.design.patterns).toEqual([{ id: 'p-1', pattern: 'circuit-breaker', scope: orders, purpose: input.purpose, verification: input.verification, decision: { status: 'confirmed', source: 'user' } }])
    const updated = applyOnce(used, setPattern(orders, 'circuit-breaker', { ...input, decision: 'unresolved' }, ids('p-2')))
    expect(updated.design.patterns).toHaveLength(1)
    expect(updated.design.patterns[0]!.id).toBe('p-1')
    expect(applyOnce(updated, setPattern(orders, 'circuit-breaker', null)).design.patterns).toEqual([])
  })
})

describe('capabilitiesFor', () => {
  const node = (id: string) => example('ecommerce').nodes.find(n => n.id === id)!

  it('lists only catalog options, with unsupported hosting disabled and its reason', () => {
    const choices = capabilitiesFor(node('n-orders'), catalog)
    expect(choices.map(c => c.capability)).toEqual(['language-framework', 'api-communication', 'data-access', 'validation', 'observability', 'async-messaging', 'cache', 'hosting'])
    const hosting = choices.find(c => c.capability === 'hosting')!
    expect(hosting.options.find(o => o.id === 'local')?.disabledReason).toBeUndefined()
    expect(hosting.options.find(o => o.id === 'azure')?.disabledReason).toBeUndefined()
    expect(hosting.options.find(o => o.id === 'aws')?.disabledReason).toBeUndefined()
    expect(hosting.options.find(o => o.id === 'gcp')?.disabledReason).toBeUndefined()
    const targets = catalog.providers.targets.map(t => (t.id === 'gcp' ? { ...t, status: 'roadmap' as const, reason: 'Not in this release.' } : t))
    const limited = capabilitiesFor(node('n-orders'), { ...catalog, providers: { ...catalog.providers, targets } }).find(c => c.capability === 'hosting')!
    expect(limited.options.filter(o => o.disabledReason).map(o => [o.id, o.disabledReason])).toEqual([['gcp', 'Not in this release.']])
    const framework = choices[0]!
    expect(framework.options.map(o => [o.id, o.disabledReason])).toEqual([['net10.0', undefined], ['nodejs-26', undefined], ['python-3.15', undefined], ['java-25', undefined], ['net11.0', undefined], ['nodejs-24', undefined], ['python-3.14', undefined], ['java-21', undefined]])
    expect(choiceLabel(hosting, 'unknown-cloud')).toBe('unknown-cloud (not in the catalog)')
  })

  it('offers a web app only front-end frameworks and web hosting, each option with an HTTPS source', () => {
    const web = { kind: 'webApp', id: 'n-web', name: 'Web', slug: 'web', spec: {}, sim: {} } as unknown as Parameters<typeof capabilitiesFor>[0]
    const choices = capabilitiesFor(web, catalog)
    expect(choices.map(c => [c.capability, c.label])).toEqual([['language-framework', 'Framework'], ['hosting', 'Hosting']])
    expect(choices[0]!.options.map(o => o.label)).toEqual(['React 19', 'Vue 3.5', 'Angular 22', 'Svelte 5', 'Blazor WebAssembly (.NET 10)'])
    expect(choices[0]!.options.some(o => o.label.includes('API'))).toBe(false)
    for (const group of catalog.dependencies.componentChoices) {
      for (const option of group.options) expect(option.source, option.id).toMatch(/^https:\/\//)
    }
  })

  it('shows service rows only for the connections that need them', () => {
    const doc = example('ecommerce')
    const payments = doc.nodes.find(n => n.id === 'n-payments')!
    // Payment Service consumes, writes to its database and calls out, but serves no HTTP and uses no cache.
    expect(capabilitiesFor(payments, catalog, doc).map(c => c.capability)).toEqual(['language-framework', 'data-access', 'observability', 'async-messaging', 'hosting'])
    expect(capabilitiesFor(node('n-orders'), catalog, doc).map(c => c.capability)).toEqual(['language-framework', 'api-communication', 'data-access', 'validation', 'observability', 'async-messaging', 'cache', 'hosting'])
  })

  it('names an external API\'s hosting row for what it is: a local stand-in', () => {
    const external = example('ecommerce').nodes.find(n => n.kind === 'external')!
    expect(capabilitiesFor(external, catalog).map(c => c.label)).toEqual(['Local stand-in'])
  })

  it('offers no code technologies for a database, only hosting', () => {
    const db = example('ecommerce').nodes.find(n => n.kind === 'database')!
    expect(capabilitiesFor(db, catalog).map(c => c.capability)).toEqual(['hosting'])
  })
})

describe('requirementChips', () => {
  it('puts each requirement on what it is about, counts the rest and leaves the document alone', () => {
    let doc = connectAsDraft('n-orders', 'n-payments', { newId: () => 'e-draft' }).command.apply(bareExample('ecommerce'))
    doc = addQualityRequirement(orders, 'reliability', requirement({ requirement: 'Survive payment outages' }), ids('q-1')).command.apply(doc)
    doc = addQualityRequirement({ level: 'system' }, 'reliability', requirement({ requirement: 'Define an RTO', decision: 'unresolved' }), ids('q-2')).command.apply(doc)
    doc = addQualityRequirement({ level: 'connection', targetId: 'e-draft' }, 'security', requirement({ requirement: 'Mutual TLS', decision: 'delegated' }), ids('q-3')).command.apply(doc)
    const frozen = JSON.stringify(doc)
    const chips = requirementChips(doc)
    expect([...chips.nodes]).toEqual([['n-orders', [{ key: 'q-1', label: 'Reliability: Survive payment outages', tone: 'set' }]]])
    expect([...chips.edges]).toEqual([['e-draft', [{ key: 'q-3', label: 'Security: Mutual TLS ·\u00a0left\u00a0to\u00a0the\u00a0agent', tone: 'delegated' }]]])
    expect(chips.elsewhere).toBe(1)
    expect(JSON.stringify(doc)).toBe(frozen)
  })
})

describe('shortened', () => {
  it('cuts between words and never inside one', () => {
    expect(shortened('How reliable the API must be', 40)).toBe('How reliable the API must be')
    expect(shortened('How reliable the API must be', 20)).toBe('How reliable the…')
    expect(shortened('Reliable, fast, and secure', 16)).toBe('Reliable, fast…')
    expect(shortened('Donaudampfschifffahrtsgesellschaft', 10)).toBe('Donaudamp…')
  })
})

describe('reviewChips', () => {
  const item = (topic: string, target: object = { nodeId: 'n-1' }) => ({ key: topic, label: `${topic}: a long sentence · API`, topic, state: 'unresolved' as const, target })
  const labels = (chips: ReturnType<typeof reviewChips>) => [...chips.nodes, ...chips.edges].map(([id, all]) => [id, all.map(c => c.label)])

  it('puts one mark on each item, which names what is open without its sentence', () => {
    expect(labels(reviewChips([item('Hosting'), item('Reliability'), item('Reliability'), item('Security', { edgeId: 'e-1' })])))
      .toEqual([['n-1', ['Hosting, Reliability · undecided']], ['e-1', ['Security · undecided']]])
  })

  it('counts the topics when their names do not fit on the line', () => {
    const [[, [label]]] = labels(reviewChips([item('Language and framework'), item('Data access'), item('Hosting'), item('Security')])) as [[string, [string]]]
    expect(label).toBe('4 undecided')
  })

  it('marks services and stages, and leaves out drafts and what is on no item', () => {
    const open = [{ key: 's', label: 'x', state: 'unconfirmed' as const, target: { serviceId: 'a' } }, { key: 't', label: 'x', state: 'unresolved' as const, target: { stageId: 'b' } }, { ...item('Draft'), state: 'draft' as const }, { key: 'style', label: 'Architecture style', state: 'unresolved' as const }]
    expect(labels(reviewChips(open))).toEqual([['service:a', ['Not confirmed']], ['stage:b', ['Undecided']]])
  })
})

describe('readiness of scoped design items', () => {
  it('names the capability and scope and points at the component', () => {
    const doc = setTechnology(orders, 'hosting', 'unresolved', ids('t-1')).apply(example('ecommerce'))
    const item = assessReadiness(doc, []).open.find(i => i.key === 'technology:t-1')
    expect(item).toEqual({ key: 'technology:t-1', label: 'Hosting · Order Service', topic: 'Hosting', state: 'unresolved', target: { nodeId: 'n-orders' } })
  })
})

describe('structurePreview', () => {
  it('derives an illustrative tree from the organization and modules', async () => {
    const { projectName, structurePreview } = await import('~/studio/structurePreview')
    expect(projectName('order service')).toBe('OrderService')
    expect(projectName('42 things')).toBe('App42Things')
    expect(structurePreview('vertical-slice', 'Orders API', ['Checkout', 'Refunds']).map(l => `${'  '.repeat(l.depth)}${l.name}`)).toEqual([
      'src/', '  OrdersAPI/', '    Features/', '      Checkout/', '      Refunds/', '    Infrastructure/', '    Shared/', 'tests/',
    ])
    expect(structurePreview(undefined, 'Orders', [])).toEqual([])
  })
})

describe('canvas annotations', () => {
  it('put chips on cards and edges and keep edges focusable', async () => {
    const { projectEdges, projectNodes } = await import('~/studio/projection')
    const doc = example('ecommerce')
    const edgeId = doc.edges[0]!.id
    const input = {
      doc,
      issues: [],
      validated: false,
      editable: true,
      previousNodes: new Map(),
      previousEdges: new Map(),
      annotations: {
        nodes: new Map([['n-orders', [{ key: 'k', label: 'Retry · undecided', tone: 'open' as const }]]]),
        edges: new Map([[edgeId, [{ key: 'e', label: 'Mutual TLS', tone: 'set' as const }]]]),
      },
    }
    const nodes = projectNodes(input)
    const orders = nodes.find(n => n.id === 'n-orders')!
    expect(orders.data).toMatchObject({ chips: [{ label: 'Retry · undecided' }] })
    expect(orders.ariaLabel).toMatch(/Retry · undecided$/)
    const edge = projectEdges(input).find(e => e.id === edgeId)!
    expect(edge.data?.chips).toEqual([{ key: 'e', label: 'Mutual TLS', tone: 'set' }])
    expect(edge.domAttributes).toEqual({ tabindex: 0 })
  })
})

describe('editor decision for existing items', () => {
  it('starts a proposed item as not decided and flags it, and keeps other states', async () => {
    const { editorDecision } = await import('~/studio/designCommands')
    expect(editorDecision({ status: 'proposed', source: 'recommendation' })).toEqual({ decision: 'unresolved', wasProposed: true })
    expect(editorDecision({ status: 'confirmed', source: 'user' })).toEqual({ decision: 'confirmed', wasProposed: false })
    expect(editorDecision({ status: 'delegated' })).toEqual({ decision: 'delegated', wasProposed: false })
    expect(editorDecision({ status: 'unresolved' })).toEqual({ decision: 'unresolved', wasProposed: false })
    expect(editorDecision(undefined)).toEqual({ decision: 'confirmed', wasProposed: false })
  })
})

describe('patternApplies', () => {
  it('offers each kind only the patterns that describe it', () => {
    expect(patternApplies('saga', 'database')).toBe(false)
    expect(patternApplies('transactional-outbox', 'cdn')).toBe(false)
    expect(patternApplies('dead-letter-queue', 'broker')).toBe(true)
    expect(patternApplies('retry', 'webApp')).toBe(true)
    expect(patternApplies('rate-limiting', 'gateway')).toBe(true)
    expect(patternApplies('event-sourcing', undefined)).toBe(true)
    expect(patternApplies('cqrs', 'custom')).toBe(true)
    expect(patternApplies('least-privilege-tools', 'agent')).toBe(true)
    expect(patternApplies('least-privilege-tools', 'service')).toBe(false)
    expect(patternApplies('saga', 'agent')).toBe(false)
  })

  it('offers the AI patterns only in a design with an AI component', () => {
    const store = createStore(blank())
    expect(patternOffered('token-budget', undefined, store.document.value)).toBe(false)
    expect(patternOffered('token-budget', 'service', store.document.value)).toBe(false)
    expect(patternOffered('retry', 'service', store.document.value)).toBe(true)
    store.execute(addNode('modelProvider', { x: 0, y: 0 }).command)
    expect(patternOffered('token-budget', undefined, store.document.value)).toBe(true)
    expect(patternOffered('token-budget', 'service', store.document.value)).toBe(true)
    expect(patternOffered('token-budget', 'database', store.document.value)).toBe(false)
  })
})
