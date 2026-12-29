import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { describe, expect, it } from 'vitest'
import { createBlankDocument, type CascadeDocument } from '@cascade/model'
import { nameLines, previewGeometry, serviceIdWords } from '~/utils/architecturePreview'

const require = createRequire(import.meta.url)
const example = JSON.parse(readFileSync(require.resolve('@cascade/model/examples/ecommerce.cascade.json'), 'utf8')) as CascadeDocument

describe('previewGeometry', () => {
  it('places every node at its layout position and draws every edge', () => {
    const geometry = previewGeometry(example)
    expect(geometry.nodes).toHaveLength(example.nodes.length)
    expect(geometry.edges).toHaveLength(example.edges.length)
    const gateway = geometry.nodes.find(n => n.id === 'component:n-gateway')!
    expect(gateway).toMatchObject({ x: 260, y: 240, width: 240, height: 72, tone: 'neutral' })
    expect(geometry.nodes.find(n => n.id === `component:${example.nodes.find(m => m.kind === 'database')!.id}`)!.tone).toBe('storage')
  })

  it('routes edges between facing box sides and dashes messaging edges', () => {
    const { nodes, edges } = previewGeometry(example)
    const [web, gateway] = [nodes.find(n => n.id === 'component:n-web-storefront')!, nodes.find(n => n.id === 'component:n-gateway')!]
    const edge = edges.find(e => e.id === 'e-storefront-gateway')!
    expect(edge.dashed).toBe(false)
    expect(edge.path.startsWith(`M${web.x + web.width} ${web.y + web.height / 2}`)).toBe(true)
    expect(edge.path.endsWith(`H${gateway.x}`)).toBe(true)
    expect(edges.find(e => e.id === 'e-orders-publish')!.dashed).toBe(true)
  })

  it('frames everything in the view box with padding, at the sizes the page gives', () => {
    const box = (doc: CascadeDocument) => previewGeometry(doc).viewBox.split(' ').map(Number)
    const [x, y, width, height] = box(example)
    const cards = previewGeometry(example).nodes
    expect([x, y]).toEqual([Math.min(...cards.map(c => c.x)) - 40, Math.min(...cards.map(c => c.y)) - 40])
    expect([x! + width!, y! + height!]).toEqual([Math.max(...cards.map(c => c.x + c.width)) + 40, Math.max(...cards.map(c => c.y + c.height)) + 40])
    const page = example.pages[0]!
    const wider = { ...example, pages: [{ ...page, layout: { ...page.layout, nodes: page.layout.nodes.map(n => ({ ...n, width: 2000, height: 72 })) } }] }
    expect(box(wider)[2]).toBeGreaterThan(width!)
  })

  it('draws boxes, texts, arrows and pen strokes', () => {
    const annotations: CascadeDocument['pages'][number]['annotations'] = [
      { id: 'a', shape: 'rectangle', x: 0, y: 0, width: 160, height: 80, text: 'Checkout\nlater' },
      { id: 'b', shape: 'arrow', points: [{ x: 160, y: 40 }, { x: 300, y: 40 }], text: '' },
      { id: 'c', shape: 'draw', points: [{ x: 0, y: 200 }, { x: 9, y: 209 }], text: '' },
    ]
    const doc = createBlankDocument({ name: 'x', style: null, provenance: { app: '0', engine: '0' } })
    const { nodes, edges, viewBox } = previewGeometry({ ...doc, pages: [{ ...doc.pages[0]!, annotations }] })
    expect(nodes).toMatchObject([{ name: 'Checkout', width: 160, height: 80, drawn: 'rectangle' }])
    expect(edges.map(e => [e.path, e.plain ?? false])).toEqual([['M160 40L300 40', false], ['M0 200L9 209', true]])
    expect(viewBox).toBe('-40 -40 380 289')
  })

  it('draws a closed group as one card, with its lines ending there', () => {
    const page = example.pages[0]!
    const { nodes, edges } = previewGeometry({ ...example, pages: [{ ...page, layout: { ...page.layout, groups: page.layout.groups.map(g => ({ ...g, collapsed: true as const })) } }] })
    expect(nodes.filter(n => n.id.startsWith('group:'))).toMatchObject([{ name: 'Payments', width: 240, height: 72 }])
    expect(nodes).toHaveLength(10)
    // The two connections inside are not drawn.
    expect(edges).toHaveLength(10)
  })

  it('draws a page that is closed as one card', () => {
    const page = example.pages[0]!
    const { nodes, edges } = previewGeometry({ ...example, pages: [{ ...page, layout: { ...page.layout, collapsed: true } }] })
    expect(nodes).toMatchObject([{ name: example.name, width: 240, height: 72 }])
    expect(edges).toEqual([])
  })

  it('handles an empty document', () => {
    const geometry = previewGeometry(createBlankDocument({ name: 'x', style: 'microservices', provenance: { app: '0', engine: '0' } }))
    expect(geometry).toMatchObject({ nodes: [], edges: [] })
  })

  it('draws the services of a cloud design and the stages of a pipeline', () => {
    const load = (path: string) => JSON.parse(readFileSync(require.resolve(`@cascade/model/${path}.cascade.json`), 'utf8')) as CascadeDocument
    const cloud = load('fixtures/readiness/cloud-only')
    expect(previewGeometry(cloud).nodes).toHaveLength(cloud.design.delivery.services.length)
    expect(previewGeometry(cloud).edges).toHaveLength(cloud.design.delivery.connections.length)
    const pipeline = load('templates/tagged-release')
    const names = previewGeometry(pipeline).nodes.map(n => n.name)
    expect(names).toEqual(expect.arrayContaining(pipeline.design.delivery.pipeline.stages.map(s => s.name)))
    // Its cloud services are on the same page.
    expect(names).toEqual(expect.arrayContaining(['Container Registry', 'Web app']))
  })
})

it('puts a long name on two lines, between words, and cuts off what is still too long', () => {
  expect(nameLines('Orders', 170)).toEqual(['Orders'])
  expect(nameLines('Notification API', 170)).toEqual(['Notification', 'API'])
  expect(nameLines('Order cancellation and refunds', 170)).toEqual(['Order', 'cancellation…'])
  expect(nameLines('Supercalifragilistic', 170)).toEqual(['Supercalifrag…'])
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
