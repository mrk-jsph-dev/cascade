import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Locator, type Page } from './test'
import { addButton, chooseTool, drag, openSidebar, place, tools } from './helpers'

// The first minute on an empty canvas: what it says, how something gets onto it, and how few
// actions a first drawing takes.
const list = (page: Page): Locator => page.getByTestId('add-list')
const search = (page: Page): Locator => list(page).getByRole('combobox')
const cards = (page: Page): Locator => page.locator('.vue-flow__node-arch')
const axe = (page: Page, selector: string) =>
  new AxeBuilder({ page }).include(selector).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze()

async function blank(page: Page, width: number, height = 900): Promise<void> {
  await page.setViewportSize({ width, height })
  await page.goto('/app/sketch')
  await expect(page.getByRole('heading', { name: 'Untitled', exact: true })).toBeVisible()
}

/** Asserts the card lies fully inside the canvas pane. */
async function expectInPane(page: Page, target: Locator): Promise<void> {
  const pane = (await page.locator('.vue-flow').boundingBox())!
  const box = (await target.locator('.arch-node').boundingBox())!
  expect(box.x).toBeGreaterThanOrEqual(pane.x)
  expect(box.y).toBeGreaterThanOrEqual(pane.y)
  expect(box.x + box.width).toBeLessThanOrEqual(pane.x + pane.width + 0.5)
  expect(box.y + box.height).toBeLessThanOrEqual(pane.y + pane.height + 0.5)
}

test.describe('empty canvas', () => {
  test('shows only how to start, the toolbar and the menus', async ({ page }) => {
    await blank(page, 1440)
    await expect(page.getByTestId('canvas-empty')).toContainText('Draw your system')
    await expect(page.getByTestId('canvas-empty')).toContainText('Boxes can stay plain. Say what they are when you are ready.')
    // Nothing is asked, counted or warned about.
    await expect(page.getByRole('dialog')).toHaveCount(0)
    await expect(page.locator('#design-details')).toBeHidden()
    await expect(page.getByTestId('selection-panel')).toHaveCount(0)
    await expect(page.getByText(/issue|warning|not decided|required/i)).toHaveCount(0)
    expect((await axe(page, 'body')).violations.map(v => v.id)).toEqual([])
  })

  test('has no welcome and nothing to draw with when editing is unavailable', async ({ page, context }) => {
    await blank(page, 1440)
    // The first change saves the project; a second tab of it is read-only.
    await place(page, 'Service')
    await page.getByRole('button', { name: 'Undo' }).click()
    await expect(page.getByTestId('canvas-empty')).toBeVisible()
    await expect(page).toHaveURL(/\/design$/)
    const second = await context.newPage()
    // The undo is saved shortly after; reload the second tab until it shows the empty design.
    await expect(async () => {
      await second.goto(page.url())
      await expect(second.getByTestId('canvas-empty')).toBeVisible({ timeout: 1000 })
    }).toPass()
    await expect(second.getByRole('heading', { name: 'Draw your system' })).toHaveCount(0)
    await expect(tools(second).getByRole('button', { name: 'Box', exact: true })).toBeDisabled()
    await expect(addButton(second)).toBeDisabled()
  })
})

for (const width of [1440, 850, 320]) {
  test(`the Add list opens with its search focused at ${width} px, and Escape returns to its button`, async ({ page }) => {
    await blank(page, width, 800)
    await addButton(page).click()
    await expect(search(page)).toBeFocused()
    await expect(page.getByRole('option').first()).toBeVisible()
    // The common parts first; everything else is one line away.
    expect(await page.getByRole('option').count()).toBeLessThanOrEqual(14)
    await expect.poll(() => list(page).evaluate(el => getComputedStyle(el).opacity)).toBe('1')
    expect((await axe(page, '[data-testid="add-list"]')).violations.map(v => v.id)).toEqual([])
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width)
    await page.keyboard.press('Escape')
    await expect(list(page)).toBeHidden()
    await expect(addButton(page)).toBeFocused()
  })
}

test.describe('search', () => {
  test('finds a part by the words people use, wherever it belongs', async ({ page }) => {
    await blank(page, 1440)
    await addButton(page).click()
    for (const [words, part] of [['postgres', /^Database/], ['frontend', /^Web app/], ['deploy', /^Deploy stage/], ['s3', /^Amazon S3/], ['key vault', /^Azure Key Vault/]] as const) {
      await search(page).fill(words)
      await expect(page.getByRole('option', { name: part }).first()).toBeVisible({ timeout: 30_000 })
    }
  })

  test('offers what it does not know as a name in own words', async ({ page }) => {
    await blank(page, 1440)
    await place(page, 'Cloudflare DNS', { name: /Cloud service “Cloudflare DNS”/ })
    await expect(cards(page)).toContainText('Cloudflare DNS')
  })

  test('the slash is text in a field', async ({ page }) => {
    await blank(page, 1440)
    await place(page, 'Service')
    const name = (await openSidebar(page, 'Details')).getByRole('textbox', { name: 'Name', exact: true })
    await name.fill('Orders')
    await name.press('/')
    await expect(name).toHaveValue('Orders/')
    await expect(page.getByTestId('add-search')).toHaveCount(0)
  })
})

test('new components stay fully in view when the canvas is zoomed in and crowded', async ({ page }) => {
  await blank(page, 1440)
  for (let step = 0; step < 4; step++) await page.getByRole('button', { name: 'Zoom in' }).click()
  for (let index = 0; index < 6; index++) {
    await place(page, 'Service')
    await expect(cards(page)).toHaveCount(index + 1)
    await expectInPane(page, page.locator('.vue-flow__node-arch.selected'))
  }
})

test('two labelled boxes and the arrow between them take three drags and nothing else', async ({ page }) => {
  await blank(page, 1440)
  for (const [label, x] of [['Orders', 400], ['Payments', 800]] as const) {
    await chooseTool(page, 'Box')
    await drag(page, { x, y: 300 }, { x: x + 200, y: 400 })
    await page.keyboard.type(label)
    await page.keyboard.press('Escape')
  }
  await chooseTool(page, 'Arrow')
  await drag(page, { x: 590, y: 350 }, { x: 810, y: 350 })
  const shapes = page.locator('.vue-flow__node-annotation')
  await expect(shapes).toHaveCount(3)
  await expect(shapes.filter({ hasText: 'Orders' })).toHaveCount(1)
  await expect(shapes.filter({ hasText: 'Payments' })).toHaveCount(1)
  await expect(page.getByRole('dialog')).toHaveCount(0)
})
