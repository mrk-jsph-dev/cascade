import { describe, expect, it } from 'vitest'
import {
  checkIntegrity, copyDocument, createBlankDocument, exportFileName, importDocument, serializeDocument,
  summarizeDocument, validateDocumentSchema,
} from '../src'
import { CURRENT_DOCUMENTS, readDocument, readText } from './helpers'

const provenance = { app: '0.1.0', engine: '0.1.0' }

describe('shipped documents', () => {
  it('include the four examples and the fixtures', () => {
    expect(CURRENT_DOCUMENTS.filter(path => path.startsWith('examples/'))).toHaveLength(4)
    expect(CURRENT_DOCUMENTS).toContain('fixtures/full.cascade.json')
  })

  it.each(CURRENT_DOCUMENTS)('%s is schema-valid with intact references', async (path) => {
    const result = await validateDocumentSchema(readDocument(path))
    expect(result).toMatchObject({ valid: true })
    expect(checkIntegrity(readDocument(path))).toEqual([])
  })

  it('text sizes are whole pixels from 8 to 96, and typefaces are sans, serif or mono', async () => {
    const withLabel = (style: unknown) => {
      const doc = readDocument('fixtures/annotations.cascade.json') as unknown as { nodes: Array<{ style?: unknown }> }
      doc.nodes[0]!.style = style
      return doc as unknown as Parameters<typeof validateDocumentSchema>[0]
    }
    for (const style of [{ fontSize: 8 }, { fontSize: 96 }, { fontFamily: 'mono' }]) {
      expect(await validateDocumentSchema(withLabel(style))).toMatchObject({ valid: true })
    }
    for (const style of [{ fontSize: 7 }, { fontSize: 97 }, { fontSize: 12.5 }, { fontSize: 'l' }, { fontFamily: 'cursive' }]) {
      expect(await validateDocumentSchema(withLabel(style))).toMatchObject({ valid: false })
    }
  })

  it.each(CURRENT_DOCUMENTS)('%s is in canonical serialized form', (path) => {
    const text = readText(path)
    expect(serializeDocument(JSON.parse(text))).toBe(text)
  })

  it('the starter template is three illustrative components with one open choice of each kind', () => {
    const doc = readDocument('templates/starter.cascade.json')
    expect(doc.nodes.map(n => `${n.kind} ${n.name}`)).toEqual(['webApp Web app', 'service API', 'database Database'])
    expect(doc.edges.map(e => `${e.kind} ${e.source.nodeId}>${e.target.nodeId}`)).toEqual(['uses n-web>n-api', 'persistence n-api>n-db'])
    expect(doc.style).toBeNull()
    expect(doc.design.components.map(c => c.responsibilities)).toEqual([
      ['Illustrative: the browser front end people use.'],
      ['Illustrative: answers the web app\'s requests and keeps its data in the database.'],
      ['Illustrative: stores the API\'s data.'],
    ])
    expect(doc.design.technologies).toEqual([expect.objectContaining({ capability: 'hosting', choice: 'local', scope: { level: 'component', targetId: 'n-api' }, decision: { status: 'proposed', source: 'default' } })])
    expect(doc.design.qualityRequirements).toEqual([expect.objectContaining({ attribute: 'reliability', decision: { status: 'unresolved', rationale: 'Illustrative example' } })])
    expect(doc.design.qualityRequirements[0]!.target).toBeUndefined()
  })

  it('examples include operations, contracts and at least two scenarios each', () => {
    for (const path of CURRENT_DOCUMENTS.filter(p => p.startsWith('examples/'))) {
      const doc = readDocument(path)
      const operations = doc.nodes.flatMap(node => (node.kind === 'service' || node.kind === 'worker' ? node.spec.operations : []))
      expect(operations.length, path).toBeGreaterThan(0)
      expect(doc.contracts.length, path).toBeGreaterThan(0)
      expect(doc.simulation.scenarios.length, path).toBeGreaterThanOrEqual(2)
      expect(doc.pages.flatMap(page => page.layout.nodes).map(p => p.nodeId).sort(), path).toEqual(doc.nodes.map(n => n.id).sort())
    }
  })

  it('example operations that write to a database and publish use the transactional outbox', () => {
    for (const path of CURRENT_DOCUMENTS.filter(p => p.startsWith('examples/'))) {
      for (const node of readDocument(path).nodes) {
        if (node.kind !== 'service' && node.kind !== 'worker') continue
        for (const operation of node.spec.operations) {
          const writes = operation.steps.some(step => step.type === 'query' && step.mode === 'write')
          for (const step of operation.steps) {
            if (step.type === 'publish' && writes) expect(step.delivery, `${path} ${operation.name}`).toBe('transactional-outbox')
          }
        }
      }
    }
  })
})

describe('createBlankDocument', () => {
  it('produces a valid document with one baseline scenario', async () => {
    const doc = createBlankDocument({ name: 'Shop', style: 'microservices', provenance, now: new Date('2026-12-15T10:00:00Z') })
    expect(await validateDocumentSchema(doc)).toMatchObject({ valid: true })
    expect(checkIntegrity(doc)).toEqual([])
    expect(doc.createdAt).toBe('2026-12-15T10:00:00.000Z')
    expect(doc.simulation.activeScenarioId).toBe(doc.simulation.scenarios[0]!.id)
  })
})

describe('copyDocument', () => {
  it('assigns a new id and timestamps and shares no objects with the source', async () => {
    const source = readDocument('examples/ecommerce.cascade.json')
    const copy = copyDocument(source, { name: 'My shop', provenance, now: new Date('2027-01-01T00:00:00Z'), id: 'copy-1' })
    expect(copy).toMatchObject({ id: 'copy-1', name: 'My shop', createdAt: '2027-01-01T00:00:00.000Z', updatedAt: '2027-01-01T00:00:00.000Z' })
    expect(copy.nodes).toEqual(source.nodes)
    expect(copy.nodes).not.toBe(source.nodes)
    copy.nodes[0]!.name = 'Changed'
    expect(source.nodes[0]!.name).not.toBe('Changed')
    expect((await importDocument(serializeDocument(copy))).ok).toBe(true)
  })
})

describe('exportFileName', () => {
  it('derives a safe file name from the document name', () => {
    const doc = createBlankDocument({ name: 'Café / Orders: v2 ', style: 'microservices', provenance })
    expect(exportFileName(doc)).toBe('cafe-orders-v2.cascade.json')
    expect(exportFileName({ ...doc, name: '✓✓' })).toBe('architecture.cascade.json')
    expect(exportFileName({ name: '--Orders--' })).toBe('orders.cascade.json')
    // Runs in linear time on hostile input.
    expect(exportFileName({ name: `a${'-'.repeat(100_000)}b` })).toBe('a-b.cascade.json')
  })
})

describe('summarizeDocument', () => {
  it('counts nodes by kind', () => {
    const summary = summarizeDocument(readDocument('examples/ecommerce.cascade.json'))
    expect(summary).toMatchObject({ nodes: 13, edges: 13, scenarios: 2 })
    expect(summary.byKind).toMatchObject({ service: 3, database: 3, broker: 1, trafficSource: 1, webApp: 1, mobileApp: 1 })
  })
})
