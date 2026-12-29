import { expect, test, type Locator, type Page } from './test'
import { openSidebar } from './helpers'

// Arrows attach to components and shapes: drawn onto them, pulled out of a shape's connection
// points, re-aimed with their end handles or from the inspector, and they follow what they are
// attached to, each change one undo step.

const arrows = (page: Page): Locator => page.locator('.vue-flow__node-annotation:has(.annotation[data-shape="arrow"])')
const shape = (page: Page, text: string): Locator => page.locator('.vue-flow__node-annotation').filter({ hasText: text })

async function drag(page: Page, from: { x: number, y: number }, to: { x: number, y: number }): Promise<void> {
  await page.mouse.move(from.x, from.y)
  await page.mouse.down()
  await page.mouse.move(to.x, to.y, { steps: 12 })
  await page.mouse.up()
}

async function centre(locator: Locator): Promise<{ x: number, y: number }> {
  const box = (await locator.boundingBox())!
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 }
}

/** Draws a rectangle with a name, using the B key, from `x`, `y` (160 × 100 screen pixels). */
async function rectangle(page: Page, text: string, x: number, y: number): Promise<void> {
  await page.keyboard.press('b')
  await drag(page, { x, y }, { x: x + 160, y: y + 100 })
  // A new rectangle opens its text for typing; ⌘/Ctrl + Enter keeps it.
  await expect(page.locator('.vue-flow__node-annotation textarea')).toBeFocused()
  await page.keyboard.type(text)
  await page.keyboard.press(process.platform === 'darwin' ? 'Meta+Enter' : 'Control+Enter')
  await expect(shape(page, text)).toBeVisible()
}

/** A blank sketch with rectangles Alpha (left) and Beta (right), nothing selected. */
async function twoShapes(page: Page): Promise<void> {
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto('/app/sketch')
  await expect(page.locator('.vue-flow__pane')).toBeVisible()
  await rectangle(page, 'Alpha', 420, 320)
  await rectangle(page, 'Beta', 860, 320)
  await page.keyboard.press('Escape')
}

/** The arrow's end points and the middle of its length in screen pixels, read from its drawn path. */
async function ends(page: Page): Promise<{ start: { x: number, y: number }, end: { x: number, y: number }, middle: { x: number, y: number } }> {
  return arrows(page).first().locator('path[stroke-linecap]').first().evaluate((element) => {
    const path = element as SVGPathElement
    const matrix = path.getScreenCTM()!
    const at = (length: number) => {
      const p = path.getPointAtLength(length)
      const q = new DOMPoint(p.x, p.y).matrixTransform(matrix)
      return { x: q.x, y: q.y }
    }
    const total = path.getTotalLength()
    return { start: at(0), end: at(total), middle: at(total / 2) }
  })
}

async function openArrowInspector(page: Page): Promise<Locator> {
  // Read the middle again on each try: right after an undo or a drag the arrow may still be
  // re-routing, and a click on the old route lands on empty canvas.
  await expect(async () => {
    const { middle } = await ends(page)
    await page.mouse.click(middle.x, middle.y)
    await expect(arrows(page).first()).toHaveClass(/selected/, { timeout: 500 })
  }).toPass({ timeout: 10_000 })
  const panel = await openSidebar(page, 'Details')
  await expect(panel.getByRole('combobox', { name: 'Starts at' })).toBeVisible()
  return panel
}

test('an arrow drawn from one shape onto another attaches to both and follows them', async ({ page }) => {
  await twoShapes(page)
  await page.keyboard.press('a')
  const from = await centre(shape(page, 'Alpha'))
  const to = await centre(shape(page, 'Beta'))
  await page.mouse.move(from.x, from.y)
  await page.mouse.down()
  await page.mouse.move(to.x, to.y, { steps: 12 })
  // The target under the pointer is outlined, with its connection points, before letting go.
  await expect(page.getByTestId('attach-target')).toBeVisible()
  await page.mouse.up()
  await expect(arrows(page)).toHaveCount(1)

  // As connections do, the ends touch the middle of the facing sides (no gap), not the centres
  // where the drag began and ended.
  const alpha = (await shape(page, 'Alpha').boundingBox())!
  const beta = (await shape(page, 'Beta').boundingBox())!
  const drawn = await ends(page)
  expect(Math.abs(drawn.start.x - (alpha.x + alpha.width))).toBeLessThan(3)
  expect(Math.abs(drawn.start.y - (alpha.y + alpha.height / 2))).toBeLessThan(3)
  expect(Math.abs(drawn.end.x - beta.x)).toBeLessThan(3)
  expect(Math.abs(drawn.end.y - (beta.y + beta.height / 2))).toBeLessThan(3)

  // Moving Beta down carries the arrow's head with it; undo puts both back.
  await page.keyboard.press('Escape')
  await drag(page, await centre(shape(page, 'Beta')), { x: to.x, y: to.y + 200 })
  await expect.poll(async () => (await ends(page)).end.y).toBeGreaterThan(drawn.end.y + 100)
  await page.keyboard.press(process.platform === 'darwin' ? 'Meta+z' : 'Control+z')
  await expect.poll(async () => Math.round((await ends(page)).end.y)).toBe(Math.round(drawn.end.y))

  const panel = await openArrowInspector(page)
  await expect(panel.getByRole('combobox', { name: 'Starts at' })).toHaveText(/Box: Alpha/)
  await expect(panel.getByRole('combobox', { name: 'Points to' })).toHaveText(/Box: Beta/)
})

test('a selected shape’s connection point draws an attached arrow, and an end handle re-aims or frees it', async ({ page }) => {
  await twoShapes(page)
  await shape(page, 'Alpha').click()
  const connector = page.getByTestId('connector-right')
  await expect(connector).toBeVisible()
  await drag(page, await centre(connector), await centre(shape(page, 'Beta')))
  await expect(arrows(page)).toHaveCount(1)

  // Drag the head off into empty canvas: it is freed where it was let go.
  const panel = await openArrowInspector(page)
  await expect(panel.getByRole('combobox', { name: 'Points to' })).toHaveText(/Box: Beta/)
  const head = page.getByTestId('arrow-end')
  await drag(page, await centre(head), { x: 1000, y: 700 })
  await expect(panel.getByRole('combobox', { name: 'Points to' })).toHaveText(/Not attached/)
  const freed = await ends(page)
  expect(Math.abs(freed.end.x - 1000)).toBeLessThan(3)

  // Drag it back onto Beta: attached again.
  await drag(page, await centre(page.getByTestId('arrow-end')), await centre(shape(page, 'Beta')))
  await expect(panel.getByRole('combobox', { name: 'Points to' })).toHaveText(/Box: Beta/)
})

test('from the keyboard, the inspector connects shapes and attaches or detaches arrow ends', async ({ page }) => {
  await twoShapes(page)
  await shape(page, 'Alpha').click()
  const connect = (await openSidebar(page, 'Details')).getByRole('combobox', { name: 'Draw an arrow to' })
  await connect.focus()
  await page.keyboard.press('Enter')
  await page.getByRole('option', { name: 'Box: Beta' }).press('Enter')
  await expect(arrows(page)).toHaveCount(1)

  const panel = await openArrowInspector(page)
  const start = panel.getByRole('combobox', { name: 'Starts at' })
  await expect(start).toHaveText(/Box: Alpha/)
  await start.focus()
  await page.keyboard.press('Enter')
  await page.getByRole('option', { name: 'Not attached' }).press('Enter')
  await expect(start).toHaveText(/Not attached/)
  // Moving Alpha now leaves the freed tail where it is.
  const before = await ends(page)
  await page.keyboard.press('Escape')
  await drag(page, await centre(shape(page, 'Alpha')), { x: 500, y: 600 })
  const after = await ends(page)
  expect(Math.round(after.start.y)).toBe(Math.round(before.start.y))
})

test('an arrow between shapes is drawn like a connection, and its label is edited on the canvas or in the Line panel', async ({ page }) => {
  await twoShapes(page)
  await shape(page, 'Alpha').click()
  const connect = (await openSidebar(page, 'Details')).getByRole('combobox', { name: 'Draw an arrow to' })
  await connect.focus()
  await page.keyboard.press('Enter')
  await page.getByRole('option', { name: 'Box: Beta' }).press('Enter')
  await expect(arrows(page)).toHaveCount(1)
  const line = arrows(page).first().locator('path[marker-end]')
  // The connections' thin line and closed head.
  await expect(line).toHaveAttribute('stroke-width', '1.5')

  // Double-click the line: the label opens in place; Enter keeps it and it shows as a pill.
  await page.keyboard.press('Escape')
  const { middle } = await ends(page)
  await page.mouse.dblclick(middle.x, middle.y)
  const field = arrows(page).first().getByRole('textbox', { name: 'Label' })
  await expect(field).toBeFocused()
  await field.fill('sends orders')
  await field.press('Enter')
  const label = arrows(page).first().locator('.arrow-label')
  await expect(label).toHaveText('sends orders')
  await expect(label).toHaveCSS('border-radius', /px/)

  // The Line panel edits the same label.
  await page.mouse.click(middle.x, middle.y)
  await page.getByRole('button', { name: /^Line:/ }).click()
  const panelField = page.getByRole('dialog').getByRole('textbox', { name: 'Label' })
  await expect(panelField).toHaveValue('sends orders')
  await panelField.fill('ships orders')
  await panelField.press('Enter')
  await expect(label).toHaveText('ships orders')
})

test('an arrow drawn nearly straight from a shape is straight, holds on when nudged, and shows its color while selected', async ({ page }) => {
  await twoShapes(page)
  // From Alpha's right side to empty canvas, ending a few pixels off its middle.
  await page.keyboard.press('a')
  await drag(page, { x: 583, y: 371 }, { x: 780, y: 377 })
  const drawn = await ends(page)
  expect(drawn.end.y).toBeCloseTo(drawn.start.y, 1)
  expect(drawn.start.x).toBeCloseTo(580, 0)
  expect(drawn.end.x).toBeGreaterThan(drawn.start.x)

  await page.keyboard.press('Escape')
  await drag(page, drawn.middle, { x: drawn.middle.x + 6, y: drawn.middle.y + 9 })
  await expect.poll(async () => (await ends(page)).start).toEqual(drawn.start)

  await page.getByTestId('style-bar').getByRole('button', { name: /^Color/ }).click()
  await page.getByRole('radio', { name: 'Violet' }).first().click()
  const line = arrows(page).first().locator('path[marker-end]')
  await expect(arrows(page).first()).toHaveClass(/selected/)
  await expect(line).toHaveClass(/stroke-tint-violet/)
})
