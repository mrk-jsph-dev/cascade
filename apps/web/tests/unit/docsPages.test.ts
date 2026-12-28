import { readdirSync, readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'
import { DOCS_PAGES, DOCS_ROUTES, DOCS_SECTIONS } from '~/docs/pages'

const PAGES_DIR = fileURLToPath(new URL('../../app/pages/docs', import.meta.url))

describe('docs registry', () => {
  it('lists exactly the page files under app/pages/docs', () => {
    const files = readdirSync(PAGES_DIR).filter(f => f.endsWith('.vue') && f !== 'index.vue').map(f => `/docs/${f.slice(0, -4)}`)
    expect([...DOCS_PAGES.map(p => p.path)].sort()).toEqual(files.sort())
  })

  it('has unique paths and titles', () => {
    expect(new Set(DOCS_PAGES.map(p => p.path)).size).toBe(DOCS_PAGES.length)
    expect(new Set(DOCS_PAGES.map(p => p.title)).size).toBe(DOCS_PAGES.length)
  })

  it('places every page in a known section, with a one-sentence summary', () => {
    for (const page of DOCS_PAGES) {
      expect(DOCS_SECTIONS).toContain(page.section)
      expect(page.summary).toMatch(/^[A-Z].*\.$/)
    }
  })

  it('gives every pattern guide its own search title and description', () => {
    const guides = DOCS_PAGES.filter(p => p.path.startsWith('/docs/pattern-'))
    expect(guides).toHaveLength(12)
    expect(new Set(guides.map(p => p.seo?.title)).size).toBe(12)
    expect(new Set(guides.map(p => p.seo?.description)).size).toBe(12)
    for (const { seo } of guides) {
      expect(seo?.title).toMatch(/ design: /)
      expect(seo?.description).toMatch(/^How an example .*\.$/)
    }
  })

  it('keeps each section contiguous, so previous/next order matches the sidebar', () => {
    const order = DOCS_PAGES.map(p => DOCS_SECTIONS.indexOf(p.section))
    expect(order).toEqual([...order].sort((a, b) => a - b))
  })

  it('prerenders the index and every page', () => {
    expect(DOCS_ROUTES).toEqual(['/docs', ...DOCS_PAGES.map(p => p.path)])
  })
})

describe('docs after the scaffold cutover', () => {
  it('no longer describe the retired Code scaffold export', () => {
    const mentions = readdirSync(PAGES_DIR)
      .filter(file => /Code scaffold|generated project/i.test(readFileSync(`${PAGES_DIR}/${file}`, 'utf8')))
    expect(mentions).toEqual([])
  })
})
