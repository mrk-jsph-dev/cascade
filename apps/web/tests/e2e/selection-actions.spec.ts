import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Locator, type Page } from '@playwright/test'
import { fitCanvas, openLibrary, showView, tools } from './helpers'

/** Opens a blank design with the given components; the last one added stays selected. */
async function design(page: Page, kinds: string[], width = 1440): Promise<void> {
  await page.setViewportSize({ width, height: 900 })
  await page.goto('/app/sketch')
  await showView(page, 'Outline')
  const palette = page.getByRole('complementary', { name: 'Components' })
  await openLibrary(page)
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

  test('Technology and Requirements are disabled with their reasons on a traffic source, and its Details have neither tab', async ({ page }) => {
    await design(page, ['Traffic source'])
    const technology = panel(page).getByRole('button', { name: 'Technology' })
    await expect(technology).toBeDisabled()
    await expect(technology).toHaveAccessibleDescription('No technology options for a traffic source')
    // Nothing is built or run for a traffic source, so it has no quality requirements either.
    const requirements = panel(page).getByRole('button', { name: 'Requirements' })
    await expect(requirements).toBeDisabled()
    await expect(requirements).toHaveAccessibleDescription('A traffic source only generates simulated load, so it has no quality requirements')
    await panel(page).getByRole('button', { name: 'All details' }).click()
    const tabs = inspector(page).getByRole('tablist').first().getByRole('tab')
    await expect(tabs.filter({ hasText: 'Requirements' })).toHaveCount(0)
    await expect(tabs.filter({ hasText: 'Technology' })).toHaveCount(0)
  })

  test('selecting another component closes a pending kind change without moving focus into Details', async ({ page }) => {
    await design(page, ['Service', 'Database'])
    await card(page, 'Service').click()
    await panel(page).getByRole('button', { name: 'All details' }).click()
    await inspector(page).getByRole('combobox', { name: 'Kind' }).click()
    await page.getByRole('option', { name: 'Web app', exact: true }).click()
    const confirm = inspector(page).getByRole('group', { name: 'Confirm kind change' })
    await expect(confirm).toBeFocused()
    await card(page, 'Database').click()
    await expect(confirm).toBeHidden()
    await expect(inspector(page).getByRole('combobox', { name: 'Kind' })).toHaveText(/Database/)
    await expect(inspector(page).getByRole('combobox', { name: 'Kind' })).not.toBeFocused()
    await expect(card(page, 'Service').locator('.arch-node')).toHaveAttribute('data-kind', 'service')
  })

  test('Change kind turns a service into a web app in one undoable step, and the card says what it is', async ({ page }) => {
    await design(page, ['Service', 'Database'])
    await card(page, 'Service').click()
    await panel(page).getByRole('button', { name: 'All details' }).click()
    const kind = inspector(page).getByRole('combobox', { name: 'Kind' })
    await kind.click()
    await page.getByRole('option', { name: 'Web app', exact: true }).click()
    const confirm = inspector(page).getByRole('group', { name: 'Confirm kind change' })
    await expect(confirm).toContainText('Keeps its name, color, group and place on every page.')
    // The confirmation takes focus; Escape closes it, changes nothing and returns focus to Kind.
    await expect(confirm).toBeFocused()
    await page.keyboard.press('Escape')
    await expect(confirm).toBeHidden()
    await expect(kind).toBeFocused()
    await expect(kind).toHaveText(/Service/)
    await expect(inspector(page)).toBeVisible()
    await kind.click()
    await page.getByRole('option', { name: 'Web app', exact: true }).click()
    await confirm.getByRole('button', { name: 'Change to Web app' }).click()
    await expect(confirm).toBeHidden()
    await expect(kind).toHaveText(/Web app/)

    // Solid outline like every card; the subtitle names the kind, and the tooltip says it is not simulated.
    const web = card(page, 'Service')
    await expect(web.locator('.arch-node')).toHaveAttribute('data-kind', 'webApp')
    await expect(web.locator('.arch-node')).toHaveCSS('border-top-style', 'solid')
    await expect(web).toContainText('Web app')
    await expect(web).not.toContainText('not simulated')
    await expect(web.locator('.arch-node')).toHaveAttribute('title', 'Not simulated: described in the plan only')
    await expect(web).toHaveAccessibleName(/^Service, Web app, not simulated/)
    // Its Technology tab offers front-end frameworks, not .NET runtimes or an API style.
    await inspector(page).getByRole('tab', { name: 'Technology' }).click()
    await expect(activePanel(page)).not.toContainText('API style')
    await activePanel(page).getByRole('button', { name: /^Framework/ }).click()
    const picker = page.getByRole('dialog', { name: /^Framework/ })
    await expect(picker).toContainText('React 19')
    await expect(picker).not.toContainText('.NET 11')
    await page.keyboard.press('Escape')

    await page.getByRole('button', { name: 'Undo' }).click()
    await expect(web.locator('.arch-node')).toHaveAttribute('data-kind', 'service')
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

  test('at 320 px a newly added card is never placed under the panel', async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 640 })
    await page.goto('/app/sketch')
    const palette = page.getByRole('dialog', { name: 'Components' })
    await openLibrary(page)
    for (let i = 0; i < 4; i++) await palette.getByRole('button', { name: /^Add Service / }).click()
    await palette.getByRole('button', { name: 'Done', exact: true }).click()
    await expect(panel(page)).toBeVisible()
    const box = (await panel(page).boundingBox())!
    const selected = (await page.locator('.vue-flow__node.selected').boundingBox())!
    expect(selected.y + selected.height <= box.y || selected.y >= box.y + box.height).toBe(true)
  })

  test('at 320 px Style swaps the panel for the style bar until the selection changes', async ({ page }) => {
    await design(page, ['Service', 'Database'], 320)
    const bar = page.getByRole('toolbar', { name: 'Style' })
    await card(page, 'Service').click()
    await expect(panel(page)).toBeVisible()
    await expect(bar).toHaveCount(0)
    await panel(page).getByRole('button', { name: 'Style' }).click()
    await expect(panel(page)).toBeHidden()
    await expect(bar).toBeVisible()
    await expect(bar.getByRole('button').first()).toBeFocused()
    await card(page, 'Database').click()
    await expect(panel(page)).toBeVisible()
    await expect(bar).toHaveCount(0)
  })

  for (const width of [850, 1440]) {
    test(`the style bar keeps clear of the panel at ${width} px`, async ({ page }) => {
      await design(page, ['Service'], width)
      await card(page, 'Service').click()
      await expect(panel(page)).toBeVisible()
      const box = (await panel(page).boundingBox())!
      const bar = (await page.getByRole('toolbar', { name: 'Style' }).boundingBox())!
      const apart = bar.x >= box.x + box.width || bar.y >= box.y + box.height || bar.y + bar.height <= box.y
      expect(apart).toBe(true)
    })
  }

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
