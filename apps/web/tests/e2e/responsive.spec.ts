import { expect, test, type Page } from './test'
import { DOCS_PAGES } from '../../app/docs/pages'
import { openLibrary } from './helpers'

// Every screen at the release widths (320, 390, 850, 1024 and 1440 px) and in phone landscape:
// no page-level horizontal scrolling, no text cut off by its own box without an ellipsis, and no
// floating canvas controls on top of one another or outside the window.

const VIEWPORTS = [
  { name: '320', width: 320, height: 800 },
  { name: '390', width: 390, height: 844 },
  { name: '850', width: 850, height: 900 },
  { name: '1024', width: 1024, height: 768 },
  { name: '1440', width: 1440, height: 900 },
  { name: 'landscape', width: 844, height: 390 },
] as const

interface Problems {
  overflow: number
  clipped: string[]
  overlapping: string[]
  outside: string[]
}

/** Measures the layout problems this spec rules out, on the page as it is now. */
async function layoutProblems(page: Page): Promise<Problems> {
  // Fonts change text widths; measure only once they are in.
  await page.evaluate(() => document.fonts.ready)
  return page.evaluate(() => {
    const describe = (el: Element): string => {
      const label = el.getAttribute('aria-label') ?? el.textContent?.trim().slice(0, 40) ?? ''
      return `${el.tagName.toLowerCase()}${el.id ? `#${el.id}` : ''} "${label}"`
    }
    const visible = (el: Element): boolean => {
      const rect = el.getBoundingClientRect()
      // Screen-reader-only text (sr-only, also behind a breakpoint) is a 1 px box.
      if (rect.width <= 1 || rect.height <= 1) return false
      const style = getComputedStyle(el)
      return style.visibility !== 'hidden' && style.display !== 'none' && Number(style.opacity) > 0
    }
    // Text that its own box cuts off: the box clips (overflow hidden or clip), its content is
    // wider, and it shows no ellipsis. Screen-reader-only text is clipped on purpose.
    const clipped = [...document.body.querySelectorAll('*')]
      .filter((el) => {
        if (!(el instanceof HTMLElement) || !visible(el)) return false
        if (el.closest('.sr-only, [aria-hidden="true"], svg, .vue-flow__viewport, .vue-flow__minimap')) return false
        const ownText = [...el.childNodes].some(node => node.nodeType === Node.TEXT_NODE && node.textContent!.trim() !== '')
        if (!ownText) return false
        const style = getComputedStyle(el)
        if (!['hidden', 'clip'].includes(style.overflowX)) return false
        return el.scrollWidth > el.clientWidth + 1 && style.textOverflow !== 'ellipsis'
      })
      .map(describe)
    // Floating canvas controls: each island and the build rail, pairwise.
    const floats = [...document.querySelectorAll('.canvas-chrome .island, .canvas-chrome [role="toolbar"]')]
      .filter(el => visible(el) && !el.parentElement?.closest('.island, [role="toolbar"]'))
    const rects = floats.map(el => el.getBoundingClientRect())
    const overlapping: string[] = []
    for (let a = 0; a < rects.length; a++) {
      for (let b = a + 1; b < rects.length; b++) {
        const ra = rects[a]!
        const rb = rects[b]!
        const x = Math.min(ra.right, rb.right) - Math.max(ra.left, rb.left)
        const y = Math.min(ra.bottom, rb.bottom) - Math.max(ra.top, rb.top)
        if (x > 1 && y > 1) overlapping.push(`${describe(floats[a]!)} × ${describe(floats[b]!)}`)
      }
    }
    const { clientWidth, clientHeight } = document.documentElement
    const outside = floats
      .filter((_, index) => {
        const r = rects[index]!
        return r.left < -1 || r.top < -1 || r.right > clientWidth + 1 || r.bottom > clientHeight + 1
      })
      .map(describe)
    return {
      overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
      clipped: clipped.slice(0, 8),
      overlapping,
      outside,
    }
  })
}

/** WebKit's two wordings for a navigation that another one replaced. */
const INTERRUPTED = /is interrupted by another navigation|Frame load interrupted/

/**
 * Opens a prerendered page. Its heading shows before the app hydrates, and on hydration the router
 * replaces the history entry for the same URL; WebKit reports that as a navigation, which makes a
 * page.goto issued in that moment fail as interrupted. Such a goto is simply repeated.
 */
async function open(page: Page, path: string): Promise<void> {
  for (let attempt = 1; ; attempt++) {
    try {
      await page.goto(path)
      return
    }
    catch (error) {
      if (attempt >= 3 || !INTERRUPTED.test(String(error))) throw error
    }
  }
}

async function expectClean(page: Page): Promise<void> {
  expect(await layoutProblems(page)).toEqual({ overflow: 0, clipped: [], overlapping: [], outside: [] })
}

const STATIC_SCREENS = [
  { path: '/', heading: /Map it before/ },
  { path: '/templates', heading: 'Templates' },
  { path: '/docs', heading: 'Documentation' },
  ...DOCS_PAGES.map(entry => ({ path: entry.path, heading: entry.title })),
  { path: '/app', heading: 'Projects' },
  { path: '/app/settings', heading: 'Settings' },
]

for (const viewport of VIEWPORTS) {
  test.describe(`at ${viewport.name} (${viewport.width} × ${viewport.height})`, () => {
    test.beforeEach(async ({ page }) => {
      await page.setViewportSize({ width: viewport.width, height: viewport.height })
    })

    test('the site and library screens', async ({ page }) => {
      for (const screen of STATIC_SCREENS) {
        await open(page, screen.path)
        await expect(page.getByRole('heading', { level: 1, name: screen.heading })).toBeVisible()
        await test.step(screen.path, () => expectClean(page))
      }
    })

    test('a template project in Design and Simulate', async ({ page }) => {
      await page.goto('/templates')
      await page.getByRole('article', { name: 'Digital Wallet' }).getByRole('button', { name: 'Open as copy' }).click()
      await expect(page.getByRole('heading', { level: 1, name: 'Digital Wallet' })).toBeVisible()
      await expect(page.locator('.vue-flow__node-arch').first()).toBeVisible()
      await test.step('Design', () => expectClean(page))
      await page.getByRole('navigation', { name: /Mode|Project views/ }).getByRole('link', { name: 'Simulate' }).click()
      await expect(page.getByRole('heading', { level: 1, name: 'Digital Wallet · Simulation' })).toBeVisible()
      await test.step('Simulate', () => expectClean(page))
    })

    test('a sketch with open issues and three pages', async ({ page }) => {
      // A Service and a Database, unconnected: the review reports issues, so it shows a count.
      await page.goto('/app/sketch')
      // The library is a side panel on wide screens and a drawer below; its Add buttons place
      // at a free spot in the view either way.
      await openLibrary(page)
      for (const kind of ['Service', 'Database']) {
        await page.getByRole('button', { name: new RegExp(`^Add ${kind} `) }).click()
        await expect(page.locator('.vue-flow__node-arch', { hasText: kind })).toHaveCount(1)
      }
      await page.keyboard.press('Escape')
      await page.keyboard.press('Escape')
      await expect(page.getByTestId('canvas-status')).toContainText(/\d/, { timeout: 30_000 })
      for (const kind of ['architecture', 'planning'] as const) {
        const addPage = page.getByRole('button', { name: 'Add page' })
        if (await addPage.count()) {
          const item = page.getByRole('menuitem', { name: kind === 'architecture' ? 'Architecture page' : 'Planning page' })
          // The button moves while the page added before is laid out, so a click right after it can
          // press the button and release beside it, which opens nothing.
          await expect(async () => {
            await addPage.click()
            await expect(item).toBeVisible({ timeout: 2_000 })
          }).toPass()
          await item.click()
        }
        else {
          await page.getByRole('button', { name: /^Page: .*\. Change page$/ }).click()
          await page.getByRole('menuitem', { name: kind === 'architecture' ? 'Add page' : 'Add planning page' }).click()
        }
      }
      await expect.poll(() => page.evaluate(() => document.activeElement?.tagName)).not.toBe('INPUT')
      await test.step('three pages', () => expectClean(page))
    })
  })
}

test('on a phone the zoom steps are in View options, and the menu stays open between steps', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 800 })
  await page.goto('/app/sketch')
  await expect(page.getByRole('group', { name: 'Zoom' })).toHaveCount(0)
  await page.getByRole('button', { name: 'View options', exact: true }).click()
  const menu = page.getByRole('menu')
  await expect(menu.getByText('Zoom 100%')).toBeVisible()
  await menu.getByRole('menuitem', { name: 'Zoom in' }).click()
  await menu.getByRole('menuitem', { name: 'Zoom in' }).click()
  await expect(menu.getByText('Zoom 120%')).toBeVisible()
  await menu.getByRole('menuitem', { name: 'Zoom out' }).click()
  await expect(menu.getByText('Zoom 110%')).toBeVisible()
  await menu.getByRole('menuitem', { name: 'Zoom to 100%' }).click()
  await expect(menu).toHaveCount(0)
  await page.getByRole('button', { name: 'View options', exact: true }).click()
  await expect(page.getByRole('menu').getByText('Zoom 100%')).toBeVisible()
})
