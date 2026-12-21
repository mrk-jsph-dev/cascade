import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Locator, type Page } from '@playwright/test'
import { fitCanvas, showView, tools } from './helpers'

/** Opens a blank design with the given components; the last one added stays selected. */
async function design(page: Page, kinds: string[], width = 1440): Promise<void> {
  await page.setViewportSize({ width, height: 900 })
  await page.goto('/app/sketch')
  await showView(page, 'Outline')
  const palette = page.getByRole('complementary', { name: 'Components' })
  await tools(page).getByRole('button', { name: 'More components', exact: true }).click()
  // Below 1280 px the library is a drawer that stays open for repeated adds until Done.
  for (const kind of kinds) await palette.getByRole('button', { name: new RegExp(`^Add ${kind} `) }).click()
  await palette.getByRole('button', { name: width >= 1280 ? 'Close panel' : 'Done', exact: true }).click()
  await expect(palette).toBeHidden()
  await showView(page, 'Canvas')
  await fitCanvas(page)
  await expect(page.locator('.vue-flow__node-arch')).toHaveCount(kinds.length)
}

const card = (page: Page, name: string): Locator =>
  page.locator('.vue-flow__node-arch').filter({ has: page.locator('.arch-node span.font-semibold').getByText(name, { exact: true }) })
const panel = (page: Page): Locator => page.getByTestId('selection-panel')
const inspector = (page: Page): Locator => page.getByRole('complementary', { name: 'Details' })
const activePanel = (page: Page): Locator => inspector(page).locator('[role="tabpanel"][data-state="active"]')

test.describe('selection panel', () => {
  test('appears for one selected component only, labelled, and the sidebar stays closed', async ({ page }) => {
    await design(page, ['Service', 'Database'])
    await card(page, 'Service').click()
    await expect(panel(page)).toBeVisible()
    await expect(panel(page)).toHaveAccessibleName('Selected: Service')
    await expect(panel(page)).toContainText('Technology')
    await expect(panel(page)).toContainText('Connections')
    await expect(inspector(page)).toBeHidden()

    // A new connection selects itself, so no single component is selected; the edge keeps its Edit anchor.
    await panel(page).getByRole('button', { name: 'Connect', exact: true }).click()
    await page.getByRole('dialog', { name: 'Connect Service to…' }).getByRole('button', { name: 'Database', exact: true }).click()
    await expect(page.locator('.vue-flow__edge')).toHaveCount(1)
    await expect(panel(page)).toBeHidden()
    await expect(page.getByRole('button', { name: /^Edit connection / })).toBeVisible()
    await card(page, 'Service').click()
    await expect(panel(page)).toContainText('1 out')
  })

  test('Technology and Requirements open the sidebar at that tab with the first field focused; Close returns focus', async ({ page }) => {
    await design(page, ['Service'])
    const technology = panel(page).getByRole('button', { name: 'Technology' })
    await technology.click()
    await expect(inspector(page).getByRole('tab', { name: 'Technology' })).toHaveAttribute('aria-selected', 'true')
    await expect.poll(() => activePanel(page).evaluate(el => el.contains(document.activeElement))).toBe(true)
    await inspector(page).getByRole('button', { name: 'Close panel' }).click()
    await expect(inspector(page)).toBeHidden()
    await expect(technology).toBeFocused()

    const requirements = panel(page).getByRole('button', { name: 'Requirements' })
    await requirements.focus()
    await page.keyboard.press('Enter')
    await expect(inspector(page).getByRole('tab', { name: 'Requirements' })).toHaveAttribute('aria-selected', 'true')
    await expect.poll(() => activePanel(page).evaluate(el => el.contains(document.activeElement))).toBe(true)
    await inspector(page).getByRole('button', { name: 'Close panel' }).click()
    await expect(requirements).toBeFocused()
  })

  test('All details opens the sidebar for the selection and returns focus on close', async ({ page }) => {
    await design(page, ['Service'])
    const all = panel(page).getByRole('button', { name: 'All details' })
    await all.click()
    await expect(inspector(page).getByRole('heading', { name: 'Service', level: 2 })).toBeVisible()
    await inspector(page).getByRole('button', { name: 'Close panel' }).click()
    await expect(all).toBeFocused()
  })

  test('the open sidebar follows the selection, keeps its tab and leaves focus on the canvas', async ({ page }) => {
    await design(page, ['Service', 'Worker', 'Database'])
    await card(page, 'Service').click()
    await panel(page).getByRole('button', { name: 'Requirements' }).click()
    await expect(inspector(page).getByRole('tab', { name: 'Requirements' })).toHaveAttribute('aria-selected', 'true')

    await card(page, 'Worker').click()
    await expect(inspector(page).getByRole('heading', { name: 'Worker', level: 2 })).toBeVisible()
    await expect(inspector(page).getByRole('tab', { name: 'Requirements' })).toHaveAttribute('aria-selected', 'true')
    expect(await inspector(page).evaluate(el => el.contains(document.activeElement))).toBe(false)

    // Resilience exists for a worker but not for a database, which falls back to General.
    await inspector(page).getByRole('tab', { name: 'Resilience' }).click()
    await card(page, 'Database').click()
    await expect(inspector(page).getByRole('tab', { name: 'General' })).toHaveAttribute('aria-selected', 'true')
  })

  test('Technology is disabled with its reason on a traffic source', async ({ page }) => {
    await design(page, ['Traffic source'])
    const technology = panel(page).getByRole('button', { name: 'Technology' })
    await expect(technology).toBeDisabled()
    await expect(technology).toHaveAccessibleDescription('No technology options for a traffic source')
  })

  test('Duplicate and Delete are each one undoable command', async ({ page }) => {
    await design(page, ['Service'])
    await panel(page).getByRole('button', { name: 'Duplicate' }).click()
    await expect(page.locator('.vue-flow__node-arch')).toHaveCount(2)

    await panel(page).getByRole('button', { name: 'Delete' }).click()
    await expect(page.locator('.vue-flow__node-arch')).toHaveCount(1)
    await expect(panel(page)).toBeHidden()
    await page.getByRole('button', { name: 'Undo' }).click()
    await expect(page.locator('.vue-flow__node-arch')).toHaveCount(2)
  })

  test('Rename edits the name on the card; the new name commits and undoes', async ({ page }) => {
    await design(page, ['Service'])
    await panel(page).getByRole('button', { name: 'Rename' }).click()
    const name = page.getByTestId('canvas-name-field').getByRole('textbox', { name: 'Name of Service' })
    await expect(name).toBeFocused()
    await name.fill('Orders API')
    await name.press('Enter')
    await expect(card(page, 'Orders API')).toHaveCount(1)
    await page.getByRole('button', { name: 'Undo' }).click()
    await expect(card(page, 'Service')).toHaveCount(1)
  })

  test('Group selects the new group, moves focus to it and undoes', async ({ page }) => {
    await design(page, ['Service'])
    await panel(page).getByRole('button', { name: 'Group' }).click()
    const group = page.locator('.vue-flow__node-archGroup')
    await expect(group).toHaveCount(1)
    await expect(group).toBeFocused()
    await expect(panel(page)).toBeHidden()
    await page.getByRole('button', { name: 'Undo' }).click()
    await expect(group).toHaveCount(0)
  })

  test('a requirement scoped to the component takes at most five actions plus text; empty text is refused', async ({ page }) => {
    await design(page, ['Service', 'Database'])
    await card(page, 'Service').click() // 1
    await panel(page).getByRole('button', { name: 'Requirements' }).click() // 2
    await inspector(page).locator('[data-attribute="reliability"]').click() // 3
    await inspector(page).getByRole('button', { name: 'Add requirement' }).click() // 4
    const form = inspector(page).getByRole('form', { name: /Add requirement/ })
    await form.getByRole('button', { name: 'Save requirement' }).click()
    await expect(form.getByText('Enter some text.')).toBeVisible()
    await form.getByRole('textbox', { name: 'Requirement', exact: true }).fill('Recover from database outages')
    await form.getByRole('button', { name: 'Save requirement' }).click() // 5
    await expect(inspector(page).getByText('Recover from database outages')).toBeVisible()
    await expect(form).toBeHidden()
  })

  test('a right-click on a card selects it and opens its actions, with their keys', async ({ page }) => {
    await design(page, ['Service', 'Database'])
    await card(page, 'Service').click({ button: 'right' })
    const menu = page.getByRole('menu', { name: 'Actions for Service' })
    await expect(menu).toBeVisible()
    await expect(card(page, 'Service')).toHaveClass(/selected/)
    for (const name of ['Rename', 'Connect…', 'Technology', 'Requirements', 'All details', 'Duplicate', 'Group', 'Delete']) {
      await expect(menu.getByRole('menuitem', { name: new RegExp(`^${name}`) })).toBeVisible()
    }
    await menu.getByRole('menuitem', { name: /^Duplicate/ }).click()
    await expect(page.locator('.vue-flow__node-arch')).toHaveCount(3)
    await page.keyboard.press('Escape')
    await card(page, 'Database').click({ button: 'right' })
    await page.keyboard.press('Escape')
    await expect(page.getByRole('menu')).toHaveCount(0)
    await expect(card(page, 'Database')).toBeFocused()
  })

  test('the panel and the context menu have no WCAG 2.2 AA violations', async ({ page }) => {
    await design(page, ['Service'])
    const axe = (selector: string) => new AxeBuilder({ page }).include(selector).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze()
    expect((await axe('[data-testid="selection-panel"]')).violations.map(v => v.id)).toEqual([])
    await card(page, 'Service').click({ button: 'right' })
    await expect(page.getByRole('menu')).toBeVisible()
    // The menu fades in; axe blends colors through opacity, so wait for it to settle.
    await expect.poll(() => page.evaluate(() => document.getAnimations().filter(a => a.playState === 'running').length)).toBe(0)
    expect((await axe('[role="menu"]')).violations.map(v => v.id)).toEqual([])
  })

  test('does not cover the selected card at 1440 px', async ({ page }) => {
    await design(page, ['Service'])
    const box = (await card(page, 'Service').locator('.arch-node').boundingBox())!
    const own = (await panel(page).boundingBox())!
    const apart = own.x + own.width <= box.x || own.y + own.height <= box.y || own.y >= box.y + box.height
    expect(apart).toBe(true)
  })

  test('gives way with the Pan tool and in Connect mode', async ({ page }) => {
    await design(page, ['Service'])
    await tools(page).getByRole('button', { name: 'Pan' }).click()
    await expect(panel(page)).toBeHidden()
    await tools(page).getByRole('button', { name: 'Select' }).click()
    await card(page, 'Service').click()
    await expect(panel(page)).toBeVisible()

    await tools(page).getByRole('button', { name: 'Connect mode' }).click()
    await expect(panel(page)).toBeHidden()
    await page.keyboard.press('Escape')
    await card(page, 'Service').click()
    await expect(panel(page)).toBeVisible()
  })

  test('stays inside the canvas at 320 px, above the tool island', async ({ page }) => {
    await design(page, ['Service'], 320)
    await card(page, 'Service').click()
    await expect(panel(page)).toBeVisible()
    const pane = (await page.locator('.studio-canvas').boundingBox())!
    const box = (await panel(page).boundingBox())!
    const island = (await tools(page).boundingBox())!
    expect(box.x).toBeGreaterThanOrEqual(pane.x)
    expect(box.x + box.width).toBeLessThanOrEqual(pane.x + pane.width)
    expect(box.y).toBeGreaterThanOrEqual(pane.y)
    expect(box.y + box.height).toBeLessThanOrEqual(island.y)
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320)
  })

  test('is not shown in a tab where the project is open elsewhere', async ({ page }) => {
    await design(page, ['Service'])
    await expect(page).toHaveURL(/\/app\/p\/[^/]+\/design$/)
    await expect(page.getByRole('status').filter({ hasText: /^\s*Saved/ })).toBeVisible()
    const second = await page.context().newPage()
    await second.setViewportSize({ width: 1440, height: 900 })
    await second.goto(page.url())
    await expect(second.getByRole('status').filter({ hasText: 'open in another tab' })).toBeVisible()
    await fitCanvas(second)
    await card(second, 'Service').click()
    await expect(panel(second)).toBeHidden()
  })
})
