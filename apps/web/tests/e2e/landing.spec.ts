import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Locator, type Page } from './test'
import { describeExample, EXAMPLE_BOXES, EXAMPLE_STEPS } from '../../app/landing/example'
import {
  ABOUT_DRAWER_TITLE, ABOUT_TABS, CANVAS_SENTENCE, CONNECTION_RULE_SENTENCE, EXAMPLE_LABEL, HOW_DRAWER_TITLE,
  DELIVERY_SENTENCE, PLAN_PACKAGE_SENTENCE,
} from '../../app/utils/publicCopy'

const example = (page: Page) => page.getByTestId('landing-canvas')
/** The arrangement of the picture that this window shows. */
const picture = (page: Page) => example(page).getByRole('img')
async function openLanding(page: Page, path = '/') {
  await page.goto(path)
  await page.locator('[data-testid="landing-canvas"][data-ready]').waitFor()
}
const axe = async (page: Page) => (await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze())
  .violations.map(v => `${v.id}: ${v.nodes.map(n => n.target.join(' ')).slice(0, 3).join(', ')}`)

test.describe('landing page: prerendered content', () => {
  test('the static HTML holds the page text, its anchors, metadata and footer', async ({ request }) => {
    const html = await (await request.get('/')).text()
    expect(html).toContain('<title>Cascade: draw a software system and get a plan for your coding agent</title>')
    expect(html).toContain('<meta name="description" content="Draw your software system freely, say what things are when you know, and download a technical plan for your coding agent. Free and open source, no account, runs in your browser.">')
    expect(html.match(/<h1[\s>]/g)).toHaveLength(1)
    for (const id of ['how', 'who', 'privacy', 'limitations']) expect(html, id).toContain(`id="${id}"`)
    for (const text of ['Map it before', 'Private by design', 'Know the limits', 'Cascade does not replace engineering review.',
      PLAN_PACKAGE_SENTENCE, CONNECTION_RULE_SENTENCE, DELIVERY_SENTENCE, CANVAS_SENTENCE,
      EXAMPLE_LABEL, HOW_DRAWER_TITLE, ABOUT_DRAWER_TITLE, ...Object.values(ABOUT_TABS).map(t => t.replace(/'/g, '&#39;')),
      ...EXAMPLE_BOXES.map(box => box.name), ...EXAMPLE_STEPS.map(step => step.label)]) {
      expect(html, text).toContain(text)
    }
    expect(html).not.toMatch(/runnable|Verified \.NET scaffold|Generate the foundation|simulat/i)
    // Landmarks in reading order: banner, main, contentinfo, then the two drawers.
    const order = ['<header', '<main', '<footer', 'id="how"', 'id="about"'].map(marker => html.indexOf(marker))
    expect(order.every((position, i) => position > 0 && (i === 0 || position > order[i - 1]!))).toBe(true)
    for (const link of ['href="/docs"', 'href="https://github.com/mrk-jsph-dev/cascade"', 'href="https://github.com/mrk-jsph-dev/cascade/security/policy"']) expect(html).toContain(link)
  })

  test('without JavaScript, every section, the anchors, the call to action and the example are visible', async ({ browser }) => {
    const context = await browser.newContext({ javaScriptEnabled: false })
    const page = await context.newPage()
    await page.goto('/')
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(/Map it before\s+you vibe it\./)
    await expect(page.getByRole('img', { name: describeExample('draw') })).toBeVisible()
    await expect(page.getByRole('main').getByRole('link', { name: 'Open the canvas' })).toBeVisible()
    for (const heading of ['How it works', 'About Cascade', 'Draw it', 'Generate plan', 'Who it\'s for', 'Private by design', 'Know the limits']) {
      await expect(page.getByRole('heading', { name: heading, exact: true })).toBeVisible()
    }
    await page.goto('/#limitations')
    await expect(page.locator('#limitations')).toBeInViewport()
    await context.close()
  })
})

test.describe('landing page: drawers', () => {
  test('How it works opens as a drawer with the four steps as tabs and returns focus on Escape', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 })
    await openLanding(page)
    await expect(page.locator('#how')).toBeHidden()
    const trigger = page.getByRole('banner').getByRole('link', { name: HOW_DRAWER_TITLE })
    await trigger.focus()
    await page.keyboard.press('Enter')
    const drawer = page.getByRole('complementary', { name: HOW_DRAWER_TITLE })
    await expect(drawer).toBeFocused()
    await expect(page).toHaveURL(/#how$/)
    const tabs = drawer.getByRole('tab')
    await expect(tabs).toHaveText(['1. Draw it', '2. Say what things are', '3. Add what it must do', '4. Generate plan'])
    await expect(drawer.getByRole('tabpanel')).toContainText(CANVAS_SENTENCE)
    await tabs.first().focus()
    await page.keyboard.press('ArrowRight')
    await expect(tabs.nth(1)).toBeFocused()
    await expect(drawer.getByRole('tabpanel')).toContainText(DELIVERY_SENTENCE)
    await page.keyboard.press('End')
    await expect(drawer.getByRole('tabpanel')).toContainText(PLAN_PACKAGE_SENTENCE)
    await page.keyboard.press('Escape')
    await expect(drawer).toBeHidden()
    await expect(trigger).toBeFocused()
    await expect(page).toHaveURL(/\/$/)
  })

  test('About Cascade holds who it is for, privacy and limitations', async ({ page }) => {
    await openLanding(page)
    const trigger = page.getByRole('link', { name: ABOUT_DRAWER_TITLE })
    await trigger.focus()
    await page.keyboard.press('Enter')
    const drawer = page.getByRole('complementary', { name: ABOUT_DRAWER_TITLE })
    await expect(drawer.getByRole('tab')).toHaveText(Object.values(ABOUT_TABS))
    await expect(drawer.getByRole('tabpanel')).toContainText('Cascade does not replace engineering review.')
    await drawer.getByRole('tab', { name: 'Privacy' }).click()
    await expect(page).toHaveURL(/#privacy$/)
    await expect(drawer.getByRole('tabpanel')).toContainText('No account, no tracking.')
    await drawer.getByRole('tab', { name: 'Limitations' }).click()
    await expect(drawer.getByRole('tabpanel')).toContainText('Know the limits')
    // A press outside the drawer closes it.
    await page.mouse.click(300, 600)
    await expect(drawer).toBeHidden()
    await trigger.click()
    await drawer.getByRole('tab', { name: 'Who it\'s for' }).click()
    await drawer.getByRole('link', { name: 'Who reviews what' }).click()
    await expect(page.getByRole('heading', { level: 1, name: 'Who reviews what' })).toBeVisible()
  })

  test('an anchor in the address opens the matching drawer and tab, on load and on hash change', async ({ page }) => {
    await openLanding(page, '/#privacy')
    const about = page.getByRole('complementary', { name: ABOUT_DRAWER_TITLE })
    await expect(about.getByRole('tab', { name: 'Privacy' })).toHaveAttribute('aria-selected', 'true')
    await expect(about.getByRole('tabpanel')).toContainText('Private by design')
    expect(await page.evaluate(() => window.scrollY)).toBe(0)
    const length = await page.evaluate(() => history.length)
    await page.evaluate(() => (location.hash = '#how'))
    await expect(page.getByRole('complementary', { name: HOW_DRAWER_TITLE })).toBeVisible()
    await expect(about).toBeHidden()
    await page.evaluate(() => (location.hash = '#limitations'))
    await expect(about.getByRole('tab', { name: 'Limitations' })).toHaveAttribute('aria-selected', 'true')
    await page.keyboard.press('Escape')
    await expect(about).toBeHidden()
    // Opening, switching tabs and closing replace the address instead of adding history entries.
    expect(await page.evaluate(() => history.length)).toBe(length + 2)
  })
})

test.describe('landing page: example', () => {
  test('three buttons show the same drawing plain, with types and with requirements, by keyboard too', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 })
    await openLanding(page)
    const steps = example(page).getByRole('group', { name: 'Show the example' }).getByRole('button')
    await expect(steps).toHaveText(EXAMPLE_STEPS.map((step, i) => new RegExp(`${i + 1}\\. ${step.label}`)))
    await expect(steps.first()).toHaveAttribute('aria-pressed', 'true')
    await expect(picture(page)).toHaveAccessibleName(describeExample('draw'))
    await expect(picture(page).getByText('Cloud service')).toHaveCount(0)

    await steps.nth(1).focus()
    await page.keyboard.press('Enter')
    await expect(steps.nth(1)).toHaveAttribute('aria-pressed', 'true')
    await expect(picture(page)).toHaveAccessibleName(describeExample('type'))
    await expect(picture(page).getByText('Cloud service')).toHaveCount(1)
    await expect(example(page).getByText(EXAMPLE_STEPS[1].text)).toBeVisible()

    await steps.nth(2).click()
    await expect(picture(page)).toHaveAccessibleName(describeExample('require'))
    await expect(picture(page).getByText('Reliability: Take orders at all times')).toHaveCount(1)
  })

  test('the example stores nothing and the studio keys do nothing', async ({ page }) => {
    await openLanding(page)
    await page.waitForLoadState('networkidle')
    const databases = () => page.evaluate(async () => (await indexedDB.databases()).map(db => db.name))
    const before = await databases()
    for (const key of ['s', 'd', '/', '?', 'c', 'Delete']) await page.keyboard.press(key)
    for (const step of EXAMPLE_STEPS) await example(page).getByRole('button', { name: step.label }).click()
    await expect(page.getByRole('dialog')).toHaveCount(0)
    await expect(page).toHaveURL(/\/$/)
    expect(await databases()).toEqual(before)
  })
})

test.describe('landing page: layout', () => {
  for (const [width, height] of [[1920, 1080], [1440, 900], [1288, 648], [850, 900], [390, 844], [390, 664], [375, 667], [320, 568]] as const) {
    test(`fits one ${width} × ${height} screen with no scrolling either way, and nothing for axe to report`, async ({ page }) => {
      await page.setViewportSize({ width, height })
      await openLanding(page)
      const size = await page.evaluate(() => ({ x: document.documentElement.scrollWidth, y: document.documentElement.scrollHeight }))
      expect(size).toEqual({ x: width, y: height })
      await expect(page.getByText('Draw it, then hand your coding agent the plan.')).toBeVisible({ visible: width < 640 && height >= 660 })
      // The example sits in its frame beside (from 1024 px) or below the introduction, whole.
      const frame = (await example(page).boundingBox())!
      const intro = (await page.locator('section[aria-labelledby="landing-title"]').boundingBox())!
      if (width >= 1024) expect(intro.x + intro.width).toBeLessThanOrEqual(frame.x)
      else expect(intro.y + intro.height).toBeLessThanOrEqual(frame.y)
      for (const step of EXAMPLE_STEPS) {
        const button = example(page).getByRole('button', { name: step.label })
        await button.click()
        await expect(button).toBeInViewport({ ratio: 0.99 })
        await expect(picture(page)).toBeInViewport({ ratio: 0.99 })
      }
      expect(await axe(page)).toEqual([])
    })
  }

  test('a drawer has no WCAG 2.2 AA violations, and its text is at least 16 px on a phone', async ({ page }) => {
    await openLanding(page)
    await page.getByRole('link', { name: ABOUT_DRAWER_TITLE }).click()
    expect(await axe(page)).toEqual([])
    await page.setViewportSize({ width: 320, height: 800 })
    const text = page.getByRole('complementary', { name: ABOUT_DRAWER_TITLE }).getByRole('tabpanel').locator('p').first()
    expect(await text.evaluate(el => Number.parseFloat(getComputedStyle(el).fontSize))).toBeGreaterThanOrEqual(16)
  })
})

test.describe('landing page: header', () => {
  const boxOf = async (locator: Locator) => (await locator.boundingBox())!

  test('the header matches the header of the other site pages', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 })
    const measure = async () => {
      const banner = page.getByRole('banner')
      const nav = banner.getByRole('navigation', { name: 'Main' })
      return {
        height: (await boxOf(banner)).height,
        links: await Promise.all(['Projects', 'Templates', 'Docs'].map(async (name) => {
          const box = await boxOf(nav.getByRole('link', { name, exact: true }))
          return { x: Math.round(box.x), size: await nav.getByRole('link', { name, exact: true }).evaluate(el => getComputedStyle(el).fontSize) }
        })),
      }
    }
    await openLanding(page)
    const landing = await measure()
    await page.goto('/docs')
    expect(await measure()).toEqual(landing)
  })
})
