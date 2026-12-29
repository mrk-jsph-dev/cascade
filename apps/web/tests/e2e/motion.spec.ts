import { expect, test, type Page } from './test'
import { fitCanvas, startDesign, viewSettled } from './helpers'

async function rectangle(page: Page): Promise<void> {
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto('/app/sketch')
  await expect(page.locator('.vue-flow__pane')).toBeVisible()
  await page.keyboard.press('b')
  await page.mouse.move(500, 300)
  await page.mouse.down()
  await page.mouse.move(700, 420, { steps: 4 })
  await page.mouse.up()
  await expect(page.locator('.vue-flow__node-annotation textarea')).toBeFocused()
  await page.keyboard.type('Lift')
  await page.keyboard.press(process.platform === 'darwin' ? 'Meta+Enter' : 'Control+Enter')
  await page.keyboard.press('Escape')
}

const content = (page: Page) => page.locator('.vue-flow__node-annotation > .annotation').first()

test('a dragged item lifts with an eased transition and settles when dropped', async ({ page }) => {
  await rectangle(page)
  expect(await content(page).evaluate(el => getComputedStyle(el).transitionDuration)).toContain('0.2s')
  await page.mouse.move(600, 360)
  await page.mouse.down()
  await page.mouse.move(640, 400, { steps: 6 })
  await expect(content(page)).toHaveCSS('transform', /matrix\(1\.02/)
  await page.mouse.up()
  await expect(content(page)).toHaveCSS('transform', 'none')
})

test.describe('with reduced motion', () => {
  test.use({ reducedMotion: 'reduce' })

  test('the lift applies at once, with no transition', async ({ page }) => {
    await rectangle(page)
    expect(await content(page).evaluate(el => getComputedStyle(el).transitionDuration)).toMatch(/^0s(, 0s)*$/)
  })
})

test.describe('dragging and the bin', () => {
  const cards = (page: Page) => page.locator('.vue-flow__node-arch')
  const place = async (page: Page, index = 0) => {
    const box = (await cards(page).nth(index).boundingBox())!
    return { x: box.x + box.width / 2, y: box.y + box.height / 2 }
  }
  /** Nothing is shown away from its place any more, and no copy is left over. */
  const settled = async (page: Page) => {
    // Two frames first: what was just let go starts to catch up in the next one.
    await expect.poll(() => page.locator('.vue-flow__node').evaluateAll(async (nodes) => {
      for (let i = 0; i < 2; i++) await new Promise(resolve => requestAnimationFrame(resolve))
      return nodes.filter(n => (n as HTMLElement).style.translate).length
    })).toBe(0)
    await expect(page.locator('[data-fold-layer] > *')).toHaveCount(0)
  }
  async function twoCards(page: Page): Promise<void> {
    await startDesign(page, ['Service', 'Database'])
    await page.keyboard.press('Escape')
    await viewSettled(page)
  }

  test('an item dropped into the bin is deleted, says so, and undo brings it back', async ({ page }) => {
    await twoCards(page)
    await expect(page.getByTestId('bin')).toHaveCount(0)
    const from = await place(page)
    await page.mouse.move(from.x, from.y)
    await page.mouse.down()
    await page.mouse.move(from.x + 40, from.y + 40, { steps: 5 })
    const bin = page.getByTestId('bin')
    await expect(bin).toBeVisible()
    await expect(page.locator('.left-behind')).toHaveCount(1)
    const at = (await bin.boundingBox())!
    await page.mouse.move(at.x + at.width / 2, at.y + at.height / 2, { steps: 8 })
    await expect(bin).toHaveClass(/near/)
    await expect(page.getByText('Let go to delete.')).toBeVisible()
    await page.mouse.up()
    await expect(cards(page)).toHaveCount(1)
    await expect(bin).toContainText('1 removed')
    await expect(bin).toHaveCount(0)
    await settled(page)
    await page.keyboard.press('ControlOrMeta+z')
    await expect(cards(page)).toHaveCount(2)
    await settled(page)
    const back = await place(page)
    expect(Math.hypot(back.x - from.x, back.y - from.y)).toBeLessThan(2)
  })

  test('an item let go beside the bin stays, and one that lies under it can be moved', async ({ page }) => {
    await twoCards(page)
    const from = await place(page)
    await page.mouse.move(from.x, from.y)
    await page.mouse.down()
    await page.mouse.move(from.x + 40, from.y + 40, { steps: 5 })
    const at = (await page.getByTestId('bin').boundingBox())!
    const [x, y] = [at.x + at.width / 2, at.y + at.height / 2]
    await page.mouse.move(x, y, { steps: 8 })
    await page.mouse.move(x, y - 60, { steps: 4 })
    await page.mouse.up()
    await expect(cards(page)).toHaveCount(2)
    await expect(page.getByTestId('bin')).toHaveCount(0)
    // The card's lower edge lies where the bin comes up.
    await page.mouse.move(x, y - 34)
    await page.mouse.down()
    await page.mouse.move(x + 6, y - 28, { steps: 3 })
    await page.mouse.up()
    await expect(cards(page)).toHaveCount(2)
  })

  test('cards dragged together land where they were dropped, with their lines', async ({ page }) => {
    await twoCards(page)
    await page.keyboard.press('ControlOrMeta+a')
    const [a, b] = [await place(page, 0), await place(page, 1)]
    await page.mouse.move(a.x, a.y)
    await page.mouse.down()
    await page.mouse.move(a.x + 60, a.y - 80, { steps: 6 })
    await page.mouse.up()
    await settled(page)
    const [c, d] = [await place(page, 0), await place(page, 1)]
    expect(Math.abs((d.x - c.x) - (b.x - a.x))).toBeLessThan(2)
    expect(Math.abs((d.y - c.y) - (b.y - a.y))).toBeLessThan(2)
  })

  test('undo of a move glides back', async ({ page }) => {
    await twoCards(page)
    const from = await place(page)
    await page.mouse.move(from.x, from.y)
    await page.mouse.down()
    await page.mouse.move(from.x, from.y - 160, { steps: 6 })
    await page.mouse.up()
    await settled(page)
    await page.evaluate(() => {
      const seen: string[] = []
      Object.assign(window, { seen })
      new MutationObserver(all => all.forEach(({ target }) => seen.push((target as HTMLElement).style.translate)))
        .observe(document.querySelector('.vue-flow__node-arch')!, { attributes: true, attributeFilter: ['style'] })
    })
    await page.keyboard.press('ControlOrMeta+z')
    await settled(page)
    // It starts near where the card was; how many frames follow depends on the machine.
    const [first] = (await page.evaluate(() => (window as unknown as { seen: string[] }).seen)).filter(Boolean)
    expect(Number(first?.split(' ')[1]?.replace('px', ''))).toBeLessThan(-80)
    const back = await place(page)
    expect(Math.hypot(back.x - from.x, back.y - from.y)).toBeLessThan(2)
  })

  test('on a phone the panel of the selected item makes way for the bin', async ({ page }) => {
    await twoCards(page)
    await page.setViewportSize({ width: 390, height: 780 })
    await fitCanvas(page)
    const from = await place(page)
    await page.mouse.click(from.x, from.y)
    const panel = page.getByTestId('selection-panel')
    await expect(panel).toBeVisible()
    await viewSettled(page)
    const at = await place(page)
    await page.mouse.move(at.x, at.y)
    await page.mouse.down()
    await page.mouse.move(at.x + 20, at.y + 20, { steps: 4 })
    await expect(panel).toHaveCSS('opacity', '0')
    await expect(page.getByTestId('bin')).toBeVisible()
    await page.mouse.up()
    await expect(panel).toHaveCSS('opacity', '1')
    await expect(cards(page)).toHaveCount(2)
  })

  test.describe('with reduced motion', () => {
    test.use({ reducedMotion: 'reduce' })

    test('the bin works and nothing glides', async ({ page }) => {
      await twoCards(page)
      const from = await place(page)
      await page.mouse.move(from.x, from.y)
      await page.mouse.down()
      await page.mouse.move(from.x + 40, from.y + 40, { steps: 5 })
      const at = (await page.getByTestId('bin').boundingBox())!
      await page.mouse.move(at.x + at.width / 2, at.y + at.height / 2, { steps: 5 })
      await page.mouse.up()
      await expect(cards(page)).toHaveCount(1)
      await page.keyboard.press('ControlOrMeta+z')
      await expect(cards(page)).toHaveCount(2)
      expect(await cards(page).evaluateAll(nodes => nodes.map(n => (n as HTMLElement).style.translate))).toEqual(['', ''])
    })
  })
})
