import { existsSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { DOCS_PAGES } from '~/docs/pages'
import { findTemplate, TEMPLATES } from '~/utils/templates'

const NO_GUIDE = ['starter', 'support-assistant', 'document-extraction']

describe('template gallery', () => {
  it('lists the starter first, then the two AI designs and the four examples', () => {
    expect(TEMPLATES.map(t => t.id)).toEqual(['starter', 'support-assistant', 'document-extraction', 'ecommerce', 'flash-sale', 'wallet', 'notifications'])
    expect(findTemplate('starter')?.document.name).toBe('Starter: web app, API and database')
  })

  it('links each example to a registered pattern guide, and the starter and the AI designs to none', () => {
    const guides = new Set(DOCS_PAGES.map(p => p.path))
    for (const template of TEMPLATES) {
      if (NO_GUIDE.includes(template.id)) expect(template.guidePath).toBeUndefined()
      else expect(guides.has(template.guidePath!), template.id).toBe(true)
    }
    expect(existsSync(new URL('../../app/pages/docs/pattern-ecommerce.vue', import.meta.url))).toBe(true)
  })

  it('tags every example as demonstrating messaging and simulation', () => {
    for (const template of TEMPLATES.filter(t => !NO_GUIDE.includes(t.id))) {
      expect(template.tags.slice(0, 2), template.id).toEqual(['Messaging', 'Simulation'])
      expect(template.document.simulation.scenarios.length, template.id).toBeGreaterThan(0)
    }
  })
})
