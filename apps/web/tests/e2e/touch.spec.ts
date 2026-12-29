import { place } from './helpers'
import { expect, test, type Page } from './test'

// A phone and a small tablet, as a finger uses them: coarse pointer and touch events.
const DEVICES = [
  { name: 'phone 320', width: 320, height: 640 },
  { name: 'phone 390', width: 390, height: 844 },
  { name: 'tablet 850', width: 850, height: 1100 },
]

/** Visible canvas-control buttons smaller than 44 × 44 px, and pairs that overlap. */
async function targetProblems(page: Page): Promise<{ small: string[], overlapping: string[] }> {
  return page.evaluate(() => {
    const visible = (el: Element) => {
      const r = el.getBoundingClientRect()
      return r.width > 1 && r.height > 1 && getComputedStyle(el).visibility !== 'hidden'
    }
    const buttons = [...document.querySelectorAll('.canvas-chrome button, .canvas-chrome [role="tab"]')].filter(visible)
    const name = (el: Element) => el.getAttribute('aria-label') ?? el.textContent?.trim() ?? el.tagName
    const small = buttons.filter((b) => {
      const r = b.getBoundingClientRect()
      return Math.round(r.width) < 44 || Math.round(r.height) < 44
    }).map(b => `${name(b)} ${Math.round(b.getBoundingClientRect().width)}×${Math.round(b.getBoundingClientRect().height)}`)
    const overlapping: string[] = []
    for (let i = 0; i < buttons.length; i++) {
      for (let j = i + 1; j < buttons.length; j++) {
        const a = buttons[i]!.getBoundingClientRect()
        const b = buttons[j]!.getBoundingClientRect()
        if (buttons[i]!.contains(buttons[j]!) || buttons[j]!.contains(buttons[i]!)) continue
        const x = Math.min(a.right, b.right) - Math.max(a.left, b.left)
        const y = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top)
        if (x > 1 && y > 1) overlapping.push(`${name(buttons[i]!)} / ${name(buttons[j]!)}`)
      }
    }
    return { small, overlapping }
  })
}

test.describe('touch', () => {
  test.use({ hasTouch: true, isMobile: false })

  for (const device of DEVICES) {
    test(`canvas controls are 44 px targets that do not overlap (${device.name})`, async ({ page }) => {
      await page.setViewportSize({ width: device.width, height: device.height })
      await page.goto('/app/sketch')
      await expect(page.locator('.vue-flow__pane')).toBeVisible()
      expect(await page.evaluate(() => matchMedia('(pointer: coarse)').matches)).toBe(true)
      expect(await targetProblems(page)).toEqual({ small: [], overlapping: [] })
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
      expect(overflow).toBeLessThanOrEqual(0)
    })
  }

  test('a long press adds a shape to the selection; a pinch zooms the canvas', async ({ page, browserName }) => {
    // Touch input is dispatched over the Chrome DevTools Protocol; WebKit runs the target checks above.
    test.skip(browserName !== 'chromium', 'CDP touch input is Chromium-only')
    await page.setViewportSize({ width: 850, height: 1100 })
    await page.goto('/app/sketch')
    await expect(page.locator('.vue-flow__pane')).toBeVisible()
    const cdp = await page.context().newCDPSession(page)
    const touch = async (type: 'touchStart' | 'touchMove' | 'touchEnd', points: Array<{ x: number, y: number }>) =>
      cdp.send('Input.dispatchTouchEvent', { type, touchPoints: points.map((p, id) => ({ ...p, id })) })

    // Two rectangles, drawn with the mouse for speed.
    for (const [x, label] of [[200, 'One'], [500, 'Two']] as const) {
      await page.keyboard.press('b')
      await page.mouse.move(x, 400)
      await page.mouse.down()
      await page.mouse.move(x + 160, 500, { steps: 4 })
      await page.mouse.up()
      await expect(page.locator('.vue-flow__node-annotation textarea')).toBeFocused()
      await page.keyboard.type(label)
      await page.keyboard.press(process.platform === 'darwin' ? 'Meta+Enter' : 'Control+Enter')
    }
    await page.keyboard.press('Escape')
    await page.locator('.vue-flow__node-annotation', { hasText: 'One' }).click()
    await expect(page.locator('.vue-flow__node-annotation.selected')).toHaveCount(1)

    // Hold a finger still on the second rectangle: it joins the selection.
    await touch('touchStart', [{ x: 580, y: 450 }])
    await page.waitForTimeout(700)
    await touch('touchEnd', [])
    await expect(page.locator('.vue-flow__node-annotation.selected')).toHaveCount(2)

    // Two fingers spreading apart zoom in.
    const before = await page.locator('.vue-flow__viewport').getAttribute('style')
    await touch('touchStart', [{ x: 400, y: 700 }, { x: 460, y: 700 }])
    for (let step = 1; step <= 8; step++) await touch('touchMove', [{ x: 400 - step * 15, y: 700 }, { x: 460 + step * 15, y: 700 }])
    await touch('touchEnd', [])
    await expect.poll(async () => page.locator('.vue-flow__viewport').getAttribute('style')).not.toBe(before)
    const scale = await page.locator('.vue-flow__viewport').evaluate(el => new DOMMatrix(getComputedStyle(el).transform).a)
    expect(scale).toBeGreaterThan(1)
  })

  test('a finger dragging inside a group frame pans the canvas; dragging the group name moves the group', async ({ page, browserName }) => {
    test.skip(browserName !== 'chromium', 'CDP touch input is Chromium-only')
    await page.setViewportSize({ width: 850, height: 1100 })
    await page.goto('/app/sketch')
    await expect(page.locator('.vue-flow__pane')).toBeVisible()
    const cdp = await page.context().newCDPSession(page)
    const drag = async (from: { x: number, y: number }, dx: number) => {
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ ...from, id: 0 }] })
      for (let step = 1; step <= 8; step++) {
        await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: from.x + (dx * step) / 8, y: from.y, id: 0 }] })
      }
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
    }

    await place(page, 'Service', { at: { x: 450, y: 500 } })
    const card = page.locator('.vue-flow__node-arch')
    await expect(card).toHaveCount(1)
    await page.getByTestId('selection-panel').getByRole('button', { name: 'Group' }).click()
    const group = page.locator('.vue-flow__node-archGroup')
    await expect(group).toHaveCount(1)

    // The node's own transform is its position on the canvas; the viewport's is the pan.
    const position = () => card.evaluate(el => (el as HTMLElement).style.transform)
    const pan = () => page.locator('.vue-flow__viewport').evaluate(el => (el as HTMLElement).style.transform)
    const frame = (await group.boundingBox())!
    // Inside the frame, clear of its resize corners and of the card and its connection points.
    const inside = { x: frame.x + 40, y: frame.y + frame.height - 8 }
    expect(await page.evaluate(p => !!document.elementFromPoint(p.x, p.y)?.closest('.vue-flow__node-arch'), inside)).toBe(false)

    const placed = await position()
    const panned = await pan()
    await drag(inside, 120)
    await expect.poll(pan).not.toBe(panned)
    expect(await position()).toBe(placed)

    const name = (await group.locator('.group-drag-handle').boundingBox())!
    await drag({ x: name.x + name.width / 2, y: name.y + name.height / 2 }, 120)
    await expect.poll(position).not.toBe(placed)
  })

  test('drawing with a finger leaves the shapes already on the canvas where they are', async ({ page, browserName }) => {
    test.skip(browserName !== 'chromium', 'CDP touch input is Chromium-only')
    await page.setViewportSize({ width: 390, height: 844 })
    await page.goto('/app/sketch')
    await expect(page.locator('.vue-flow__pane')).toBeVisible()
    const cdp = await page.context().newCDPSession(page)
    const touch = async (type: 'touchStart' | 'touchMove' | 'touchEnd', points: Array<{ x: number, y: number }>) =>
      cdp.send('Input.dispatchTouchEvent', { type, touchPoints: points.map((p, id) => ({ ...p, id })) })
    const draw = async (tool: RegExp, from: { x: number, y: number }, to: { x: number, y: number }) => {
      await page.getByRole('button', { name: 'Draw' }).tap()
      await page.getByRole('menuitem', { name: tool }).tap()
      await expect(page.getByRole('menu')).toHaveCount(0)
      await touch('touchStart', [from])
      for (let step = 1; step <= 8; step++) await touch('touchMove', [{ x: from.x + ((to.x - from.x) * step) / 8, y: from.y + ((to.y - from.y) * step) / 8 }])
      // The finger rests before lifting. After a release at speed, Chromium on Linux drops the click
      // of a tap that follows within about half a second.
      await page.waitForTimeout(150)
      await touch('touchEnd', [])
    }
    const shapes = page.locator('.vue-flow__node-annotation:not(:has([data-shape="arrow"]))')
    const boxes = () => shapes.evaluateAll(all => all.map((el) => {
      const { x, y } = el.getBoundingClientRect()
      return [Math.round(x), Math.round(y)]
    }).sort((a, b) => a[1]! - b[1]!))

    for (const [index, y] of [220, 400].entries()) {
      await draw(/^Box/, { x: 120, y }, { x: 260, y: y + 70 })
      await expect(shapes).toHaveCount(index + 1)
      await expect(shapes.locator('textarea')).toBeFocused()
      await page.keyboard.insertText(`Box ${y}`)
      await touch('touchStart', [{ x: 340, y: 340 }])
      await touch('touchEnd', [])
      await expect(shapes.locator('textarea')).toHaveCount(0)
    }
    await expect.poll(boxes).toEqual([[120, 220], [120, 400]])

    // An arrow starts on a selected shape and ends on the other: neither moves, and both ends attach.
    await touch('touchStart', [{ x: 190, y: 255 }])
    await touch('touchEnd', [])
    await expect(page.locator('.vue-flow__node-annotation.selected')).toHaveCount(1)
    await draw(/^Arrow/, { x: 190, y: 255 }, { x: 190, y: 435 })
    await expect(page.locator('.vue-flow__node-annotation [data-shape="arrow"]')).toHaveCount(1)
    await expect(page.getByText('Arrow attached at both ends.')).toBeAttached()
    expect(await boxes()).toEqual([[120, 220], [120, 400]])
  })
})
