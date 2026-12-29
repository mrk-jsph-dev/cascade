import { expect, test, type Locator, type Page } from './test'
import { card, openSidebar, startDesign, viewSettled } from './helpers'

// The sidebar takes the form the window has room for: docked beside the canvas, a drawer over its
// right side, or on a phone a sheet over its lower part. What is selected stays in view in each.

const panel = (page: Page): Locator => page.locator('#design-details')
const view = (page: Page) => page.locator('.vue-flow__viewport').getAttribute('style')
/** Waits until the panel has stopped moving. */
async function atRest(page: Page): Promise<void> {
  await expect(panel(page)).toBeVisible()
  await expect.poll(() => page.evaluate(() => document.getAnimations().filter(a => a.playState === 'running' && a.effect?.getTiming().iterations !== Infinity).length)).toBe(0)
  await viewSettled(page)
}

test('docked: one panel shows the item, with its tools inside, and the page never scrolls sideways', async ({ page }) => {
  await startDesign(page, ['Service'])
  await card(page, 'Service').click()
  await expect(page.getByTestId('selection-panel')).toHaveCount(1)
  await openSidebar(page, 'Details')
  await atRest(page)
  await expect(panel(page).getByTestId('selection-panel')).toHaveCount(1)
  await expect(page.getByTestId('selection-panel')).toHaveCount(1)

  const [canvas, details] = [(await page.locator('#design-canvas').boundingBox())!, (await panel(page).boundingBox())!]
  expect(details.x).toBeGreaterThanOrEqual(canvas.x + canvas.width - 1)
  expect(details.x + details.width).toBeLessThanOrEqual(1440)

  await panel(page).getByRole('button', { name: 'Close panel' }).click()
  await expect(panel(page)).toBeHidden()
  await expect(page.getByTestId('selection-panel')).toHaveCount(1)
  // Focus on something outside the window would scroll the page to it.
  await page.evaluate(() => document.querySelector('#main')!.scrollTo({ left: 400 }))
  expect(await page.evaluate(() => [document.documentElement.scrollLeft, document.querySelector('#main')!.scrollLeft])).toEqual([0, 0])
})

for (const { name, width, height } of [{ name: 'tablet', width: 850, height: 900 }, { name: 'phone', width: 390, height: 780 }]) {
  test(`${name}: the selected item moves out from under the drawer, and back when it closes`, async ({ page }) => {
    await startDesign(page, ['Service'], width)
    await page.setViewportSize({ width, height })
    await card(page, 'Service').click({ force: true })
    await viewSettled(page)
    const before = await view(page)
    await openSidebar(page, 'Details')
    await atRest(page)

    const [item, drawer] = [(await card(page, 'Service').boundingBox())!, (await panel(page).boundingBox())!]
    if (name === 'phone') expect(item.y + item.height).toBeLessThanOrEqual(drawer.y)
    else expect(item.x + item.width).toBeLessThanOrEqual(drawer.x)
    expect(item.x).toBeGreaterThanOrEqual(0)
    expect(item.y).toBeGreaterThanOrEqual(0)

    await panel(page).getByRole('button', { name: 'Close panel' }).click()
    await expect(panel(page)).toBeHidden()
    await expect.poll(() => view(page)).toBe(before)
  })
}

test('phone: a short pull leaves the sheet open and a long one closes it', async ({ page }) => {
  await startDesign(page, ['Service'], 390)
  await page.setViewportSize({ width: 390, height: 780 })
  await card(page, 'Service').click({ force: true })
  await openSidebar(page, 'Details')
  await atRest(page)

  const pull = async (by: number): Promise<void> => {
    const { x, y, width, height } = (await page.getByTestId('sheet-handle').boundingBox())!
    await page.mouse.move(x + width / 2, y + height / 2)
    await page.mouse.down()
    await page.mouse.move(x + width / 2, y + height / 2 + by, { steps: 4 })
    await page.mouse.up()
  }
  const top = (await panel(page).boundingBox())!.y
  await pull(50)
  await atRest(page)
  expect((await panel(page).boundingBox())!.y).toBeCloseTo(top, 0)
  await pull(180)
  await expect(panel(page)).toBeHidden()
})
