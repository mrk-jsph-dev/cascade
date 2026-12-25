import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Locator, type Page } from './test'
import { fitCanvas, openLibrary, showView } from './helpers'

const styleBar = (page: Page): Locator => page.getByRole('toolbar', { name: 'Style' })
const group = (page: Page): Locator => page.locator('.vue-flow__node-archGroup')
const card = (page: Page): Locator => page.locator('.vue-flow__node-arch').first()

async function design(page: Page, kinds: string[]): Promise<void> {
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto('/app/sketch')
  await showView(page, 'Outline')
  const palette = page.getByRole('complementary', { name: 'Components' })
  await openLibrary(page)
  for (const kind of kinds) await palette.getByRole('button', { name: new RegExp(`^Add ${kind} `) }).click()
  await palette.getByRole('button', { name: 'Close panel', exact: true }).click()
  await showView(page, 'Canvas')
  await fitCanvas(page)
}

/** Opens one of the style bar's panels, chooses `item` (in the radio group `group`) and closes the panel again. */
async function choose(page: Page, trigger: RegExp, item: string, group?: string): Promise<void> {
  await styleBar(page).getByRole('button', { name: trigger }).click()
  const panel = page.getByRole('dialog')
  const scope = group ? panel.getByRole('radiogroup', { name: group }) : panel
  await scope.getByRole('radio', { name: item, exact: true }).click()
  await expect(scope.getByRole('radio', { name: item, exact: true })).toHaveAttribute('aria-checked', 'true')
  await page.keyboard.press('Escape')
  await expect(panel).toHaveCount(0)
}

test('a shape is styled from the style bar, each change undoes, and the style is kept', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto('/app/sketch')
  await expect(page.locator('.vue-flow__pane')).toBeVisible()
  await page.keyboard.press('r')
  await page.mouse.move(500, 300)
  await page.mouse.down()
  await page.mouse.move(700, 420, { steps: 6 })
  await page.mouse.up()
  await expect(page.locator('.vue-flow__node-annotation textarea')).toBeFocused()
  await page.keyboard.type('Edge zone')
  await page.keyboard.press(process.platform === 'darwin' ? 'Meta+Enter' : 'Control+Enter')
  await expect(styleBar(page)).toBeVisible()

  const text = page.locator('.annotation-text', { hasText: 'Edge zone' })
  await styleBar(page).getByRole('button', { name: 'Bold' }).click()
  await expect(text).toHaveCSS('font-weight', '600')
  await expect(styleBar(page).getByRole('button', { name: 'Bold' })).toHaveAttribute('aria-pressed', 'true')
  await choose(page, /^Text:/, '24 pixels')
  await expect(text).toHaveCSS('font-size', '24px')
  await choose(page, /^Text:/, 'Serif')
  await expect(text).toHaveCSS('font-family', /serif/i)

  // Any whole pixel size can be typed; out-of-range values are brought into 8 to 96.
  await styleBar(page).getByRole('button', { name: /^Text:/ }).click()
  const size = page.getByRole('dialog').getByRole('spinbutton', { name: 'Custom' })
  await size.fill('40')
  await size.press('Enter')
  await expect(text).toHaveCSS('font-size', '40px')
  await size.fill('300')
  await size.press('Enter')
  await expect(size).toHaveValue('96')
  await expect(text).toHaveCSS('font-size', '96px')
  await page.keyboard.press('Escape')
  await expect(page.getByRole('dialog')).toHaveCount(0)

  await choose(page, /^Color:/, 'None (transparent)', 'Background')
  await choose(page, /^Color:/, 'Teal', 'Outline')
  await expect(styleBar(page).getByRole('button', { name: 'Color: Teal' })).toBeVisible()
  // The text color sits in the same Color panel, under the outline; the Text panel has none.
  await choose(page, /^Color:/, 'Red', 'Text color')
  await expect(text).toHaveCSS('color', 'rgb(166, 49, 49)')
  await styleBar(page).getByRole('button', { name: /^Text:/ }).click()
  await expect(page.getByRole('dialog').getByRole('radiogroup', { name: 'Text color' })).toHaveCount(0)
  await page.keyboard.press('Escape')
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await choose(page, /^Line:/, 'Dashed')
  const box = page.locator('.annotation[data-shape="rectangle"] > div[aria-hidden]').first()
  await expect(box).toHaveCSS('border-top-style', 'dashed')
  // Arrowheads are offered for arrows only.
  await styleBar(page).getByRole('button', { name: /^Line:/ }).click()
  await expect(page.getByRole('dialog').getByRole('radiogroup', { name: 'Arrowheads' })).toHaveCount(0)
  await page.keyboard.press('Escape')
  await expect(page.getByRole('dialog')).toHaveCount(0)

  await page.keyboard.press(process.platform === 'darwin' ? 'Meta+z' : 'Control+z')
  await expect(box).toHaveCSS('border-top-style', 'solid')
  await expect(text).toHaveCSS('font-size', '96px')
})

test('an arrow gets heads at both ends, a dotted line and a label', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto('/app/sketch')
  await expect(page.locator('.vue-flow__pane')).toBeVisible()
  await page.keyboard.press('a')
  await page.mouse.move(500, 300)
  await page.mouse.down()
  await page.mouse.move(800, 300, { steps: 6 })
  await page.mouse.up()
  // Until the arrow is on the canvas, a click on its line is a click on the empty pane.
  await expect(page.locator('.annotation[data-shape="arrow"]')).toBeVisible()
  await page.mouse.click(650, 300)
  await expect(styleBar(page)).toBeVisible()
  await choose(page, /^Line:/, 'At both ends')
  const line = page.locator('.annotation[data-shape="arrow"] path[stroke-linecap]').first()
  await expect(line).toHaveAttribute('marker-start', /url\(#/)
  await choose(page, /^Line:/, 'Dotted')
  await expect(line).toHaveAttribute('stroke-dasharray', '2 4')
})

test('a group is renamed on the canvas, styled, and dragged with its members', async ({ page }) => {
  await design(page, ['Service'])
  await page.getByTestId('selection-panel').getByRole('button', { name: 'Group' }).click()
  await expect(group(page)).toHaveCount(1)

  await group(page).getByTitle('Double-click to rename').dblclick()
  const field = group(page).getByRole('textbox')
  await expect(field).toBeFocused()
  await field.fill('Core')
  await field.press('Enter')
  await expect(group(page)).toContainText('Core')
  // The name shows as typed, as the exported diagram draws it.
  const name = group(page).getByTitle('Double-click to rename')
  await expect(name).toHaveCSS('text-transform', 'none')

  await group(page).click({ position: { x: 8, y: 40 } })
  await expect(styleBar(page)).toBeVisible()
  await choose(page, /^Line:/, 'Dotted')

  // A group name is bold by default: Bold shows pressed, turns it light, and turns it back.
  const bold = styleBar(page).getByRole('button', { name: 'Bold' })
  await expect(bold).toHaveAttribute('aria-pressed', 'true')
  await expect(name).toHaveCSS('font-weight', '600')
  await bold.click()
  await expect(bold).toHaveAttribute('aria-pressed', 'false')
  await expect(name).toHaveCSS('font-weight', '400')
  await bold.click()
  await expect(bold).toHaveAttribute('aria-pressed', 'true')
  await expect(name).toHaveCSS('font-weight', '600')
  await expect(group(page).locator('> div').first()).toHaveCSS('border-top-style', 'dotted')

  const before = (await card(page).boundingBox())!
  const frame = (await group(page).boundingBox())!
  await page.mouse.move(frame.x + 8, frame.y + 40)
  await page.mouse.down()
  await page.mouse.move(frame.x + 128, frame.y + 120, { steps: 8 })
  await page.mouse.up()
  const after = (await card(page).boundingBox())!
  expect(Math.round(after.x - before.x)).toBeGreaterThan(100)
  expect(Math.round(after.y - before.y)).toBeGreaterThan(60)
  await expect(group(page)).toContainText('Core')

  // Its one member, dragged alone, leaves the frame instead of carrying it along; the group, now
  // empty, is removed.
  await page.mouse.move(after.x + after.width / 2, after.y + after.height / 2)
  await page.mouse.down()
  await page.mouse.move(after.x + after.width / 2 + 420, after.y + after.height / 2 + 260, { steps: 10 })
  await page.mouse.up()
  const out = (await card(page).boundingBox())!
  expect(out.x - after.x).toBeGreaterThan(300)
  await expect(group(page)).toHaveCount(0)
})

test('a whole design selected with Select all moves as one, its group frame still around its members', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto('/templates')
  await page.getByRole('article', { name: 'E-commerce Platform' }).getByRole('button', { name: 'Open as copy' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'E-commerce Platform' })).toBeVisible()
  const cards = page.locator('.vue-flow__node-arch')
  await expect(cards).toHaveCount(13)
  await expect(group(page)).toHaveCount(1)
  const boxes = async () => Promise.all((await cards.all()).map(async c => (await c.boundingBox())!))

  await page.locator('#main').focus()
  await page.keyboard.press(process.platform === 'darwin' ? 'Meta+a' : 'Control+a')
  await expect(page.locator('.vue-flow__node-arch.selected')).toHaveCount(13)
  const before = await boxes()
  const frameBefore = (await group(page).boundingBox())!

  const grab = before[0]!
  await page.mouse.move(grab.x + grab.width / 2, grab.y + grab.height / 2)
  await page.mouse.down()
  await page.mouse.move(grab.x + grab.width / 2 + 120, grab.y + grab.height / 2 + 60, { steps: 10 })
  await page.mouse.up()

  // Every card moved by the same offset, and the frame moved with its members instead of staying.
  await expect.poll(async () => Math.round((await cards.first().boundingBox())!.x - grab.x)).toBeGreaterThan(80)
  const after = await boxes()
  const dx = after[0]!.x - before[0]!.x
  const dy = after[0]!.y - before[0]!.y
  // Within one 10 px grid step: each card snaps to the grid on its own.
  after.forEach((box, i) => {
    expect(Math.abs(box.x - before[i]!.x - dx)).toBeLessThan(10)
    expect(Math.abs(box.y - before[i]!.y - dy)).toBeLessThan(10)
  })
  const frameAfter = (await group(page).boundingBox())!
  expect(Math.abs(frameAfter.x - frameBefore.x - dx)).toBeLessThan(20)
  expect(Math.abs(frameAfter.y - frameBefore.y - dy)).toBeLessThan(20)
})

test('the style panels have no WCAG 2.2 AA violations and work from the keyboard', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto('/app/sketch')
  await expect(page.locator('.vue-flow__pane')).toBeVisible()
  await page.keyboard.press('r')
  await page.mouse.move(500, 300)
  await page.mouse.down()
  await page.mouse.move(700, 420, { steps: 6 })
  await page.mouse.up()
  await page.keyboard.type('Zone')
  await page.keyboard.press(process.platform === 'darwin' ? 'Meta+Enter' : 'Control+Enter')
  await expect(styleBar(page)).toBeVisible()

  for (const [trigger, testId] of [[/^Color:/, 'style-color'], [/^Text:/, 'style-text'], [/^Line:/, 'style-line']] as const) {
    await styleBar(page).getByRole('button', { name: trigger }).click()
    const panel = page.getByTestId(testId)
    await expect(panel).toBeVisible()
    // The panel fades in; axe blends colors through opacity, so wait for it to settle.
    await expect.poll(() => panel.evaluate(el => getComputedStyle(el).opacity)).toBe('1')
    const result = await new AxeBuilder({ page }).include(`[data-testid="${testId}"]`).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze()
    expect(result.violations.map(v => v.id)).toEqual([])
    await page.keyboard.press('Escape')
    await expect(panel).toHaveCount(0)
  }

  // Swatches are one tab stop; arrow keys choose the next color.
  await styleBar(page).getByRole('button', { name: /^Color:/ }).click()
  const stroke = page.getByRole('radiogroup', { name: 'Outline' })
  await stroke.getByRole('radio', { name: 'Default' }).focus()
  await page.keyboard.press('ArrowRight')
  await expect(stroke.getByRole('radio', { name: 'Slate' })).toHaveAttribute('aria-checked', 'true')
  await expect(stroke.getByRole('radio', { name: 'Slate' })).toBeFocused()
  await page.keyboard.press('ArrowDown')
  await expect(stroke.getByRole('radio', { name: 'Cyan' })).toHaveAttribute('aria-checked', 'true')
})

test('a text box shows the color chosen for it, even with a text color left from styling it with a shape', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto('/app/sketch')
  await expect(page.locator('.vue-flow__pane')).toBeVisible()
  for (const [key, x] of [['t', 300], ['r', 700]] as const) {
    await page.keyboard.press(key)
    await page.mouse.move(x, 300)
    await page.mouse.down()
    await page.mouse.move(x + 200, 400, { steps: 6 })
    await page.mouse.up()
    await expect(page.locator('.vue-flow__node-annotation textarea')).toBeFocused()
    await page.keyboard.type(key === 't' ? 'Note text' : 'Box text')
    await page.keyboard.press(process.platform === 'darwin' ? 'Meta+Enter' : 'Control+Enter')
  }
  // Both selected: the Color panel offers a text color, which both take.
  await page.locator('#main').focus()
  await page.keyboard.press(process.platform === 'darwin' ? 'Meta+a' : 'Control+a')
  await choose(page, /^Color:/, 'Indigo', 'Text color')
  const text = page.locator('.annotation[data-shape="text"] .annotation-text')
  await expect(text).toHaveCSS('color', 'rgb(62, 76, 156)')

  // The text box alone: one Color row, showing the indigo in use; choosing amber shows amber.
  await page.locator('.vue-flow__pane').click({ position: { x: 1100, y: 700 } })
  await text.click({ force: true })
  await styleBar(page).getByRole('button', { name: /^Color:/ }).click()
  await expect(page.getByRole('dialog').getByRole('radiogroup')).toHaveCount(1)
  await expect(page.getByRole('dialog').getByRole('radio', { name: 'Indigo', exact: true })).toHaveAttribute('aria-checked', 'true')
  await page.keyboard.press('Escape')
  await choose(page, /^Color:/, 'Amber', 'Color')
  await expect(text).not.toHaveCSS('color', 'rgb(62, 76, 156)')
  await expect(styleBar(page).getByRole('button', { name: 'Color: Amber' })).toBeVisible()
  const amber = await text.evaluate(e => getComputedStyle(e).color)
  await page.keyboard.press(process.platform === 'darwin' ? 'Meta+z' : 'Control+z')
  await expect(text).toHaveCSS('color', 'rgb(62, 76, 156)')
  expect(amber).not.toBe('rgb(62, 76, 156)')
})
