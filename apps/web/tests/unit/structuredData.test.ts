import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { EXAMPLE_DOCUMENT } from '~/landing/exampleDocument'
import { docsBreadcrumb, publicUrl, webApplication } from '~/utils/structuredData'

const ORIGIN = 'https://example.test'

describe('structured data', () => {
  it('writes public addresses without a trailing slash, except the home page', () => {
    expect(publicUrl(ORIGIN, '/')).toBe('https://example.test/')
    expect(publicUrl(ORIGIN, '/docs/')).toBe('https://example.test/docs')
  })

  it('describes the application without claims the page does not make', () => {
    const known = webApplication('What it does.', ORIGIN)
    expect(known).toMatchObject({ '@type': 'WebApplication', 'name': 'Cascade', 'description': 'What it does.', 'url': 'https://example.test/', 'offers': { '@type': 'Offer', 'price': 0 } })
    expect(Object.keys(known).filter(key => /rating|review|interaction/i.test(key))).toEqual([])
    expect(webApplication('What it does.', '')).not.toHaveProperty('url')
  })

  it('lists the documentation index and the page as breadcrumbs', () => {
    expect(docsBreadcrumb({ path: '/docs/glossary', title: 'Glossary' }, ORIGIN).itemListElement).toEqual([
      { '@type': 'ListItem', 'position': 1, 'name': 'Documentation', 'item': 'https://example.test/docs' },
      { '@type': 'ListItem', 'position': 2, 'name': 'Glossary', 'item': 'https://example.test/docs/glossary' },
    ])
  })
})

describe('link preview picture', () => {
  it('is a 1200 × 630 PNG under 300 KB', () => {
    const png = readFileSync(new URL('../../public/social-preview.png', import.meta.url))
    expect(png.subarray(1, 4).toString('latin1')).toBe('PNG')
    // Width and height are the first two fields of the header chunk.
    expect([png.readUInt32BE(16), png.readUInt32BE(20)]).toEqual([1200, 630])
    expect(png.length).toBeLessThan(300_000)
  })

  it('is drawn with the components of the landing example', () => {
    const source = readFileSync(new URL('../../scripts/social-image.html', import.meta.url), 'utf8')
    const drawn = [...source.matchAll(/<b>([^<]+)<\/b>/g)].map(match => match[1])
    expect(drawn.sort()).toEqual(EXAMPLE_DOCUMENT.nodes.map(node => node.name).sort())
  })
})
