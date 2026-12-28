import { describe, expect, it } from 'vitest'
import { DOCS_PAGES } from '~/docs/pages'
import { designAreas } from '~/studio/designArea'
import { findTemplate, TEMPLATES } from '~/utils/templates'

const NOT_SIMULATED = ['starter', 'support-assistant', 'document-extraction']
const documents = new Map(await Promise.all(TEMPLATES.map(async t => [t.id, await t.load()] as const)))
const amount = (n: number, noun: string) => `${n} ${noun}${n === 1 ? '' : 's'}`

describe('template gallery', () => {
  it('lists the architectures, then the clouds, then the pipelines', () => {
    expect(TEMPLATES.map(t => [t.area, t.id])).toEqual([
      ...['starter', 'support-assistant', 'document-extraction', 'ecommerce', 'flash-sale', 'wallet', 'notifications'].map(id => ['architecture', id]),
      ...['web-app-azure', 'web-app-aws', 'web-app-google-cloud'].map(id => ['cloud', id]),
      ...['pull-request-checks', 'build-and-deploy-container', 'tagged-release'].map(id => ['pipeline', id]),
    ])
    expect(findTemplate('starter')?.name).toBe('Starter: web app, API and database')
    expect(findTemplate('nothing')).toBeUndefined()
  })

  it.each(TEMPLATES)('$id: the card says what its document holds', ({ id, area, name, description, counts }) => {
    const doc = documents.get(id)!
    expect({ name, description }).toEqual({ name: doc.name, description: doc.description })
    expect(designAreas(doc)).toContain(area)
    // It opens on its first page.
    expect(doc.pages[0]!.kind).toBe(area)
    const services = amount(doc.design.delivery.services.length, 'cloud service')
    expect(counts).toBe({
      architecture: [amount(doc.nodes.length, 'component'), amount(doc.edges.length, 'connection'), amount(doc.simulation.scenarios.length, 'scenario')].join(' · '),
      cloud: services,
      pipeline: [amount(doc.design.delivery.pipeline.stages.length, 'pipeline stage'), ...(doc.design.delivery.services.length > 0 ? [services] : [])].join(' · '),
    }[area])
  })

  it('links every template but the starter to a registered pattern guide', () => {
    const guides = new Set(DOCS_PAGES.map(p => p.path))
    for (const template of TEMPLATES) {
      if (template.id === 'starter') expect(template.guidePath).toBeUndefined()
      else expect(guides.has(template.guidePath!), template.id).toBe(true)
    }
  })

  it('tags every example as demonstrating messaging and simulation', () => {
    for (const { id, tags } of TEMPLATES.filter(t => t.area === 'architecture' && !NOT_SIMULATED.includes(t.id))) {
      expect(tags.slice(0, 2), id).toEqual(['Messaging', 'Simulation'])
      expect(documents.get(id)!.simulation.scenarios.length, id).toBeGreaterThan(0)
    }
  })
})
