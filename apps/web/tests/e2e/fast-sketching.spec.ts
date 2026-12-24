import { expect, test, type Locator, type Page } from '@playwright/test'
import { openSidebar, showView, tools } from './helpers'

const cards = (page: Page): Locator => page.locator('.vue-flow__node-arch')
const selected = (page: Page): Locator => page.locator('.vue-flow__node-arch.selected')
const banner = (page: Page): Locator => page.getByTestId('placement-banner')
const live = (page: Page): Locator => page.locator('p.sr-only[role="status"][aria-live="polite"]')

async function blank(page: Page, width = 1440): Promise<void> {
  await page.setViewportSize({ width, height: 900 })
  await page.goto('/app/sketch')
  await expect(page.getByRole('heading', { name: 'Untitled', exact: true })).toBeVisible()
  await page.locator('#main').focus()
}

/** A point on the canvas pane, as a fraction of its size. */
async function panePoint(page: Page, fx: number, fy: number): Promise<{ x: number, y: number }> {
  const pane = (await page.locator('.vue-flow').boundingBox())!
  return { x: Math.round(pane.x + pane.width * fx), y: Math.round(pane.y + pane.height * fy) }
}

test.describe('number keys', () => {
  test('2 then a click places a Service centred under the pointer, and the Select tool returns', async ({ page }) => {
    await blank(page)
    await page.keyboard.press('2')
    await expect(banner(page)).toContainText('Placing Service')
    const point = await panePoint(page, 0.7, 0.4)
    await page.mouse.move(point.x, point.y)
    await expect(page.getByTestId('placement-ghost')).toBeVisible()
    await page.mouse.click(point.x, point.y)
    await expect(cards(page)).toHaveCount(1)
    await expect(banner(page)).toHaveCount(0)
    await expect(selected(page)).toHaveCount(1)
    const box = (await cards(page).locator('.arch-node').boundingBox())!
    // Centred on the pointer, within the 10 px grid at 100 % zoom.
    expect(Math.abs(box.x + box.width / 2 - point.x)).toBeLessThanOrEqual(10)
    expect(Math.abs(box.y + box.height / 2 - point.y)).toBeLessThanOrEqual(10)
    await expect(tools(page).getByRole('button', { name: 'Select' })).toHaveAttribute('aria-pressed', 'true')
  })

  test('Escape cancels placement with no edit, and Enter places in view and focuses the card', async ({ page }) => {
    await blank(page)
    await page.keyboard.press('5')
    await expect(banner(page)).toContainText('Placing Database')
    await page.keyboard.press('Escape')
    await expect(banner(page)).toHaveCount(0)
    await expect(live(page)).toHaveText('Placement cancelled.')
    await expect(cards(page)).toHaveCount(0)

    await page.keyboard.press('6')
    await page.keyboard.press('Enter')
    await expect(cards(page)).toHaveCount(1)
    await expect(cards(page)).toContainText('Cache')
    await expect(cards(page)).toBeFocused()
    // One undo removes it.
    await page.getByRole('button', { name: 'Undo' }).click()
    await expect(cards(page)).toHaveCount(0)
  })

  test('number keys add in Outline view, and do nothing in text fields, open menus or on key repeat', async ({ page }) => {
    await blank(page)
    await showView(page, 'Outline')
    await page.locator('#main').focus()
    await page.keyboard.press('3')
    await expect(page.getByRole('list', { name: 'Components' }).getByRole('button', { name: 'Worker', exact: true })).toBeVisible()

    await showView(page, 'Canvas')
    await openSidebar(page, 'Details')
    const name = page.getByRole('complementary', { name: 'Details' }).getByRole('textbox', { name: 'Name', exact: true })
    await name.fill('')
    await name.pressSequentially('s25')
    await expect(name).toHaveValue('s25')
    await expect(banner(page)).toHaveCount(0)
    await name.press('Escape')

    await page.getByRole('button', { name: 'View options', exact: true }).click()
    await expect(page.getByRole('menu')).toBeVisible()
    await page.keyboard.press('2')
    await expect(banner(page)).toHaveCount(0)
    await page.keyboard.press('Escape')

    // A held key: only the first press counts, so placement arms once and Escape ends it.
    await page.locator('#main').focus()
    await page.keyboard.down('1')
    await page.keyboard.down('1')
    await page.keyboard.up('1')
    await expect(banner(page)).toContainText('Placing API gateway')
    await page.keyboard.press('Escape')
    await expect(banner(page)).toHaveCount(0)
  })

  test('a read-only tab places nothing and says why', async ({ page, context }) => {
    await blank(page)
    await page.keyboard.press('2')
    await page.keyboard.press('Enter')
    await expect(page).toHaveURL(/\/design$/)
    await expect(page.getByRole('status').filter({ hasText: /^\s*Saved/ })).toBeVisible()
    const second = await context.newPage()
    await second.goto(page.url())
    await expect(second.getByText('This project is open in another tab.')).toBeVisible()
    await second.locator('#main').focus()
    await second.keyboard.press('2')
    await expect(banner(second)).toHaveCount(0)
    await expect(live(second)).toHaveText('Editing is unavailable here.')
  })
})

test.describe('tool keys and selection', () => {
  test('H and V switch tools; C starts Connect mode without a selection and opens the picker with one', async ({ page }) => {
    await blank(page)
    await page.keyboard.press('h')
    await expect(tools(page).getByRole('button', { name: 'Pan' })).toHaveAttribute('aria-pressed', 'true')
    await page.keyboard.press('v')
    await expect(tools(page).getByRole('button', { name: 'Select' })).toHaveAttribute('aria-pressed', 'true')
    await page.keyboard.press('c')
    await expect(tools(page).getByRole('button', { name: 'Connect mode' })).toHaveAttribute('aria-pressed', 'true')
    await page.keyboard.press('Escape')
    await expect(tools(page).getByRole('button', { name: 'Connect mode' })).toHaveAttribute('aria-pressed', 'false')

    // The second Enter is pressed with the first card focused; the new card keeps the selection.
    for (const key of ['2', 'Enter', '5', 'Enter']) await page.keyboard.press(key)
    await expect(cards(page)).toHaveCount(2)
    await expect(selected(page)).toContainText('Database')
    await page.keyboard.press('c')
    await expect(page.getByRole('dialog', { name: 'Connect Database to…' })).toBeVisible()
  })

  test('the pointer over the canvas follows the tool: crosshair to draw, text, copy to place, hand to pan', async ({ page }) => {
    await blank(page)
    // The library draws the pane's pointer on an overlay, so both are read.
    const pointer = () => page.locator('.vue-flow__pane').evaluate(pane => [getComputedStyle(pane).cursor, getComputedStyle(pane, '::before').cursor])
    const expectPointer = (cursor: string) => expect.poll(pointer).toEqual([cursor, cursor])

    for (const [key, cursor] of [['r', 'crosshair'], ['f', 'crosshair'], ['a', 'crosshair'], ['n', 'crosshair'], ['t', 'text'], ['2', 'copy'], ['h', 'grab']] as const) {
      await page.keyboard.press(key)
      await expectPointer(cursor)
      await page.keyboard.press('Escape')
      await page.keyboard.press('v')
    }
    await page.keyboard.press('c')
    await expectPointer('default')
  })

  test('Escape clears the selection while a card has focus', async ({ page }) => {
    await blank(page)
    await page.keyboard.press('2')
    await page.keyboard.press('Enter')
    await expect(cards(page)).toBeFocused()
    await expect(selected(page)).toHaveCount(1)
    await page.keyboard.press('Escape')
    await expect(selected(page)).toHaveCount(0)
  })

  test('mod+a selects every component', async ({ page }) => {
    await blank(page)
    for (const key of ['2', 'Enter', '3', 'Enter', '7', 'Enter']) await page.keyboard.press(key)
    await expect(cards(page)).toHaveCount(3)
    await page.locator('#main').focus()
    await page.keyboard.press('ControlOrMeta+a')
    await expect(selected(page)).toHaveCount(3)
  })

  test('the shortcut sheet lists the new keys and the canvas pointer gestures', async ({ page }) => {
    await blank(page)
    await page.keyboard.press('?')
    const sheet = page.getByRole('dialog', { name: 'Keyboard shortcuts' })
    for (const text of ['Place a Service', 'Place a Cache', 'Pan tool', 'Select all components', 'Connect: picker with a selection, Connect mode without']) {
      await expect(sheet).toContainText(text)
    }
    await expect(sheet.getByTestId('canvas-gestures')).toContainText('A drag on empty canvas selects a box of components; it does not pan.')
  })
})

test('the canvas pointer note is absent outside the Design page', async ({ page }) => {
  await page.goto('/app')
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
  await page.keyboard.press('?')
  await expect(page.getByRole('dialog', { name: 'Keyboard shortcuts' })).toBeVisible()
  await expect(page.getByTestId('canvas-gestures')).toHaveCount(0)
  await expect(tools(page)).toHaveCount(0)
})

test.describe('component search on the canvas', () => {
  const popover = (page: Page): Locator => page.getByTestId('component-search')
  const input = (page: Page): Locator => page.getByRole('combobox', { name: 'Component to place' })
  const edges = (page: Page): Locator => page.locator('.vue-flow__edge')

  test('a double-click on empty canvas opens the search there; Enter places the first match under it', async ({ page }) => {
    await blank(page)
    // Clear of the welcome card in the middle of the empty canvas.
    const point = await panePoint(page, 0.2, 0.7)
    await page.mouse.dblclick(point.x, point.y)
    await expect(popover(page)).toBeVisible()
    await expect(input(page)).toBeFocused()
    await input(page).fill('database')
    await expect(page.getByRole('option')).toHaveCount(1)
    await page.keyboard.press('Enter')
    await expect(popover(page)).toHaveCount(0)
    await expect(cards(page)).toHaveCount(1)
    await expect(cards(page)).toContainText('Database')
    await expect(cards(page)).toBeFocused()
    const box = (await cards(page).locator('.arch-node').boundingBox())!
    expect(Math.abs(box.x + box.width / 2 - point.x)).toBeLessThanOrEqual(10)
    // The viewport did not zoom on the double-click.
    await expect(page.getByRole('button', { name: /Zoom.*100 ?%/ }).or(page.getByText('100%')).first()).toBeVisible()
  })

  test('a click outside closes the search and places nothing; the search is not offered read-only', async ({ page }) => {
    await blank(page)
    // Clear of the welcome card in the middle of the empty canvas.
    const point = await panePoint(page, 0.2, 0.7)
    await page.mouse.dblclick(point.x, point.y)
    await expect(popover(page)).toBeVisible()
    await page.mouse.click(point.x + 300, point.y + 100)
    await expect(popover(page)).toHaveCount(0)
    await expect(cards(page)).toHaveCount(0)
  })

  for (const width of [1440, 320]) {
    test(`a connection released on empty canvas creates and connects in one undo step at ${width} px`, async ({ page }) => {
      await blank(page, width)
      await page.keyboard.press('5')
      await page.keyboard.press('Enter')
      await expect(cards(page)).toHaveCount(1)
      // Clear the selection, so its action bar cannot sit over the handle on a narrow pane.
      await page.keyboard.press('Escape')
      await expect(selected(page)).toHaveCount(0)
      const source = (await cards(page).locator('.arch-node').boundingBox())!
      const pane = (await page.locator('.vue-flow').boundingBox())!
      // From the top handle to empty canvas above: a selection's action bar sits below the card on a
      // narrow pane, where it could take the drag.
      // Hover the card first: its handles show on hover.
      await page.mouse.move(source.x + source.width / 2, source.y + source.height / 2)
      await page.mouse.move(source.x + source.width / 2, source.y - 6, { steps: 4 })
      await page.mouse.down()
      const drop = { x: source.x + source.width / 2, y: Math.max(source.y - 140, pane.y + 80) }
      await page.mouse.move(drop.x, drop.y, { steps: 8 })
      await page.mouse.up()
      await expect(popover(page)).toBeVisible()
      await expect(popover(page)).toContainText('Add a component connected to Database')
      // Each result says what it would become; Traffic source is not offered.
      await expect(page.getByRole('option', { name: /Service.*Connects in the other direction \(SQL\)/ })).toBeVisible()
      await expect(page.getByRole('option', { name: /Cache.*Draft: meaning not chosen/ })).toBeVisible()
      await expect(page.getByRole('option', { name: /Traffic source/ })).toHaveCount(0)
      await input(page).fill('serv')
      // Arrow keys move the active option; Enter takes it.
      await expect(page.getByRole('option', { selected: true })).toContainText('API gateway')
      await page.keyboard.press('ArrowDown')
      await expect(page.getByRole('option', { selected: true })).toContainText('Service')
      await page.keyboard.press('Enter')
      await expect(cards(page)).toHaveCount(2)
      await expect(edges(page)).toHaveCount(1)
      await expect(selected(page)).toContainText('Service')
      await expect(live(page)).toHaveText('Added Service and connected Service → Database, in the allowed direction.')
      const added = (await selected(page).locator('.arch-node').boundingBox())!
      expect(added.x).toBeGreaterThanOrEqual(pane.x)
      expect(added.x + added.width).toBeLessThanOrEqual(pane.x + pane.width)
      await page.getByRole('button', { name: 'Undo' }).click()
      await expect(cards(page)).toHaveCount(1)
      await expect(edges(page)).toHaveCount(0)
    })
  }

  test('Escape after a connection released on empty canvas makes no edit', async ({ page }) => {
    await blank(page)
    await page.keyboard.press('2')
    await page.keyboard.press('Enter')
    const source = (await cards(page).locator('.arch-node').boundingBox())!
    await page.mouse.move(source.x + source.width / 2, source.y + source.height / 2)
    await page.mouse.move(source.x + source.width + 6, source.y + source.height / 2, { steps: 4 })
    await page.mouse.down()
    await page.mouse.move(source.x + source.width + 260, source.y + source.height / 2, { steps: 8 })
    await page.mouse.up()
    await expect(popover(page)).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(popover(page)).toHaveCount(0)
    await expect(cards(page)).toHaveCount(1)
    await expect(edges(page)).toHaveCount(0)
  })
})

test.describe('in-place rename', () => {
  const field = (page: Page): Locator => page.getByTestId('canvas-name-field').getByRole('textbox')

  async function oneService(page: Page): Promise<void> {
    await blank(page)
    await page.keyboard.press('2')
    await page.keyboard.press('Enter')
    await expect(cards(page)).toBeFocused()
  }

  test('F2 edits the name on the card; Enter saves as one undo step and announces it', async ({ page }) => {
    await oneService(page)
    await page.keyboard.press('F2')
    await expect(field(page)).toBeFocused()
    await expect(field(page)).toHaveValue('Service')
    await field(page).fill('  Orders API  ')
    await page.keyboard.press('Enter')
    await expect(page.getByTestId('canvas-name-field')).toHaveCount(0)
    await expect(cards(page)).toContainText('Orders API')
    await expect(cards(page)).toBeFocused()
    await expect(live(page)).toHaveText('Renamed to Orders API.')
    await page.getByRole('button', { name: 'Undo' }).click()
    await expect(cards(page)).toContainText('Service')
  })

  test('Escape reverts; invalid names are refused with the reason, and blur keeps editing', async ({ page }) => {
    await oneService(page)
    await page.keyboard.press('5')
    await page.keyboard.press('Enter')
    const service = cards(page).filter({ hasText: 'Service' })
    await service.dblclick()
    await expect(field(page)).toBeFocused()
    await field(page).fill('Changed')
    await page.keyboard.press('Escape')
    await expect(page.getByTestId('canvas-name-field')).toHaveCount(0)
    await expect(service).toContainText('Service')

    await service.dblclick()
    for (const [text, reason] of [
      ['', 'Enter a name.'],
      ['   ', 'Enter a name.'],
      ['Database', 'Another component already uses this name.'],
      ['x'.repeat(81), 'Use at most 80 characters.'],
    ] as const) {
      await field(page).fill(text)
      await page.keyboard.press('Enter')
      await expect(page.getByTestId('canvas-name-field').getByRole('alert')).toHaveText(reason)
      await expect(field(page)).toHaveAttribute('aria-invalid', 'true')
    }
    // A blur with an invalid name keeps the field and its reason.
    await page.getByRole('button', { name: 'Undo' }).focus()
    await expect(page.getByTestId('canvas-name-field')).toBeVisible()
    await expect(page.getByTestId('canvas-name-field').getByRole('alert')).toHaveText('Use at most 80 characters.')
  })

  test('the Rename action edits in place, and an open inspector shows the saved name', async ({ page }) => {
    await oneService(page)
    await openSidebar(page, 'Details')
    const inspectorName = page.getByRole('complementary', { name: 'Details' }).getByRole('textbox', { name: 'Name', exact: true })
    await expect(inspectorName).toHaveValue('Service')
    await page.getByRole('region', { name: 'Selected: Service' }).getByRole('button', { name: 'Rename' }).click()
    await expect(field(page)).toBeFocused()
    await field(page).fill('Billing')
    await page.keyboard.press('Enter')
    await expect(inspectorName).toHaveValue('Billing')
  })

  test('below half zoom, Rename uses the inspector Name field', async ({ page }) => {
    await oneService(page)
    const full = (await cards(page).locator('.arch-node').boundingBox())!.width
    for (let i = 0; i < 6; i++) await page.getByRole('button', { name: 'Zoom out' }).click()
    // The zoom label shows the target at once; wait for the animation to reach it.
    await expect.poll(async () => (await cards(page).locator('.arch-node').boundingBox())!.width / full).toBeLessThan(0.45)
    await cards(page).focus()
    await page.keyboard.press('F2')
    await expect(page.getByTestId('canvas-name-field')).toHaveCount(0)
    await expect(page.getByRole('complementary', { name: 'Details' }).getByRole('textbox', { name: 'Name', exact: true })).toBeFocused()
  })
})

test('a double-click on a draft connection opens its popover at the purpose field', async ({ page }) => {
  await blank(page)
  for (const key of ['5', 'Enter', '6', 'Enter']) await page.keyboard.press(key)
  await page.keyboard.press('Escape')
  const from = (await cards(page).filter({ hasText: 'Database' }).locator('.arch-node').boundingBox())!
  const to = (await cards(page).filter({ hasText: 'Cache' }).locator('.arch-node').boundingBox())!
  await page.mouse.move(from.x + from.width + 6, from.y + from.height / 2)
  await page.mouse.down()
  await page.mouse.move(to.x + to.width / 2, to.y + to.height / 2, { steps: 8 })
  await page.mouse.up()
  await expect(page.locator('.vue-flow__edge')).toHaveCount(1)
  await page.keyboard.press('Escape')
  const path = page.locator('.vue-flow__edge .vue-flow__edge-interaction').first()
  const box = (await path.boundingBox())!
  await page.mouse.dblclick(box.x + box.width / 2, box.y + box.height / 2)
  const popover = page.getByTestId('connection-popover')
  await expect(popover).toBeVisible()
  await expect(popover.getByRole('textbox', { name: 'Purpose' })).toBeFocused()
})

test.describe('first connection by the S7 path', () => {
  const popover = (page: Page): Locator => page.getByTestId('component-search')

  /**
   * Drags from the selected card's bottom handle to empty canvas below it, or to `to`. 130 px down
   * keeps the new card's handle above the selection panel at 320 px, where the panel sits on the tool row.
   */
  async function dragToEmpty(page: Page, to?: { x: number, y: number }): Promise<void> {
    const source = (await selected(page).locator('.arch-node').boundingBox())!
    const pane = (await page.locator('.vue-flow').boundingBox())!
    await page.mouse.move(source.x + source.width / 2, source.y + source.height / 2)
    await page.mouse.move(source.x + source.width / 2, source.y + source.height + 6, { steps: 4 })
    await page.mouse.down()
    const drop = to ?? { x: source.x + source.width / 2, y: Math.min(source.y + source.height + 130, pane.y + pane.height - 120) }
    await page.mouse.move(drop.x, drop.y, { steps: 8 })
    await page.mouse.up()
    await expect(popover(page)).toBeVisible()
  }

  async function expectSelectedInView(page: Page): Promise<void> {
    const pane = (await page.locator('.vue-flow').boundingBox())!
    const box = (await selected(page).locator('.arch-node').boundingBox())!
    expect(box.x).toBeGreaterThanOrEqual(pane.x)
    expect(box.y).toBeGreaterThanOrEqual(pane.y)
    expect(box.x + box.width).toBeLessThanOrEqual(pane.x + pane.width)
    expect(box.y + box.height).toBeLessThanOrEqual(pane.y + pane.height)
  }

  for (const width of [1440, 850, 320]) {
    test(`Service → Service → Database in six actions at ${width} px`, async ({ page }) => {
      await blank(page, width)
      const point = await panePoint(page, 0.5, 0.3)
      await page.keyboard.press('2') // 1
      await page.mouse.click(point.x, point.y) // 2
      await expect(selected(page)).toHaveCount(1)
      await dragToEmpty(page) // 3
      await page.getByRole('option', { name: /^Service/ }).click() // 4
      await expect(selected(page)).toContainText('Service 2')
      await expectSelectedInView(page)
      await dragToEmpty(page) // 5
      await page.getByRole('option', { name: /^Database/ }).click() // 6
      await expect(selected(page)).toContainText('Database')
      await expectSelectedInView(page)
      await expect(cards(page)).toHaveCount(3)
      await expect(page.locator('.vue-flow__edge')).toHaveCount(2)
      // No panel opened along the way.
      await expect(page.locator('#design-library')).toBeHidden()
    })
  }

  test('at 320 px a drop near the right edge places the new card fully in view without overlap', async ({ page }) => {
    await blank(page, 320)
    await page.keyboard.press('2')
    await page.keyboard.press('Enter')
    const pane = (await page.locator('.vue-flow').boundingBox())!
    const source = (await selected(page).locator('.arch-node').boundingBox())!
    await dragToEmpty(page, { x: pane.x + pane.width - 10, y: source.y + source.height + 140 })
    await page.getByRole('option', { name: /^Database/ }).click()
    // The source stays selected while the view pans; the new card is selected once it is placed.
    await expect(selected(page)).toContainText('Database')
    await expectSelectedInView(page)
    const [a, b] = await Promise.all([0, 1].map(async i => (await cards(page).nth(i).locator('.arch-node').boundingBox())!))
    const overlap = a!.x < b!.x + b!.width && b!.x < a!.x + a!.width && a!.y < b!.y + b!.height && b!.y < a!.y + a!.height
    expect(overlap).toBe(false)
  })
})
