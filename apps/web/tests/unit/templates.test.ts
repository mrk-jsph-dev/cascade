import { existsSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { DOCS_PAGES } from '~/docs/pages'
import { findTemplate, TEMPLATES } from '~/utils/templates'

describe('template gallery', () => {
  it('lists the starter first, then the four examples', () => {
    expect(TEMPLATES.map(t => t.id)).toEqual(['starter', 'ecommerce', 'flash-sale', 'wallet', 'notifications'])
    expect(findTemplate('starter')?.document.name).toBe('Starter: web app, API and database')
  })

  it('links each example to a registered pattern guide, and the starter to none', () => {
    const guides = new Set(DOCS_PAGES.map(p => p.path))
    for (const template of TEMPLATES) {
      if (template.id === 'starter') expect(template.guidePath).toBeUndefined()
      else expect(guides.has(template.guidePath!), template.id).toBe(true)
    }
    expect(existsSync(new URL('../../app/pages/docs/pattern-ecommerce.vue', import.meta.url))).toBe(true)
  })

  it('tags every example as demonstrating messaging and simulation', () => {
    for (const template of TEMPLATES.filter(t => t.id !== 'starter')) {
      expect(template.tags.slice(0, 2), template.id).toEqual(['Messaging', 'Simulation'])
      expect(template.document.simulation.scenarios.length, template.id).toBeGreaterThan(0)
    }
  })
})
