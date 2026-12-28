import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { describe, expect, it } from 'vitest'
import { createBlankDocument, type CascadeDocument } from '@cascade/model'
import { PREVIEW_NODE_HEIGHT, PREVIEW_NODE_WIDTH, previewGeometry, serviceIdWords } from '~/utils/architecturePreview'

const require = createRequire(import.meta.url)
const example = JSON.parse(readFileSync(require.resolve('@cascade/model/examples/ecommerce.cascade.json'), 'utf8')) as CascadeDocument

describe('previewGeometry', () => {
  it('places every node at its layout position and draws every edge', () => {
    const geometry = previewGeometry(example)
    expect(geometry.nodes).toHaveLength(example.nodes.length)
    expect(geometry.edges).toHaveLength(example.edges.length)
    const gateway = geometry.nodes.find(n => n.id === 'n-gateway')!
    expect(gateway).toMatchObject({ x: 260, y: 240, tone: 'neutral' })
    expect(geometry.nodes.find(n => n.id === example.nodes.find(m => m.kind === 'database')!.id)!.tone).toBe('storage')
  })

  it('routes edges between facing box sides and dashes messaging edges', () => {
    const geometry = previewGeometry(example)
    const http = geometry.edges.find(e => e.id === 'e-shoppers-gateway')!
    // Shoppers at x 0 and the gateway at x 260 share a row: the edge runs between facing sides.
    const y = 240 + PREVIEW_NODE_HEIGHT / 2
    expect(http).toMatchObject({ path: `M${PREVIEW_NODE_WIDTH} ${y}H230V${y}H260`, dashed: false })
    expect(geometry.edges.find(e => e.id === 'e-orders-publish')!.dashed).toBe(true)
  })

  it('frames all nodes in the view box with padding', () => {
    const [x, y, width, height] = previewGeometry(example).viewBox.split(' ').map(Number)
    // The leftmost cards (traffic source, web storefront, mobile app) share the column at x = 0.
    expect(x).toBe(0 - 40)
    expect(y).toBe(-40)
    expect(x! + width!).toBe(1340 + PREVIEW_NODE_WIDTH + 40)
    expect(y! + height!).toBe(420 + PREVIEW_NODE_HEIGHT + 40)
  })

  it('lays out nodes without stored positions below the others', () => {
    const page = example.pages[0]!
    const doc = { ...example, pages: [{ ...page, layout: { ...page.layout, nodes: page.layout.nodes.slice(1) } }] }
    const first = previewGeometry(doc).nodes[0]!
    expect(first.y).toBe(420 + 160)
  })

  it('handles an empty document', () => {
    const geometry = previewGeometry(createBlankDocument({ name: 'x', style: 'microservices', provenance: { app: '0', engine: '0' } }))
    expect(geometry).toMatchObject({ nodes: [], edges: [] })
  })

  it('draws the services of a cloud design and the stages of a pipeline', () => {
    const load = (name: string) => JSON.parse(readFileSync(require.resolve(`@cascade/model/fixtures/readiness/${name}.cascade.json`), 'utf8')) as CascadeDocument
    const cloud = load('cloud-only')
    expect(previewGeometry(cloud).nodes).toHaveLength(cloud.design.delivery.services.length)
    expect(previewGeometry(cloud).edges).toHaveLength(cloud.design.delivery.connections.length)
    const { stages } = load('pipeline-only').design.delivery.pipeline
    expect(previewGeometry(load('pipeline-only')).nodes.map(n => n.name)).toEqual(stages.map(s => s.name))
    expect(previewGeometry(load('delivery'), 'pipeline').nodes).toHaveLength(load('delivery').design.delivery.pipeline.stages.length)
  })
})

describe('serviceIdWords', () => {
  it.each([
    ['gcp-vpc', 'VPC'],
    ['azure-container-apps', 'Container Apps'],
    ['gcp-cloud-run-functions', 'Cloud Run functions'],
    ['azure-functions-flex-consumption', 'Functions Flex Consumption'],
    ['aws-rds-postgresql', 'RDS PostgreSQL'],
  ])('tells %s as "%s"', (id, words) => {
    expect(serviceIdWords(id)).toBe(words)
  })

  it('writes each word as the catalog does', () => {
    const catalog = JSON.parse(readFileSync(new URL('../../../../catalog/providers.json', import.meta.url), 'utf8')) as { targets: Array<{ services?: Array<{ id: string, label: string }> }> }
    const services = catalog.targets.flatMap(target => target.services ?? [])
    expect(services.length).toBeGreaterThan(70)
    const different = services.flatMap(({ id, label }) => serviceIdWords(id).split(' ')
      // The first word starts a name, so it is a capital even where the catalog has it further on.
      .filter((word, index) => index > 0 || word !== word[0]!.toUpperCase() + word.slice(1).toLowerCase())
      .filter(word => label.toLowerCase().includes(word.toLowerCase()) && !label.includes(word))
      .map(word => `${id}: ${word} (${label})`))
    // "Platform" is a capital in Identity Platform and not here; one rule cannot write both.
    expect(different).toEqual(['google-gemini-platform: Platform (Gemini platform (Google Cloud))'])
    // A word in capitals in the catalog must not become an ordinary word here.
    const capitals = services.flatMap(({ id, label }) => serviceIdWords(id).split(' ')
      .filter(word => (label.match(/\b[A-Z]{2,}\b/g) ?? []).some(c => c !== word && c.toLowerCase() === word.toLowerCase()))
      .map(word => `${id}: ${word} (${label})`))
    expect(capitals).toEqual([])
  })
})
