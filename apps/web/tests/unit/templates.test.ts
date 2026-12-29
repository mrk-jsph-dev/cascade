import { describe, expect, it } from 'vitest'
import { DOCS_PAGES } from '~/docs/pages'
import { refitGroups } from '~/studio/documentEdits'
import { findTemplate, TEMPLATES } from '~/utils/templates'

const documents = new Map(await Promise.all(TEMPLATES.map(async t => [t.id, await t.load()] as const)))

describe('template gallery', () => {
  it('lists each template once, under the name of its document', () => {
    expect(new Set(TEMPLATES.map(t => t.id)).size).toBe(TEMPLATES.length)
    for (const { id, name, description } of TEMPLATES) {
      expect(documents.get(id)!.name, id).toBe(name)
      // One short sentence or two, so a card can be read at a glance.
      expect(description.length, id).toBeLessThanOrEqual(90)
    }
    expect(findTemplate('starter')?.name).toBe('Starter: web app, API and database')
    expect(findTemplate('nothing')).toBeUndefined()
  })

  it('names services the web app on AWS has', () => {
    const services = JSON.stringify(documents.get('web-app-aws')!.design.delivery.services)
    for (const word of ['ecs', 's-balancer', 'postgresql', 'cloudwatch']) expect(services, word).toContain(word)
  })

  it('joins two whole designs, each closed into one card, with one connection', () => {
    const doc = documents.get('wallet-notifications')!
    const group = new Map(doc.nodes.map(n => [n.id, n.groupId]))
    expect(doc.pages[0]!.layout.groups.map(g => g.collapsed)).toEqual([true, true])
    expect([...group.values()].every(Boolean)).toBe(true)
    expect(doc.edges.filter(e => group.get(e.source.nodeId) !== group.get(e.target.nodeId))).toHaveLength(1)
  })

  it('frames every group with room for its members, so that no first edit changes a frame', () => {
    for (const [id, doc] of documents) expect(refitGroups(doc).pages[0]!.layout.groups, id).toEqual(doc.pages[0]!.layout.groups)
  })

  it('opens each template on one page that shows its services and stages', () => {
    for (const [id, doc] of documents) {
      expect(doc.pages, id).toHaveLength(1)
      const { services = [], stages = [] } = doc.pages[0]!.layout
      expect([services.length, stages.length], id).toEqual([doc.design.delivery.services.length, doc.design.delivery.pipeline.stages.length])
    }
  })

  it('links every template but the starter to a registered pattern guide', () => {
    const guides = new Set(DOCS_PAGES.map(p => p.path))
    for (const template of TEMPLATES) {
      if (template.id === 'starter') expect(template.guidePath).toBeUndefined()
      else expect(guides.has(template.guidePath!), template.id).toBe(true)
    }
  })
})
