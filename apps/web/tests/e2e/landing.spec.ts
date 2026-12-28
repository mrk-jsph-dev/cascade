import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Locator, type Page } from './test'
import { EXAMPLE_DOCUMENT } from '../../app/landing/exampleDocument'
import {
  ABOUT_DRAWER_TITLE, ABOUT_TABS, CONNECTION_RULE_SENTENCE, EXAMPLE_LABEL, FLOW_NOTICE, HOW_DRAWER_TITLE, MOVE_NOTICE, OUTLINE_LABEL,
  DELIVERY_SENTENCE, DESIGNS_SENTENCE, PLAN_PACKAGE_SENTENCE, SIMULATION_SENTENCE,
} from '../../app/utils/publicCopy'

const names = new Map(EXAMPLE_DOCUMENT.nodes.map(node => [node.id, node.name]))
const KIND_LABEL: Record<string, string> = { http: 'HTTP', persistence: 'SQL', publish: 'Publish', consume: 'Consume' }
const edgeNames = EXAMPLE_DOCUMENT.edges.map(edge => `${KIND_LABEL[edge.kind]} connection from ${names.get(edge.source.nodeId)} to ${names.get(edge.target.nodeId)}`)

async function openLanding(page: Page, path = '/') {
  await page.goto(path)
  await page.locator('[data-demo-ready]').waitFor()
}
const canvas = (page: Page) => page.getByRole('group', { name: 'Example architecture' })
const node = (page: Page, id: string) => page.locator(`[data-node-id="${id}"]`)
/** The caption and every card are in view, inside the frame and clear of the controls. */
async function expectWholeExample(page: Page) {
  const caption = page.getByText(EXAMPLE_LABEL, { exact: true })
  const controls = await Promise.all([page.getByRole('toolbar', { name: 'Example tools' }), page.getByRole('group', { name: 'View', exact: true })].map(async c => (await c.boundingBox())!))
  for (const part of [caption, ...await page.locator('[data-node-id]').all()]) {
    await expect(part).toBeInViewport({ ratio: 0.99 })
    const box = (await part.boundingBox())!
    for (const c of controls) expect(box.x < c.x + c.width && c.x < box.x + box.width && box.y < c.y + c.height && c.y < box.y + box.height, await part.innerText()).toBe(false)
  }
}
const inspector = (page: Page) => page.getByTestId('landing-inspector')
const choose = (page: Page, name: string) => page.getByRole('group', { name: 'Example to show' }).getByRole('button', { name, exact: true })
const axe = async (page: Page) => (await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze())
  .violations.map(v => `${v.id}: ${v.nodes.map(n => n.target.join(' ')).slice(0, 3).join(', ')}`)

test.describe('landing page: prerendered content', () => {
  test('the static HTML holds the page text, its anchors, metadata and footer', async ({ request }) => {
    const html = await (await request.get('/')).text()
    expect(html).toContain('<title>Cascade: design an architecture, a cloud or a pipeline and plan it</title>')
    expect(html).toContain('<meta name="description" content="Design a software architecture, a cloud or a delivery pipeline, each on its own or together. Review what is still open and download a technical plan for your coding agent. Free, no account, runs in your browser.">')
    expect(html.match(/<h1[\s>]/g)).toHaveLength(1)
    for (const id of ['how', 'who', 'optional', 'privacy', 'limitations']) expect(html, id).toContain(`id="${id}"`)
    for (const text of ['Map it before', 'Simulations are models, not benchmarks.', 'Private by design', 'Know the limits', 'Cascade does not replace engineering review.',
      PLAN_PACKAGE_SENTENCE, SIMULATION_SENTENCE, CONNECTION_RULE_SENTENCE, DELIVERY_SENTENCE, DESIGNS_SENTENCE,
      EXAMPLE_LABEL, FLOW_NOTICE, MOVE_NOTICE, OUTLINE_LABEL, HOW_DRAWER_TITLE, ABOUT_DRAWER_TITLE, ...Object.values(ABOUT_TABS).map(t => t.replace(/'/g, '&#39;')),
      ...names.values()]) {
      expect(html, text).toContain(text)
    }
    expect(html).not.toMatch(/runnable|Verified \.NET scaffold|Generate the foundation|whiteboard/i)
    // Landmarks in reading order: banner, main, contentinfo, then the two drawers.
    const order = ['<header', '<main', '<footer', 'id="how"', 'id="about"'].map(marker => html.indexOf(marker))
    expect(order.every((position, i) => position > 0 && (i === 0 || position > order[i - 1]!))).toBe(true)
    for (const link of ['href="/docs"', 'href="https://github.com/mrk-jsph-dev/cascade"', 'href="https://github.com/mrk-jsph-dev/cascade/security/policy"']) expect(html).toContain(link)
  })

  test('without JavaScript, every section, the anchors, the call to action and the fallback diagram are visible', async ({ browser }) => {
    const context = await browser.newContext({ javaScriptEnabled: false })
    const page = await context.newPage()
    await page.goto('/')
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(/Map it before\s+you vibe it\./)
    await expect(page.getByRole('img', { name: /Example architecture: an API gateway/ })).toBeVisible()
    await expect(page.getByRole('main').getByRole('link', { name: 'Design an architecture' })).toBeVisible()
    for (const heading of ['How it works', 'About Cascade', 'Place and connect', 'Generate plan', 'Who it\'s for', 'Simulation (optional)', 'Private by design', 'Know the limits']) {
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
    await expect(tabs).toHaveText(['1. Place and connect', '2. Add detail where you know it', '3. Review open decisions', '4. Generate plan'])
    await expect(drawer.getByRole('tabpanel')).toContainText(DELIVERY_SENTENCE)
    await tabs.first().focus()
    await page.keyboard.press('ArrowRight')
    await expect(tabs.nth(1)).toBeFocused()
    await expect(drawer.getByRole('tabpanel')).toContainText('Decisions you leave open stay marked as open.')
    await page.keyboard.press('End')
    await expect(drawer.getByRole('tabpanel')).toContainText(PLAN_PACKAGE_SENTENCE)
    await page.keyboard.press('Escape')
    await expect(drawer).toBeHidden()
    await expect(trigger).toBeFocused()
    await expect(page).toHaveURL(/\/$/)
  })

  test('About Cascade holds who it is for, the optional simulation, privacy and limitations', async ({ page }) => {
    await openLanding(page)
    const trigger = page.getByRole('link', { name: ABOUT_DRAWER_TITLE })
    await trigger.focus()
    await page.keyboard.press('Enter')
    const drawer = page.getByRole('complementary', { name: ABOUT_DRAWER_TITLE })
    await expect(drawer.getByRole('tab')).toHaveText(Object.values(ABOUT_TABS))
    await expect(drawer.getByRole('tabpanel')).toContainText('Cascade does not replace engineering review.')
    await drawer.getByRole('tab', { name: 'Simulation' }).click()
    await expect(page).toHaveURL(/#optional$/)
    await expect(drawer.getByRole('tabpanel')).toContainText(SIMULATION_SENTENCE)
    await drawer.getByRole('tab', { name: 'Privacy' }).click()
    await expect(drawer.getByRole('tabpanel')).toContainText('No account, no tracking.')
    await drawer.getByRole('tab', { name: 'Limitations' }).click()
    await expect(drawer.getByRole('tabpanel')).toContainText('Simulations are models, not benchmarks.')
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

test.describe('landing page: example diagram', () => {
  test('components move by drag and by arrow keys, and are inspected with Enter', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 })
    await openLanding(page)
    // The example opens with nothing inspected and only three tools: Outline, direction and Reset.
    await expect(inspector(page)).toHaveCount(0)
    expect(await page.getByRole('toolbar', { name: 'Example tools' }).getByRole('button').evaluateAll(buttons => buttons.map(b => b.getAttribute('aria-label')))).toEqual([
      OUTLINE_LABEL, 'Show connection direction', 'Reset example',
    ])
    const gateway = node(page, 'n-gateway')
    const before = (await gateway.boundingBox())!
    await page.mouse.move(before.x + 30, before.y + 30)
    await page.mouse.down()
    await page.mouse.move(before.x + 90, before.y + 70, { steps: 5 })
    await page.mouse.up()
    const after = (await gateway.boundingBox())!
    expect(Math.round(after.x - before.x)).toBe(60)
    expect(Math.round(after.y - before.y)).toBe(40)
    // A drag is not a click: nothing is inspected.
    await expect(inspector(page)).toHaveCount(0)

    await gateway.focus()
    const scale = (await page.getByRole('button', { name: /reset zoom to 100%/ }).innerText()).replace('%', '')
    await page.keyboard.press('ArrowRight')
    const moved = (await gateway.boundingBox())!
    expect(moved.x - after.x).toBeCloseTo(10 * Number(scale) / 100, 0)
    await expect(page.getByText('API Gateway moved. Moved positions are not saved.')).toBeAttached()
    await page.keyboard.press('Enter')
    await expect(inspector(page).getByRole('heading')).toHaveText('API Gateway')
    await expect(inspector(page)).toContainText('Component type')
    await page.keyboard.press('Escape')
    await expect(inspector(page)).toBeHidden()
    await expect(gateway).toBeFocused()

    await page.getByRole('button', { name: 'Reset example' }).click()
    await expect.poll(async () => Math.round((await gateway.boundingBox())!.x)).toBe(Math.round(before.x))
  })

  test('connections are named by kind and direction, and inspected with their delivery', async ({ page }) => {
    await openLanding(page)
    for (const name of edgeNames) await expect(canvas(page).getByRole('button', { name })).toBeVisible()
    await canvas(page).getByRole('button', { name: 'Publish connection from Order Service to Message broker' }).click()
    await expect(inspector(page).getByRole('heading')).toHaveText('Publish connection')
    await expect(inspector(page)).toContainText('Asynchronous')
    await expect(inspector(page)).toContainText('order.events')
    await page.getByRole('button', { name: 'Close inspector' }).click()
    await expect(canvas(page).getByRole('button', { name: 'Publish connection from Order Service to Message broker' })).toBeFocused()
    // No connection handles: nothing on the landing page creates connections.
    await expect(page.locator('.vue-flow__handle, [data-handle]')).toHaveCount(0)
  })

  test('the outline lists every component and connection and does not change when components move', async ({ page }) => {
    await openLanding(page)
    await page.getByRole('button', { name: OUTLINE_LABEL, exact: true }).click()
    const outline = page.getByTestId('landing-outline')
    const items = outline.getByRole('listitem')
    await expect(items).toHaveCount(EXAMPLE_DOCUMENT.nodes.length + EXAMPLE_DOCUMENT.edges.length)
    for (const name of [...names.values(), ...edgeNames]) await expect(outline).toContainText(name)
    await expect(outline).toContainText('Orders DB · Database · PostgreSQL')
    const text = await outline.innerText()
    await node(page, 'n-broker').focus()
    await page.keyboard.press('ArrowDown')
    expect(await outline.innerText()).toBe(text)
  })

  test('pan, zoom and fit change only the view', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 })
    await openLanding(page)
    const percent = page.getByRole('button', { name: /reset zoom to 100%/ })
    const initial = await percent.innerText()
    // ⌘/Ctrl + wheel zooms at the pointer; a drag on empty canvas pans.
    const gateway = node(page, 'n-gateway')
    const start = (await gateway.boundingBox())!
    await page.mouse.move(start.x + start.width / 2, start.y + start.height + 120)
    await page.keyboard.down('Control')
    await page.mouse.wheel(0, -100)
    await page.keyboard.up('Control')
    await expect(percent).not.toHaveText(initial)
    await percent.click()
    await expect(percent).toHaveText('100%')
    const moved = (await gateway.boundingBox())!
    await page.mouse.move(moved.x + moved.width / 2, moved.y + moved.height + 120)
    await page.mouse.down()
    await page.mouse.move(moved.x + moved.width / 2 - 100, moved.y + moved.height + 120, { steps: 4 })
    await page.mouse.up()
    expect(Math.round((await gateway.boundingBox())!.x - moved.x)).toBe(-100)
    await page.getByRole('button', { name: 'Fit to view' }).click()
    await expect(percent).toHaveText(initial)
  })

  test('the example writes nothing to storage and makes no request', async ({ page }) => {
    await page.addInitScript(() => {
      const calls: string[] = []
      Object.assign(window, { __landingCalls: calls })
      const wrap = <T extends object>(target: T, key: keyof T, label: string) => {
        const original = target[key] as unknown as (...args: unknown[]) => unknown
        ;(target as Record<keyof T, unknown>)[key] = function (this: unknown, ...args: unknown[]) {
          calls.push(label)
          return original.apply(this, args)
        }
      }
      wrap(IDBFactory.prototype, 'open', 'indexedDB.open')
      wrap(Storage.prototype, 'setItem', 'storage.setItem')
      wrap(Storage.prototype, 'removeItem', 'storage.removeItem')
      wrap(CacheStorage.prototype, 'open', 'caches.open')
      wrap(window, 'fetch', 'fetch')
      wrap(XMLHttpRequest.prototype, 'open', 'xhr')
      if ('locks' in navigator) wrap(LockManager.prototype, 'request', 'locks.request')
      const Native = { BroadcastChannel, Worker, WebSocket }
      for (const [name, Constructor] of Object.entries(Native)) {
        Object.assign(window, { [name]: new Proxy(Constructor, { construct(target, args) {
          calls.push(name)
          return Reflect.construct(target, args)
        } }) })
      }
    })
    await page.setViewportSize({ width: 1440, height: 900 })
    await openLanding(page)
    await page.waitForLoadState('networkidle')
    const databases = await page.evaluate(async () => (await indexedDB.databases()).map(db => db.name))
    // Start counting after load: the shell's own start-up (service worker, display preferences) is
    // not the example's doing.
    await page.evaluate(() => ((window as unknown as { __landingCalls: string[] }).__landingCalls.length = 0))
    const requests: string[] = []
    page.on('request', request => requests.push(request.url()))
    page.on('worker', worker => requests.push(`worker ${worker.url()}`))

    const gateway = node(page, 'n-gateway')
    const box = (await gateway.boundingBox())!
    await page.mouse.move(box.x + 20, box.y + 20)
    await page.mouse.down()
    await page.mouse.move(box.x + 70, box.y + 50, { steps: 4 })
    await page.mouse.up()
    await gateway.focus()
    await page.keyboard.press('ArrowDown')
    await page.keyboard.press('Enter')
    await canvas(page).getByRole('button', { name: edgeNames[0] }).click()
    await page.getByRole('button', { name: /reset zoom to 100%/ }).click()
    await page.getByRole('button', { name: 'Fit to view' }).click()
    await page.getByRole('button', { name: 'Show connection direction' }).click()
    await page.getByRole('button', { name: OUTLINE_LABEL, exact: true }).click()
    await page.getByRole('button', { name: 'Reset example' }).click()

    expect(await page.evaluate(() => (window as unknown as { __landingCalls: string[] }).__landingCalls)).toEqual([])
    expect(requests.filter(url => !url.includes('/_nuxt/'))).toEqual([])
    expect(await page.evaluate(async () => (await indexedDB.databases()).map(db => db.name))).toEqual(databases)
  })

  test('studio keys and the shortcut sheet do nothing on the landing page', async ({ page, browserName }) => {
    await openLanding(page)
    await node(page, 'n-orders').focus()
    // WebKit's own Backspace binding goes back in history, which is the browser's doing.
    for (const key of ['s', 'd', '/', '?', 'c', 'Delete', ...(browserName === 'webkit' ? [] : ['Backspace'])]) await page.keyboard.press(key)
    await expect(page.getByRole('dialog')).toHaveCount(0)
    await expect(canvas(page).locator('[data-node-id]')).toHaveCount(EXAMPLE_DOCUMENT.nodes.length)
    await expect(page).toHaveURL(/\/$/)
  })
})

test.describe('landing page: the three designs', () => {
  test('the switch changes the example, the text and the links, by keyboard too', async ({ page }) => {
    await openLanding(page)
    const intro = page.locator('section[aria-labelledby="landing-title"]')
    await expect(choose(page, 'Architecture')).toHaveAttribute('aria-pressed', 'true')
    await node(page, 'n-orders').click()
    await choose(page, 'Cloud').focus()
    await page.keyboard.press('Enter')
    await expect(choose(page, 'Cloud')).toHaveAttribute('aria-pressed', 'true')
    await expect(inspector(page)).toHaveCount(0)
    await expect(page.getByText('Showing the Web app on Azure example.')).toBeAttached()
    await expect(intro).toContainText('Azure, AWS or Google Cloud')
    await expect(intro.getByRole('link', { name: 'Design a cloud' })).toHaveAttribute('href', '/app/sketch?start=cloud')
    await expect(intro.getByRole('link', { name: 'Explore templates' })).toHaveAttribute('href', '/templates?design=cloud')
    await page.getByRole('group', { name: 'Example cloud' }).getByRole('button', { name: 'Reads and writes data, from Web app to App database' }).click()
    await expect(inspector(page)).toContainText('Reads and writes data.')
    await choose(page, 'Pipeline').click()
    await node(page, 'st-prod').click()
    await expect(inspector(page)).toContainText('Production, after approval')
    await intro.getByRole('link', { name: 'Design a pipeline' }).click()
    await expect(page.getByRole('heading', { name: /pipeline/i }).first()).toBeVisible()
    await expect(page).toHaveURL(/start=pipeline/)
  })

  for (const { area, cards, lines } of [{ area: 'Cloud', cards: 5, lines: 4 }, { area: 'Pipeline', cards: 7, lines: 7 }]) {
    for (const [width, height] of [[1920, 1080], [1440, 900], [1288, 648], [850, 900], [390, 844], [390, 664], [375, 667], [320, 568]] as const) {
      test(`the ${area} example fits a ${width} × ${height} screen, with its labels clear of the cards`, async ({ page }) => {
        await page.setViewportSize({ width, height })
        await openLanding(page)
        await choose(page, area).click()
        expect(await page.evaluate(() => [document.documentElement.scrollWidth, document.documentElement.scrollHeight])).toEqual([width, height])
        const drawn = page.locator('[data-node-id]')
        await expect(drawn).toHaveCount(cards)
        await expectWholeExample(page)
        const boxes = await Promise.all((await drawn.all()).map(async card => ({ name: await card.innerText(), ...(await card.boundingBox())! })))
        const labels = page.locator('[data-edge-label]')
        await expect(labels).toHaveCount(lines)
        for (const label of await labels.all()) {
          const box = (await label.boundingBox())!
          for (const card of boxes) {
            expect(box.x < card.x + card.width && card.x < box.x + box.width && box.y < card.y + card.height && card.y < box.y + box.height, `${await label.innerText()} over ${card.name}`).toBe(false)
          }
        }
      })
    }

    test(`the ${area} example has no WCAG 2.2 AA violations`, async ({ page }) => {
      await openLanding(page)
      await choose(page, area).click()
      await page.locator('[data-node-id]').nth(1).click()
      expect(await axe(page)).toEqual([])
    })
  }
})

test.describe('landing page: motion', () => {
  test('the direction animation is off by default and runs only after the toggle', async ({ page }) => {
    await openLanding(page)
    await expect(page.getByTestId('flow-signal')).toHaveCount(0)
    expect(await page.evaluate(() => document.getAnimations().length)).toBe(0)
    const toggle = page.getByRole('button', { name: 'Show connection direction' })
    await toggle.click()
    await expect(toggle).toHaveAttribute('aria-pressed', 'true')
    await expect(page.getByTestId('flow-signal')).toHaveCount(EXAMPLE_DOCUMENT.edges.length)
    await expect(page.getByText(FLOW_NOTICE)).toBeVisible()
    expect(await page.evaluate(() => document.getAnimations().filter(a => a.playState === 'running').length)).toBeGreaterThan(0)
  })

  test('under reduced motion the toggle is unavailable, with its reason, and nothing animates', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await openLanding(page)
    const toggle = page.getByRole('button', { name: 'Show connection direction' })
    await expect(toggle).toBeDisabled()
    await expect(toggle).toHaveAccessibleDescription('Off because this device asks for reduced motion.')
    expect(await page.evaluate(() => document.getAnimations().filter(a => a.playState === 'running').length)).toBe(0)
  })
})

test.describe('landing page: layout', () => {
  for (const [width, height] of [[1920, 1080], [1440, 900], [1288, 648], [850, 900], [390, 844], [390, 664], [375, 667], [320, 568]] as const) {
    test(`fits one ${width} × ${height} screen with no scrolling either way`, async ({ page }) => {
      await page.setViewportSize({ width, height })
      await openLanding(page)
      const size = await page.evaluate(() => ({ x: document.documentElement.scrollWidth, y: document.documentElement.scrollHeight }))
      expect(size).toEqual({ x: width, y: height })
      await expectWholeExample(page)
      await expect(page.getByText('Design it, then hand your coding agent the plan.')).toBeVisible({ visible: width < 640 && height >= 660 })
      // The example sits in its frame beside (from 1024 px) or below the introduction.
      const frame = (await canvas(page).boundingBox())!
      const intro = (await page.locator('section[aria-labelledby="landing-title"]').boundingBox())!
      if (width >= 1024) expect(intro.x + intro.width).toBeLessThanOrEqual(frame.x)
      else expect(intro.y + intro.height).toBeLessThanOrEqual(frame.y)
    })
  }

  for (const [width, height] of [[1440, 900], [390, 844]] as const) {
    test(`at ${width} px every connection label sits on its line, on one line of text, clear of the cards`, async ({ page }) => {
      await page.setViewportSize({ width, height })
      await openLanding(page)
      const cards = await Promise.all(EXAMPLE_DOCUMENT.nodes.map(async n => (await node(page, n.id).boundingBox())!))
      const labels = canvas(page).locator('[data-edge-label]')
      await expect(labels).toHaveCount(EXAMPLE_DOCUMENT.edges.length)
      for (const label of await labels.all()) {
        const box = (await label.boundingBox())!
        // One line of text: never wrapped.
        expect(box.height).toBeLessThan(24)
        for (const card of cards) {
          expect(box.x < card.x + card.width && card.x < box.x + box.width && box.y < card.y + card.height && card.y < box.y + box.height).toBe(false)
        }
      }
    })
  }

  test('at 320 px, text outside the diagram is at least 16 px', async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 800 })
    await openLanding(page)
    await page.getByRole('button', { name: OUTLINE_LABEL, exact: true }).click()
    const intro = page.getByRole('main').locator('p').first()
    const outlineItem = page.getByTestId('landing-outline').getByRole('listitem').first()
    for (const locator of [intro, outlineItem]) {
      expect(await locator.evaluate(el => Number.parseFloat(getComputedStyle(el).fontSize))).toBeGreaterThanOrEqual(16)
    }
    await page.getByRole('link', { name: ABOUT_DRAWER_TITLE }).click()
    const panelText = page.getByRole('complementary', { name: ABOUT_DRAWER_TITLE }).getByRole('tabpanel').locator('p').first()
    expect(await panelText.evaluate(el => Number.parseFloat(getComputedStyle(el).fontSize))).toBeGreaterThanOrEqual(16)
  })

  test('has no WCAG 2.2 AA violations with the inspector, the outline, the animation and a drawer open', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 })
    await openLanding(page)
    expect(await axe(page)).toEqual([])
    await node(page, 'n-orders').click()
    await expect(inspector(page)).toBeVisible()
    expect(await axe(page)).toEqual([])
    await page.getByRole('button', { name: OUTLINE_LABEL, exact: true }).click()
    await page.getByRole('button', { name: 'Show connection direction' }).click()
    expect(await axe(page)).toEqual([])
    await page.getByRole('link', { name: ABOUT_DRAWER_TITLE }).click()
    expect(await axe(page)).toEqual([])
    await page.setViewportSize({ width: 320, height: 800 })
    await page.keyboard.press('Escape')
    expect(await axe(page)).toEqual([])
  })
})

// Opened at phone size, as a phone does: a page narrowed later can keep a larger view of the example.
test.describe('landing page: opened on a phone', () => {
  for (const [width, height] of [[480, 900], [412, 823], [390, 844], [320, 568]] as const) {
    for (const area of ['Architecture', 'Cloud', 'Pipeline']) {
      test(`the ${area} example has no WCAG 2.2 AA violations at ${width} × ${height}`, async ({ page }) => {
        await page.setViewportSize({ width, height })
        await openLanding(page)
        if (area !== 'Architecture') await choose(page, area).click()
        await expectWholeExample(page)
        expect(await axe(page)).toEqual([])
        await page.getByRole('button', { name: OUTLINE_LABEL, exact: true }).click()
        await expect(page.getByTestId('landing-outline')).toBeVisible()
        expect(await axe(page)).toEqual([])
        expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width)
      })
    }
  }

  test('connections are named text there, and the outline gives the details the inspector has on a wide screen', async ({ page }) => {
    const name = 'Publish connection from Order Service to Message broker'
    await openLanding(page)
    await canvas(page).getByRole('button', { name }).click()
    const details = await inspector(page).locator('dd').allInnerTexts()
    const description = details.at(-1)!

    // The page narrows with that connection open: it closes, because it can no longer be reached.
    await page.setViewportSize({ width: 390, height: 844 })
    await expect(inspector(page)).toBeHidden()
    await expect(canvas(page).getByRole('button', { name: / connection from / })).toHaveCount(0)
    for (const edge of edgeNames) await expect(canvas(page).getByText(edge, { exact: true })).toHaveCount(1)
    await page.getByRole('button', { name: OUTLINE_LABEL, exact: true }).click()
    const line = page.getByTestId('landing-outline').getByRole('listitem').filter({ hasText: name })
    await expect(line).toContainText(description)
    // From and To are in the connection's name; what is left are its facts.
    for (const fact of details.slice(2, -1)) await expect(line).toContainText(fact)

    // Cards still open their details.
    await page.getByRole('button', { name: 'Close outline' }).click()
    await node(page, 'n-orders').click()
    await expect(inspector(page)).toBeVisible()
  })
})

test('when the page narrows, focus on a connection or in its inspector moves to the card it starts from', async ({ page }) => {
  await openLanding(page)
  const label = canvas(page).getByRole('button', { name: 'Publish connection from Order Service to Message broker' })
  const close = page.getByRole('button', { name: 'Close inspector' })
  for (const start of ['label', 'opened label', 'inspector']) {
    await page.setViewportSize({ width: 1280, height: 720 })
    await label.focus()
    if (start !== 'label') await page.keyboard.press('Enter')
    if (start === 'inspector') await close.focus()
    await page.setViewportSize({ width: 390, height: 844 })
    await expect(inspector(page), start).toBeHidden()
    await expect(node(page, 'n-orders'), start).toBeFocused()
  }

  // An open card stays open, and focus stays where it was.
  await page.setViewportSize({ width: 1280, height: 720 })
  await node(page, 'n-broker').focus()
  await page.keyboard.press('Enter')
  await close.focus()
  await page.setViewportSize({ width: 390, height: 844 })
  await expect(label).toHaveCount(0)
  await expect(inspector(page)).toBeVisible()
  await expect(close).toBeFocused()
})

test.describe('landing page: placement', () => {
  type Box = { x: number, y: number, width: number, height: number }
  const overlaps = (a: Box, b: Box) => a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height
  const boxOf = async (locator: Locator) => (await locator.boundingBox())!

  for (const [width, height] of [[1288, 648], [1440, 900]] as const) {
    test(`at ${width} × ${height} the example, the outline and the introduction never overlap`, async ({ page }) => {
      await page.setViewportSize({ width, height })
      await openLanding(page)
      const intro = page.locator('section[aria-labelledby="landing-title"]')
      const introParts = [intro.locator('h1'), intro.locator('p:visible'), intro.getByRole('link', { name: 'Design an architecture' }), intro.getByRole('link', { name: 'Explore templates' })]
      const nodes = EXAMPLE_DOCUMENT.nodes.map(n => node(page, n.id))
      for (const part of introParts) {
        for (const each of nodes) expect(overlaps(await boxOf(part), await boxOf(each))).toBe(false)
      }

      await page.getByRole('button', { name: OUTLINE_LABEL, exact: true }).click()
      const outline = page.getByTestId('landing-outline')
      await expect(outline).toBeVisible()
      // The example re-fits beside the outline.
      await expect.poll(async () => {
        const box = await boxOf(outline)
        const hits = await Promise.all(nodes.map(async each => overlaps(box, await boxOf(each))))
        return hits.filter(Boolean).length
      }).toBe(0)
      for (const part of introParts) expect(overlaps(await boxOf(part), await boxOf(outline))).toBe(false)
      await page.getByRole('button', { name: 'Close outline' }).click()
      await expect(outline).toBeHidden()
      await expect(page.getByRole('button', { name: OUTLINE_LABEL, exact: true })).toBeFocused()
    })
  }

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
