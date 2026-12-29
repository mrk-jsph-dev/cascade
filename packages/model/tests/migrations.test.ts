import { readdirSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import {
  checkIntegrity, CURRENT_SCHEMA_VERSION, MIGRATIONS, migrateDocument, serializeDocument, UnsupportedVersionError, validateDocumentSchema, type CascadeDocument,
} from '../src'
import { readDocument, readText } from './helpers'

describe('migrateDocument', () => {
  it.each(readdirSync(new URL('../fixtures/released', import.meta.url)))('opens %s, saved by a released version, with every part in its place', async (file) => {
    const saved = JSON.parse(readText(`fixtures/released/${file}`)) as CascadeDocument
    const result = migrateDocument(structuredClone(saved))
    const doc = result.document as CascadeDocument
    expect(result.toVersion).toBe(CURRENT_SCHEMA_VERSION)
    expect(await validateDocumentSchema(doc)).toMatchObject({ valid: true })
    expect(checkIntegrity(doc)).toEqual([])
    expect(doc.nodes.map(n => n.name)).toEqual(saved.nodes.map(n => n.name))
    expect(doc.pages.map(p => p.name)).toEqual(saved.pages.map(p => p.name))
    expect(doc.pages.map(p => p.layout.nodes)).toEqual(saved.pages.map(p => p.layout.nodes))
  })

  it('adds no empty settings to a connection that had none', () => {
    const v7 = JSON.parse(readText('fixtures/full.v7.cascade.json')) as { edges: Array<Record<string, unknown>>, nodes: Array<{ id: string, kind: string }> }
    const gateway = v7.nodes.find(n => n.kind === 'gateway')!.id
    v7.edges = [{ id: 'e', kind: 'http', source: { nodeId: gateway }, target: { nodeId: v7.nodes[0]!.id } }]
    const doc = migrateDocument(v7).document as CascadeDocument
    expect(Object.hasOwn(doc.edges[0]!, 'spec')).toBe(false)
  })

  it('has one migration per schema version', () => {
    expect(MIGRATIONS).toHaveLength(CURRENT_SCHEMA_VERSION)
  })

  it('upgrades version 0 keyed layout and overrides to ordered arrays', () => {
    const v0 = JSON.parse(readText('fixtures/full.v0.cascade.json')) as unknown
    const before = structuredClone(v0)
    const result = migrateDocument(v0, MIGRATIONS.slice(0, 1))
    expect(result).toMatchObject({ fromVersion: 0, toVersion: 1 })
    // Arrays follow node order even though the version 0 maps were keyed in reverse order, and
    // fractional coordinates are rounded.
    expect(serializeDocument(result.document as CascadeDocument)).toBe(readText('fixtures/full.v1.cascade.json'))
    expect(v0).toEqual(before)
  })

  it('upgrades version 1 by adding an empty design and keeping the style as inherited', () => {
    const v1 = JSON.parse(readText('fixtures/full.v1.cascade.json')) as Record<string, unknown>
    const before = structuredClone(v1)
    const result = migrateDocument(v1, MIGRATIONS.slice(0, 2))
    expect(result).toMatchObject({ fromVersion: 1, toVersion: 2 })
    expect(serializeDocument(result.document as CascadeDocument)).toBe(readText('fixtures/full.v2.cascade.json'))
    const doc = result.document as CascadeDocument
    expect(doc.style).toBe(v1.style)
    expect(doc.design.system.styleDecision).toEqual({ status: 'proposed', source: 'inherited' })
    // Nothing is inferred: simulation values do not become quality targets, and the scaffold's
    // implementation options are not copied into technology selections.
    expect(doc.design.qualityRequirements).toEqual([])
    expect(doc.design.technologies).toEqual([])
    const { design: _design, schemaVersion: _version, ...rest } = doc
    const { schemaVersion: _oldVersion, ...oldRest } = before
    expect(rest).toEqual(oldRest)
    expect(v1).toEqual(before)
  })

  it('upgrades version 2 by adding an empty delivery design and nothing else', () => {
    const v2 = JSON.parse(readText('fixtures/full.v2.cascade.json')) as Record<string, unknown>
    const before = structuredClone(v2)
    const result = migrateDocument(v2, MIGRATIONS.slice(0, 3))
    expect(result).toMatchObject({ fromVersion: 2, toVersion: 3 })
    expect(serializeDocument(result.document as CascadeDocument)).toBe(readText('fixtures/full.v3.cascade.json'))
    const doc = result.document as CascadeDocument
    // The scaffold's deployment profile is not a deployment decision, so nothing is read from it.
    expect(doc.design.delivery).toEqual({
      targetDecision: { status: 'unresolved' },
      environments: [],
      resources: [],
      pipeline: { platformDecision: { status: 'unresolved' }, stages: [] },
    })
    expect(doc.implementation).toEqual(before.implementation)
    const { delivery: _delivery, ...design } = doc.design
    expect(design).toEqual(before.design)
    expect(v2).toEqual(before)
  })

  it('leaves a version 2 design that is not an object for the schema validator', () => {
    expect(migrateDocument({ schemaVersion: 2, design: 'nonsense' }, MIGRATIONS.slice(0, 3)).document).toEqual({ schemaVersion: 3, design: 'nonsense' })
  })

  it('upgrades version 3 by moving the layout into one Overview page and nothing else', () => {
    const v3 = JSON.parse(readText('fixtures/full.v3.cascade.json')) as Record<string, unknown>
    const before = structuredClone(v3)
    const result = migrateDocument(v3, MIGRATIONS.slice(0, 4))
    expect(result).toMatchObject({ fromVersion: 3, toVersion: 4 })
    // Byte-identical to the version 4 fixture, so pages sits where layout was (schema order).
    expect(serializeDocument(result.document as CascadeDocument)).toBe(readText('fixtures/full.v4.cascade.json'))
    const doc = result.document as CascadeDocument
    expect(doc.pages).toEqual([{ id: 'overview', name: 'Overview', kind: 'architecture', layout: before.layout, annotations: [] }])
    const { pages: _pages, schemaVersion: _version, ...rest } = doc
    const { layout: _layout, schemaVersion: _oldVersion, ...oldRest } = before
    expect(rest).toEqual(oldRest)
    expect(Object.keys(doc)).not.toContain('layout')
    expect(v3).toEqual(before)
  })

  it('round-trips a migrated version 3 document through serialization unchanged', () => {
    const migrated = migrateDocument(JSON.parse(readText('fixtures/full.v3.cascade.json'))).document as CascadeDocument
    const again = migrateDocument(JSON.parse(serializeDocument(migrated)))
    expect(again).toMatchObject({ fromVersion: CURRENT_SCHEMA_VERSION, toVersion: CURRENT_SCHEMA_VERSION })
    expect(again.document).toEqual(migrated)
  })

  it('carries a version 3 layout that is not an object into the page for the schema validator', () => {
    expect(migrateDocument({ schemaVersion: 3, layout: 'nonsense' }, MIGRATIONS.slice(0, 4)).document).toEqual({
      schemaVersion: 4,
      pages: [{ id: 'overview', name: 'Overview', kind: 'architecture', layout: 'nonsense', annotations: [] }],
    })
  })

  it('upgrades version 4 by changing the version number and nothing else', () => {
    const text = readText('fixtures/full.v4.cascade.json')
    const result = migrateDocument(JSON.parse(text), MIGRATIONS.slice(0, 5))
    expect(result).toMatchObject({ fromVersion: 4, toVersion: 5 })
    expect(serializeDocument(result.document as CascadeDocument)).toBe(text.replace('"schemaVersion": 4,', '"schemaVersion": 5,'))
    expect(readText('fixtures/full.v5.cascade.json')).toBe(serializeDocument(result.document as CascadeDocument))
  })

  it('upgrades version 5 by turning each hosting entry into a service of the same component', () => {
    const delivery = (resources: unknown) => ({ schemaVersion: 5, design: { summary: 'kept', delivery: { targetDecision: { status: 'unresolved' }, environments: [], resources, pipeline: { stages: [] } } } })
    const v5 = delivery([
      { nodeId: 'n-api', mappingId: 'azure-container-apps', decision: { status: 'confirmed', source: 'user' }, scaling: { minReplicas: 1, maxReplicas: 3 }, ingress: 'internal' },
      { nodeId: 'n-db', mappingId: 'azure-sql-database', decision: { status: 'proposed', source: 'recommendation' } },
      { nodeId: 'n-open', decision: { status: 'unresolved' } },
      { nodeId: 'n-agent', decision: { status: 'delegated' } },
    ])
    const before = structuredClone(v5)
    const result = migrateDocument(v5, MIGRATIONS.slice(0, 6))
    expect(result).toMatchObject({ fromVersion: 5, toVersion: 6 })
    // Compared as text, because the property order has to be the schema's.
    expect(JSON.stringify(result.document)).toBe(JSON.stringify({
      schemaVersion: 6,
      design: {
        summary: 'kept',
        delivery: {
          targetDecision: { status: 'unresolved' },
          environments: [],
          services: [
            { id: 'n-api', mappingId: 'azure-container-apps', decision: { status: 'confirmed', source: 'user' }, nodeIds: ['n-api'], scaling: { minReplicas: 1, maxReplicas: 3 }, ingress: 'internal', environments: [] },
            { id: 'n-db', mappingId: 'azure-sql-database', decision: { status: 'proposed', source: 'recommendation' }, nodeIds: ['n-db'], environments: [] },
            { id: 'n-open', decision: { status: 'unresolved' }, nodeIds: ['n-open'], environments: [] },
            { id: 'n-agent', decision: { status: 'delegated' }, nodeIds: ['n-agent'], environments: [] },
          ],
          connections: [],
          pipeline: { stages: [] },
        },
      },
    }))
    expect(v5).toEqual(before)
    expect(migrateDocument(delivery('nonsense')).document).toMatchObject({ design: { delivery: { services: 'nonsense' } } })
    expect(migrateDocument(delivery([1])).document).toMatchObject({ design: { delivery: { services: [1] } } })
  })

  it('upgrades version 6 by changing the version number and nothing else', () => {
    const text = readText('fixtures/full.v6.cascade.json')
    const result = migrateDocument(JSON.parse(text), MIGRATIONS.slice(0, 7))
    expect(result).toMatchObject({ fromVersion: 6, toVersion: 7 })
    expect(serializeDocument(result.document as CascadeDocument)).toBe(text.replace('"schemaVersion": 6,', '"schemaVersion": 7,'))
  })

  it('upgrades version 7 by removing page kinds and the simulation values nobody chose', () => {
    const v7 = {
      schemaVersion: 7,
      nodes: [
        { kind: 'gateway', id: 'n-gw', spec: {}, sim: { latency: { type: 'lognormal', p50Us: 500, p99Us: 3000 } } },
        { kind: 'cache', id: 'n-cache', spec: { ttlMs: 300_000 }, sim: { latency: { type: 'uniform', maxUs: 900, minUs: 200 }, hitProbability: 0.85 } },
        { kind: 'database', id: 'n-db', spec: { family: 'postgresql', poolSize: 40 }, sim: { readLatency: { type: 'constant', us: 5 }, writeLatency: { type: 'constant', us: 9 } } },
        { kind: 'broker', id: 'n-broker', spec: { channels: [{ id: 'c', name: 'c', capacity: 10_000, overflow: 'dropOldest', maxDeliveries: 5 }] }, sim: { deliveryLatency: { type: 'lognormal', p50Us: 2000, p99Us: 15_000 } } },
        { kind: 'custom', id: 'n-x', spec: {}, sim: {} },
      ],
      edges: [
        { kind: 'http', id: 'e-1', source: { nodeId: 'n-gw' }, target: { nodeId: 'n-x' }, spec: { timeoutMs: 3000 }, sim: { networkLatency: { type: 'uniform', minUs: 300, maxUs: 1200 } } },
        { kind: 'http', id: 'e-2', source: { nodeId: 'n-x' }, target: { nodeId: 'n-gw' }, spec: { timeoutMs: 3000 }, sim: {} },
      ],
      pages: [{ id: 'p', name: 'Cloud', kind: 'cloud', layout: { nodes: [], services: [] }, annotations: [] }],
      simulation: { scenarios: [{ id: 'baseline', traffic: [], faults: [] }], activeScenarioId: 'baseline' },
      design: {},
    }
    const before = structuredClone(v7)
    expect(JSON.stringify(migrateDocument(v7).document)).toBe(JSON.stringify({
      schemaVersion: 8,
      nodes: [
        { kind: 'gateway', id: 'n-gw', spec: {} },
        { kind: 'cache', id: 'n-cache', spec: {} },
        { ...before.nodes[2]! },
        { kind: 'broker', id: 'n-broker', spec: { channels: [{ id: 'c', name: 'c', overflow: 'dropOldest', maxDeliveries: 5 }] } },
        { kind: 'custom', id: 'n-x', spec: {} },
      ],
      edges: [
        { kind: 'http', id: 'e-1', source: { nodeId: 'n-gw' }, target: { nodeId: 'n-x' }, spec: {} },
        // A timeout on a connection that no gateway starts was typed by someone, so it stays.
        { kind: 'http', id: 'e-2', source: { nodeId: 'n-x' }, target: { nodeId: 'n-gw' }, spec: { timeoutMs: 3000 } },
      ],
      pages: [{ id: 'p', name: 'Cloud', layout: { nodes: [], services: [] }, annotations: [] }],
      design: {},
    }))
    expect(v7).toEqual(before)
    // Scenarios somebody set up stay in the file.
    const used = { schemaVersion: 7, simulation: { scenarios: [{ id: 's', traffic: [{}], faults: [] }] } }
    expect(migrateDocument(used).document).toEqual({ ...used, schemaVersion: 8 })
  })

  it('upgrades the version 7 fixture to the current one', () => {
    const result = migrateDocument(JSON.parse(readText('fixtures/full.v7.cascade.json')))
    expect(result).toMatchObject({ fromVersion: 7, toVersion: 8 })
    expect(serializeDocument(result.document as CascadeDocument)).toBe(readText('fixtures/full.cascade.json'))
  })

  it('upgrades the version 5 fixture to the current one', () => {
    const result = migrateDocument(JSON.parse(readText('fixtures/full.v5.cascade.json')))
    expect(serializeDocument(result.document as CascadeDocument)).toBe(readText('fixtures/full.cascade.json'))
  })

  it('upgrades version 0 through every step to the current version', () => {
    const v0 = JSON.parse(readText('fixtures/full.v0.cascade.json')) as unknown
    const result = migrateDocument(v0)
    expect(result).toMatchObject({ fromVersion: 0, toVersion: CURRENT_SCHEMA_VERSION })
    expect(serializeDocument(result.document as CascadeDocument)).toBe(readText('fixtures/full.cascade.json'))
  })

  it('leaves current documents unchanged', () => {
    const doc = readDocument('fixtures/full.cascade.json')
    expect(migrateDocument(doc)).toEqual({ document: doc, fromVersion: CURRENT_SCHEMA_VERSION, toVersion: CURRENT_SCHEMA_VERSION })
  })

  it('places keys missing from the node list after the known ones, sorted', () => {
    const result = migrateDocument({
      schemaVersion: 0,
      nodes: [{ id: 'b' }, { id: 'a' }],
      layout: { nodes: { z: { x: 1, y: 1 }, a: { x: 2, y: 2 }, y: { x: 3, y: 3 }, b: { x: 4, y: 4 } } },
    }, MIGRATIONS.slice(0, 1))
    const layout = (result.document as { layout: { nodes: Array<{ nodeId: string }> } }).layout
    expect(layout.nodes.map(p => p.nodeId)).toEqual(['b', 'a', 'y', 'z'])
  })

  it('leaves unrecognised shapes for the schema validator to report', () => {
    const result = migrateDocument({ schemaVersion: 0, layout: 'nonsense', implementation: { overrides: [1] } }, MIGRATIONS.slice(0, 1))
    expect(result.document).toEqual({ schemaVersion: 1, layout: 'nonsense', implementation: { overrides: [1] } })
  })

  it.each([
    [CURRENT_SCHEMA_VERSION + 1, /newer version of Cascade/],
    [-1, /Unknown schema version/],
    [0.5, /Unknown schema version/],
    ['1', /Unknown schema version/],
    [undefined, /Unknown schema version/],
  ])('rejects schema version %j', (version, message) => {
    expect(() => migrateDocument({ schemaVersion: version })).toThrow(UnsupportedVersionError)
    expect(() => migrateDocument({ schemaVersion: version })).toThrow(message)
  })
})
