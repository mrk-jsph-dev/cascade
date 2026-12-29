import { expect, test, type Locator, type Page } from './test'
import { startDesign, viewSettled } from './helpers'

/** A blank design with two Services placed side by side, shown on the canvas with nothing selected. */
async function twoCards(page: Page): Promise<void> {
  await startDesign(page, ['Service', 'Service'])
  await page.keyboard.press('Escape')
  await expect(selected(page)).toHaveCount(0)
  await viewSettled(page)
}

const cards = (page: Page): Locator => page.locator('.vue-flow__node-arch')
const selected = (page: Page): Locator => page.locator('.vue-flow__node-arch.selected')
const transform = (page: Page): Promise<string> => page.locator('.vue-flow__viewport').evaluate(el => (el as HTMLElement).style.transform)

/** A point on empty canvas, left of every card and right of the toolbar. */
async function emptyPoint(page: Page): Promise<{ x: number, y: number }> {
  const pane = (await page.locator('.vue-flow').boundingBox())!
  return { x: pane.x + 170, y: pane.y + pane.height / 2 }
}

/** Corners just outside both cards' combined box. */
async function aroundCards(page: Page): Promise<{ from: { x: number, y: number }, to: { x: number, y: number } }> {
  const boxes = await cards(page).locator('.arch-node').evaluateAll(nodes => nodes.map((node) => {
    const r = node.getBoundingClientRect()
    return { left: r.left, top: r.top, right: r.right, bottom: r.bottom }
  }))
  return {
    from: { x: Math.min(...boxes.map(b => b.left)) - 30, y: Math.min(...boxes.map(b => b.top)) - 30 },
    to: { x: Math.max(...boxes.map(b => b.right)) + 30, y: Math.max(...boxes.map(b => b.bottom)) + 30 },
  }
}

async function drag(page: Page, from: { x: number, y: number }, to: { x: number, y: number }, button: 'left' | 'middle' | 'right' = 'left'): Promise<void> {
  await page.mouse.move(from.x, from.y)
  await page.mouse.down({ button })
  await page.mouse.move(to.x, to.y, { steps: 10 })
  await page.mouse.up({ button })
}

test.describe('canvas gestures', () => {
  test('a plain drag on empty canvas selects a box of components and does not pan', async ({ page }) => {
    await twoCards(page)
    const before = await transform(page)
    const { from, to } = await aroundCards(page)
    await drag(page, from, to)
    await expect(selected(page)).toHaveCount(2)
    expect(await transform(page)).toBe(before)
  })

  test('Space + drag pans without selecting, after a toolbar button and after a card were used', async ({ page }) => {
    await twoCards(page)
    // Focus on a toolbar button: Space must not activate it.
    await page.getByRole('group', { name: 'Canvas zoom' }).getByRole('button', { name: 'Zoom in' }).click()
    const before = await transform(page)
    const start = await emptyPoint(page)
    await page.keyboard.down('Space')
    await drag(page, start, { x: start.x + 120, y: start.y + 60 })
    await page.keyboard.up('Space')
    expect(await transform(page)).not.toBe(before)
    await expect(selected(page)).toHaveCount(0)

    // With a card selected, Space + drag on empty canvas pans and keeps the selection.
    await cards(page).first().click()
    await expect(selected(page)).toHaveCount(1)
    const afterSelect = await transform(page)
    await page.keyboard.down('Space')
    await drag(page, start, { x: start.x + 80, y: start.y - 40 })
    await page.keyboard.up('Space')
    expect(await transform(page)).not.toBe(afterSelect)
    await expect(selected(page)).toHaveCount(1)
  })

  for (const button of ['middle', 'right'] as const) {
    test(`a ${button} drag pans`, async ({ page }) => {
      await twoCards(page)
      const menus = await page.evaluateHandle(() => {
        const seen: boolean[] = []
        window.addEventListener('contextmenu', event => seen.push(event.defaultPrevented))
        return seen
      })
      const before = await transform(page)
      const start = await emptyPoint(page)
      await drag(page, start, { x: start.x + 120, y: start.y + 60 }, button)
      expect(await transform(page)).not.toBe(before)
      await expect(selected(page)).toHaveCount(0)
      // The browser's menu never opens over a right-drag pan.
      if (button === 'right') expect(await menus.evaluate(seen => seen.every(Boolean))).toBe(true)
    })
  }

  test('the Pan tool makes a plain drag pan', async ({ page }) => {
    await twoCards(page)
    await page.getByRole('toolbar', { name: 'Canvas tools' }).getByRole('button', { name: 'Hand' }).click()
    const before = await transform(page)
    const start = await emptyPoint(page)
    await drag(page, start, { x: start.x + 120, y: start.y + 60 })
    expect(await transform(page)).not.toBe(before)
    await expect(selected(page)).toHaveCount(0)
  })

  test('scrolling moves the canvas, with ⌘ or Ctrl it zooms, and double-clicking empty canvas does neither', async ({ page }) => {
    await twoCards(page)
    const start = await emptyPoint(page)
    const before = await transform(page)
    await page.mouse.dblclick(start.x, start.y)
    expect(await transform(page)).toBe(before)
    // It wrote text there instead; an empty one is gone again when its editor closes.
    await page.keyboard.press('Escape')
    await expect(page.locator('.vue-flow__node-annotation')).toHaveCount(0)
    await page.mouse.move(start.x, start.y)
    const view = async () => {
      const [, x, y, zoom] = (await transform(page)).match(/translate\((-?[\d.]+)px, (-?[\d.]+)px\) scale\(([\d.]+)\)/)!
      return { x: Math.round(Number(x)), y: Math.round(Number(y)), zoom: Number(zoom) }
    }
    const from = await view()
    await page.mouse.wheel(40, 120)
    await expect.poll(view).toEqual({ x: from.x - 40, y: from.y - 120, zoom: from.zoom })
    // Over a card it is the same.
    await cards(page).first().hover()
    await page.mouse.wheel(0, -120)
    await expect.poll(view).toEqual({ x: from.x - 40, y: from.y, zoom: from.zoom })
    // Ctrl works everywhere: a pinch on a Mac arrives as scrolling with Ctrl held.
    await page.keyboard.down('Control')
    await expect.poll(async () => {
      await page.mouse.wheel(0, 40)
      return (await view()).zoom
    }).toBeLessThan(from.zoom)
    await page.keyboard.up('Control')
  })

  test('zooming in and straight back out leaves the view where it was', async ({ page }) => {
    await twoCards(page)
    const zoom = () => page.locator('.vue-flow__viewport').evaluate(el => new DOMMatrix((el as HTMLElement).style.transform).a)
    const from = await zoom()
    // Both in one task, so the zoom control hears of them together.
    const between = await page.locator('.vue-flow__pane').evaluate((pane) => {
      const { left, top, height } = pane.getBoundingClientRect()
      const turn = (deltaY: number) => pane.dispatchEvent(new WheelEvent('wheel', { deltaY, ctrlKey: true, clientX: left + 170, clientY: top + height / 2, bubbles: true, cancelable: true }))
      turn(40)
      const { a } = new DOMMatrix(document.querySelector<HTMLElement>('.vue-flow__viewport')!.style.transform)
      turn(-40)
      return a
    })
    // Longer than the zoom control's own move takes.
    await page.waitForTimeout(500)
    await viewSettled(page)
    expect(await zoom(), `was ${between} in between`).toBeCloseTo(from, 3)
  })

  for (const modifier of ['Shift', 'ControlOrMeta'] as const) {
    test(`${modifier} + click adds a component to the selection`, async ({ page }) => {
      await twoCards(page)
      await cards(page).nth(0).click()
      await cards(page).nth(1).click({ modifiers: [modifier] })
      await expect(selected(page)).toHaveCount(2)
    })
  }
})

test.describe('touch', () => {
  // Chromium fires touch events only in a touch-enabled context.
  test.use({ hasTouch: true })

  test('a one-finger touch drag on empty canvas pans and selects nothing', async ({ page, browserName }) => {
    test.skip(browserName !== 'chromium', 'Touch drags are dispatched through the Chromium DevTools protocol')
    await twoCards(page)
    const before = await transform(page)
    const start = await emptyPoint(page)
    const cdp = await page.context().newCDPSession(page)
    const touch = (type: 'touchStart' | 'touchMove' | 'touchEnd', x: number, y: number) =>
      cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y }] })
    await touch('touchStart', start.x, start.y)
    for (let step = 1; step <= 10; step++) await touch('touchMove', start.x + step * 12, start.y + step * 6)
    await touch('touchEnd', start.x + 120, start.y + 60)
    await expect.poll(() => transform(page)).not.toBe(before)
    await expect(selected(page)).toHaveCount(0)
  })
})
