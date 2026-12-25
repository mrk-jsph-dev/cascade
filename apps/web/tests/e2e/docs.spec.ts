import { readFileSync } from 'node:fs'
import AxeBuilder from '@axe-core/playwright'
import { expect, test } from './test'
import { settled } from './helpers'
import { DOCS_PAGES } from '../../app/docs/pages'

const escapeHtml = (text: string): string => text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/'/g, '&#39;')

test('every docs page is prerendered with its title and summary', async ({ request }) => {
  for (const page of DOCS_PAGES) {
    const response = await request.get(page.path)
    expect(response.status(), page.path).toBe(200)
    const html = await response.text()
    // The heading carries the article's scoped-style attribute, so only its content and end are fixed.
    expect(html, page.path).toContain(`>${escapeHtml(page.title)}</h1>`)
    expect(html, page.path).toContain(`>${escapeHtml(page.summary)}</p>`)
  }
})

/** Matches text that starts with `prefix`, with every regular-expression metacharacter escaped. */
const startsWith = (prefix: string): RegExp => new RegExp(`^${prefix.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`)

test('the docs index links to every page, and the sidebar marks the current page', async ({ page }) => {
  await page.goto('/templates')
  await page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: 'Docs' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Documentation' })).toBeVisible()
  for (const entry of DOCS_PAGES) {
    await expect(page.getByRole('main').getByRole('link', { name: startsWith(entry.title) })).toHaveAttribute('href', entry.path)
  }

  const first = DOCS_PAGES[0]!
  await page.getByRole('main').getByRole('link', { name: startsWith(first.title) }).click()
  await expect(page.getByRole('heading', { level: 1, name: first.title })).toBeVisible()
  await expect(page.getByRole('navigation', { name: 'Documentation' }).getByRole('link', { name: first.title })).toHaveAttribute('aria-current', 'page')
  await expect(page).toHaveTitle(`${first.title} · Cascade docs`)
})

test('the header marks Docs on the index and on every docs page, and no other link', async ({ page }) => {
  const nav = page.getByRole('navigation', { name: 'Main' })
  const docs = nav.getByRole('link', { name: 'Docs' })
  const templates = nav.getByRole('link', { name: 'Templates' })
  // The Tailwind variant utility in the class list contains this name too, so match it as a whole class token.
  const active = /(^|\s)router-link-active(\s|$)/
  // The current section is marked by its text colour and underline (Open Canvas header).
  const background = (link: typeof docs) => link.evaluate(el => `${getComputedStyle(el).color} ${getComputedStyle(el).borderBottomColor}`)

  await page.goto('/docs')
  await expect(docs).toHaveAttribute('aria-current', 'page')

  for (const entry of DOCS_PAGES) {
    await page.goto(entry.path)
    await settled(page)
    // On a sub-page the link is not the current page, so only the prefix-match class marks the section.
    await expect(docs, entry.path).toHaveClass(active)
    await expect(docs, entry.path).not.toHaveAttribute('aria-current', 'page')
    await expect(templates, entry.path).not.toHaveClass(active)
    expect(await background(docs), entry.path).not.toBe(await background(templates))
  }
})

test('previous and next links walk the pages in registry order', async ({ page }) => {
  await page.goto(DOCS_PAGES[0]!.path)
  const pager = page.getByRole('navigation', { name: 'Previous and next page' })
  for (const entry of DOCS_PAGES.slice(1)) {
    await pager.getByRole('link', { name: entry.title }).click()
    await expect(page.getByRole('heading', { level: 1, name: entry.title })).toBeVisible()
  }
  await expect(pager.getByRole('link')).toHaveCount(1)
})

for (const path of ['/docs', ...DOCS_PAGES.map(p => p.path)]) {
  test(`no WCAG 2.2 AA violations on ${path}`, async ({ page }) => {
    await page.setViewportSize({ width: 1600, height: 1000 })
    await page.goto(path)
    await page.waitForLoadState('networkidle')
    const results = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze()
    expect(results.violations.map(v => `${v.id}: ${v.nodes.map(n => n.target.join(' ')).slice(0, 3).join(', ')}`)).toEqual([])
  })
}

test('every docs page has one main landmark, one h1, a meta description and only working internal links', async ({ request }) => {
  const checked = new Map<string, number>()
  for (const path of ['/docs', ...DOCS_PAGES.map(p => p.path)]) {
    const html = await (await request.get(path)).text()
    expect(html.match(/<main[\s>]/g)?.length, `${path} main landmarks`).toBe(1)
    expect(html.match(/<h1[\s>]/g)?.length, `${path} h1 count`).toBe(1)
    expect(html, `${path} meta description`).toMatch(/<meta name="description" content="[^"]{20,}"/)
    for (const match of html.matchAll(/<a [^>]*href="(\/[^"#]*)[^"]*"/g)) {
      const href = match[1]!
      // /app/** is a client-rendered route without prerendered HTML; the rest is static output.
      if (!(href === '/' || href === '/templates' || href.startsWith('/docs')) || checked.has(href)) continue
      checked.set(href, (await request.get(href)).status())
    }
  }
  expect(checked.size).toBeGreaterThan(DOCS_PAGES.length)
  expect([...checked].filter(([, status]) => status !== 200).map(([href, status]) => `${href} → ${status}`)).toEqual([])
})

test('the glossary lists terms in alphabetical order on screen', async ({ page }) => {
  await page.goto('/docs/glossary')
  const terms = await page.getByRole('main').locator('h2').allInnerTexts()
  expect(terms.length).toBeGreaterThan(20)
  expect(terms).toEqual([...terms].sort((a, b) => a.localeCompare(b, 'en')))
})

test('a link to a glossary term opens the page at that term', async ({ page }) => {
  await page.goto('/docs/glossary#dead-letter-queue')
  await settled(page)
  await expect(page.getByRole('heading', { level: 2, name: 'Dead-letter queue' })).toBeInViewport()
  await expect(page.getByRole('heading', { level: 1 })).not.toBeInViewport()
})

// /templates is included because it renders the shared SiteHeader, whose navigation is its widest content.
for (const path of ['/templates', '/docs', ...DOCS_PAGES.map(p => p.path)]) {
  // WCAG 1.4.10 Reflow: at 320 CSS px wide, content must not need horizontal scrolling of the page.
  test(`reflows at 320 px wide without page-level horizontal scrolling on ${path}`, async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 800 })
    await page.goto(path)
    await page.waitForLoadState('networkidle')
    // Fixed-position layers (the toast list) are anchored to the viewport and never extend the
    // scrollable area, so they are skipped; page-level scrolling itself is asserted via `overflow`.
    const wide = await page.evaluate(() => [...document.body.querySelectorAll('*')]
      .filter((el) => {
        for (let node: Element | null = el; node; node = node.parentElement) {
          if (getComputedStyle(node).position === 'fixed') return false
        }
        return true
      })
      // Content inside a horizontal scroll container (code blocks) scrolls within it; the
      // container's own box is still checked because it is not its own ancestor.
      .filter((el) => {
        for (let node = el.parentElement; node && node !== document.body; node = node.parentElement) {
          if (['auto', 'scroll'].includes(getComputedStyle(node).overflowX)) return false
        }
        return true
      })
      .filter(el => el.getBoundingClientRect().right > document.documentElement.clientWidth + 1)
      .map(el => `${el.tagName.toLowerCase()}${el.className && typeof el.className === 'string' ? `.${el.className.split(' ')[0]}` : ''}`))
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
    expect({ overflow, wide: wide.slice(0, 8) }).toEqual({ overflow: 0, wide: [] })
  })
}

test('the landing page links to the documentation from its header; the footer keeps About', async ({ page }) => {
  await page.goto('/')
  await expect(page.getByRole('link', { name: 'Docs', exact: true })).toHaveAttribute('href', '/docs')
  // Docs is in the header, so the footer no longer repeats it.
  await expect(page.getByRole('contentinfo').getByRole('link', { name: 'Documentation' })).toHaveCount(0)
  await page.getByRole('link', { name: 'About Cascade' }).click()
  await expect(page).toHaveURL(/#who$/)
  await page.keyboard.press('Escape')
  await page.getByRole('link', { name: 'Docs', exact: true }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Documentation' })).toBeVisible()
})

test('the rule reference lists every code with its severity and what it blocks', async ({ request }) => {
  const html = await (await request.get('/docs/rules')).text()
  const rules = JSON.parse(readFileSync(new URL('../../app/docs/rules.json', import.meta.url), 'utf8')) as { validation: Array<{ code: string }> }
  for (const rule of rules.validation) expect(html, rule.code).toContain(`id="${rule.code}"`)
  expect(html).toContain('Error · Blocks the plan package and simulation runs.')
  expect(html).toContain('Error · Blocks simulation runs.')
  expect(html).toContain('Warning · Blocks nothing.')
  // Codes of the retired code scaffold are reserved and no longer listed.
  expect(html).not.toMatch(/id="CAS-(?:E20[1-7]|W201|[EWI]3\d\d)"/)
  expect(html).not.toContain('code generation')
})
