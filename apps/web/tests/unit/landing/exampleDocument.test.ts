import { readFileSync } from 'node:fs'
import { checkIntegrity, validateDocumentSchema } from '@cascade/model'
import { describe, expect, it } from 'vitest'
import { EXAMPLE_DOCUMENT, FRAMED_LAYOUT, NARROW_LAYOUT } from '~/landing/exampleDocument'
import { edgeKindFor } from '~/studio/connectionRules'

const read = (path: string) => readFileSync(new URL(path, import.meta.url), 'utf8')

describe('landing example document', () => {
  it('is a valid Cascade document with no integrity issues', async () => {
    const result = await validateDocumentSchema(structuredClone(EXAMPLE_DOCUMENT))
    expect(result.valid ? [] : result.issues).toEqual([])
    expect(checkIntegrity(EXAMPLE_DOCUMENT)).toEqual([])
  })

  it('equals its JSON copy, which the engine tests validate', () => {
    // engine/tests/Cascade.Planning.Tests/LandingExampleTests.cs runs the engine validator on this
    // copy and pins its exact issues. After changing the example, rewrite the copy with
    // node --experimental-strip-types -e "import('./app/landing/exampleDocument.ts').then(m => process.stdout.write(JSON.stringify(m.EXAMPLE_DOCUMENT, null, 2) + '\\n'))" > tests/fixtures/landing-example.cascade.json
    expect(read('../../fixtures/landing-example.cascade.json')).toBe(`${JSON.stringify(EXAMPLE_DOCUMENT, null, 2)}\n`)
  })

  it('uses only the connection kinds the matrix derives for each pair', () => {
    const kindOf = new Map(EXAMPLE_DOCUMENT.nodes.map(node => [node.id, node.kind]))
    for (const edge of EXAMPLE_DOCUMENT.edges) {
      const check = edgeKindFor(kindOf.get(edge.source.nodeId)!, kindOf.get(edge.target.nodeId)!)
      expect(check.ok && check.kind, edge.id).toBe(edge.kind)
    }
    expect(EXAMPLE_DOCUMENT.edges.map(edge => edge.kind)).toEqual(['http', 'persistence', 'publish', 'consume', 'consume'])
  })

  it('shows the same components as the static fallback illustration', () => {
    const illustration = read('../../../app/components/brand/ArchitectureIllustration.vue')
    const labels = [...illustration.matchAll(/title: '([^']+)'/g)].map(match => match[1])
    // The illustration names the database by its technology; the document names it Orders DB.
    expect(labels).toEqual(['API Gateway', 'Order Service', 'PostgreSQL', 'Message broker', 'Payment Service', 'Inventory Service'])
    expect(EXAMPLE_DOCUMENT.nodes.map(node => node.name)).toEqual(['API Gateway', 'Order Service', 'Orders DB', 'Message broker', 'Payment Service', 'Inventory Service'])
    const database = EXAMPLE_DOCUMENT.nodes.find(node => node.kind === 'database')
    expect(database?.kind === 'database' && database.spec.family).toBe('postgresql')
  })

  it('names a database technology the embedded catalog supports', () => {
    expect(read('../../../../../catalog/catalog.json')).toContain('"Npgsql.EntityFrameworkCore.PostgreSQL"')
    expect(read('../../../../../catalog/providers.json')).toContain('"database:postgresql"')
  })

  it('has a position in every layout for every component', () => {
    const ids = EXAMPLE_DOCUMENT.nodes.map(node => node.id).sort()
    expect(EXAMPLE_DOCUMENT.pages[0]!.layout.nodes.map(p => p.nodeId).sort()).toEqual(ids)
    expect(Object.keys(NARROW_LAYOUT).sort()).toEqual(ids)
    expect(Object.keys(FRAMED_LAYOUT).sort()).toEqual(ids)
  })
})
