import { readFileSync, writeFileSync } from 'node:fs'
import AxeBuilder from '@axe-core/playwright'
import { DOCS_PAGES } from '../../app/docs/pages'
import { expect, test, type Page } from './test'

// What each docs page says, so that a change to its text is deliberate. The fixture is a snapshot of
// each prerendered page: title, meta description, headings with their ids, every id, and the
// normalized text of the reading content, all outside navigation landmarks. UPDATE_DOCS_SNAPSHOT=1
// writes it again. Rendering with JavaScript disabled compares the static HTML that is deployed.
interface DocsContent { title: string, description: string, headings: string[], ids: string[], text: string }
const FIXTURE = new URL('./fixtures/docs-content.json', import.meta.url)
const SNAPSHOT = JSON.parse(readFileSync(FIXTURE, 'utf8')) as Record<string, DocsContent>

test.describe('docs content', () => {
  test.use({ javaScriptEnabled: false })

  async function contentOf(page: Page, path: string): Promise<DocsContent> {
    await page.goto(path)
    return page.evaluate((): DocsContent => {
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
  }

  if (process.env.UPDATE_DOCS_SNAPSHOT) {
    test('writes the snapshot of every docs page', async ({ page }) => {
      const paths = ['/docs', ...DOCS_PAGES.map(docs => docs.path)]
      const content: Record<string, DocsContent> = {}
      for (const path of paths) content[path] = await contentOf(page, path)
      writeFileSync(FIXTURE, `${JSON.stringify(content, null, 2)}\n`)
    })
    return
  }

  test('the snapshot covers every docs page', () => {
    expect(Object.keys(SNAPSHOT).sort()).toEqual(['/docs', ...DOCS_PAGES.map(docs => docs.path)].sort())
  })

  for (const [path, expected] of Object.entries(SNAPSHOT)) {
    test(`${path} keeps its title, description, headings, ids and text`, async ({ page }) => {
      expect(await contentOf(page, path)).toEqual(expected)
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

test('the side navigation keeps the template guides folded, and open on a guide', async ({ page }) => {
  await page.goto('/docs/design')
  await page.waitForLoadState('networkidle')
  const nav = page.getByRole('navigation', { name: 'Documentation' })
  const guide = nav.getByRole('link', { name: 'Wallet and notifications guide' })
  await expect(nav.getByRole('link', { name: 'Glossary' })).toBeVisible()
  await expect(guide).toBeHidden()
  await nav.getByText('Template guides').click()
  await guide.click()
  await expect(page.getByRole('heading', { level: 1, name: 'Wallet and notifications guide' })).toBeVisible()
  await expect(guide).toBeVisible()
  await expect(guide).toHaveAttribute('aria-current', 'page')
})
