import { readFileSync } from 'node:fs'
import AxeBuilder from '@axe-core/playwright'
import { expect, test } from '@playwright/test'

// The docs pages were restyled without changing what they say. The fixture is a snapshot of each
// prerendered page taken before the restyle: title, meta description, headings with their ids,
// every id, and the normalized text of the reading content, all outside navigation landmarks.
// Rendering with JavaScript disabled compares the static HTML that is actually deployed.
interface DocsContent { title: string, description: string, headings: string[], ids: string[], text: string }
const SNAPSHOT = JSON.parse(readFileSync(new URL('./fixtures/docs-content.json', import.meta.url), 'utf8')) as Record<string, DocsContent>

test.describe('docs content', () => {
  test.use({ javaScriptEnabled: false })

  for (const [path, expected] of Object.entries(SNAPSHOT)) {
    test(`${path} keeps its title, description, headings, ids and text`, async ({ page }) => {
      await page.goto(path)
      const actual = await page.evaluate((): DocsContent => {
        const main = document.querySelector('main')!
        const norm = (s: string | null) => (s ?? '').replace(/\s+/g, ' ').trim()
        const outsideNav = (el: Element) => !el.closest('nav')
        return {
          title: document.title,
          description: document.querySelector('meta[name="description"]')?.getAttribute('content') ?? '',
          headings: [...main.querySelectorAll('h1,h2,h3,h4')].filter(outsideNav).map(h => `${h.tagName} ${h.id} ${norm(h.textContent)}`),
          ids: [...main.querySelectorAll('[id]')].filter(e => outsideNav(e) && e.id !== 'main').map(e => e.id),
          text: norm([...main.querySelectorAll('h1,h2,h3,h4,p,li,dt,dd,td,th,pre,figcaption')].filter(outsideNav).map(e => e.textContent).join(' ¶ ')),
        }
      })
      expect(actual).toEqual(expected)
    })
  }
})

for (const path of ['/docs', '/docs/rules']) {
  test(`the docs navigation has no WCAG 2.2 AA violations at 320 px on ${path}`, async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 800 })
    await page.goto(path)
    await page.waitForLoadState('networkidle')
    const results = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
      .analyze()
    expect(results.violations.map(v => `${v.id}: ${v.nodes.map(n => n.target.join(' ')).slice(0, 3).join(', ')}`)).toEqual([])
  })
}

test('the guide filter narrows the side navigation and says when nothing matches', async ({ page }) => {
  await page.goto('/docs')
  await page.waitForLoadState('networkidle')
  const nav = page.getByRole('navigation', { name: 'Documentation' })
  const filter = nav.getByRole('searchbox', { name: 'Find a guide' })
  await filter.fill('wallet')
  await expect(nav.getByRole('link', { name: 'Digital wallet pattern guide' })).toBeVisible()
  await expect(nav.getByRole('link', { name: 'Glossary' })).toHaveCount(0)
  await filter.fill('zzzz')
  await expect(nav.getByRole('status')).toHaveText('No guide matches “zzzz”.')
})
