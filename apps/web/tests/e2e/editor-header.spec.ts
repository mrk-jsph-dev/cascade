import { expect, test, type Locator, type Page } from '@playwright/test'
import { showView, tools } from './helpers'

const header = (page: Page): Locator => page.getByRole('banner')
const projectMenu = (page: Page): Locator => page.getByTestId('project-menu')
const history = (page: Page): Locator => page.getByRole('group', { name: 'History' })
const DRAFT_REASON = 'Available once the project is saved, after its first change.'

async function blank(page: Page, width = 1440): Promise<void> {
  await page.setViewportSize({ width, height: 900 })
  await page.goto('/app/sketch')
  await expect(page.getByRole('heading', { name: 'Untitled', exact: true })).toBeVisible()
}

/** Makes the first change, which saves the sketch as a project. */
async function firstSave(page: Page): Promise<void> {
  await page.locator('#main').focus()
  await page.keyboard.press('s')
  await page.keyboard.press('Enter')
  await expect(page).toHaveURL(/\/app\/p\/[^/]+\/design$/)
  await expect(header(page).getByRole('status').filter({ hasText: /^\s*Saved/ })).toBeVisible()
}

test.describe('editor frame', () => {
  test('corner groups: logo and project menu, Generate plan and the sidebar, history and view at the bottom', async ({ page }) => {
    await blank(page)
    await expect(header(page).getByRole('link', { name: 'Cascade home' })).toHaveAttribute('href', '/')
    await expect(page.getByRole('heading', { level: 1 })).toContainText('Untitled')
    await expect(header(page).getByRole('button', { name: 'Generate plan' })).toBeVisible()
    await expect(header(page).getByRole('button', { name: 'Sidebar', exact: true })).toHaveAttribute('aria-expanded', 'false')
    await expect(history(page).getByRole('button', { name: 'Undo' })).toBeVisible()
    await expect(history(page).getByRole('button', { name: 'Redo' })).toBeVisible()
    // The rail, the canvas chip and the Layers button are gone.
    await expect(page.getByRole('navigation', { name: 'Canvas panels' })).toHaveCount(0)
    await expect(page.getByTestId('canvas-context')).toHaveCount(0)

    await page.getByRole('button', { name: 'View options', exact: true }).click()
    for (const name of ['Fit canvas', 'Show outline', /full screen/]) await expect(page.getByRole('menuitem', { name })).toBeVisible()
    await page.keyboard.press('Escape')
    await projectMenu(page).click()
    // Code scaffold needs a stored project; it is checked after the first save below.
    for (const name of ['Export project', 'Settings', 'Keyboard shortcuts']) await expect(page.getByRole('menuitem', { name })).toBeVisible()
    await page.keyboard.press('Escape')
  })

  test('before the first save, Rename, Duplicate and New project say why they are unavailable, and Export works', async ({ page }) => {
    await blank(page)
    await projectMenu(page).click()
    for (const name of ['Rename', 'Duplicate', 'New project']) {
      const item = page.getByRole('menuitem', { name: new RegExp(`^${name}`) })
      await expect(item).toHaveAttribute('aria-disabled', 'true')
      await expect(item).toContainText(DRAFT_REASON)
    }
    const download = page.waitForEvent('download')
    await page.getByRole('menuitem', { name: 'Export project' }).click()
    expect((await download).suggestedFilename()).toMatch(/\.cascade\.json$/)
  })

  test('after the first save, Rename edits the project name and Local projects leaves for the list', async ({ page }) => {
    await blank(page)
    await firstSave(page)
    await expect(header(page).getByRole('navigation', { name: 'Mode' }).getByRole('link', { name: 'Simulate' })).toBeVisible()
    await projectMenu(page).click()
    await expect(page.getByRole('menuitem', { name: 'Code scaffold' })).toBeVisible()
    await page.keyboard.press('Escape')
    await projectMenu(page).click()
    await page.getByRole('menuitem', { name: 'Rename' }).click()
    const name = page.getByRole('complementary', { name: 'Details' }).getByRole('textbox', { name: 'Name', exact: true })
    await expect(name).toBeFocused()
    await name.fill('Payments')
    await name.press('Enter')
    await expect(page.getByRole('heading', { name: 'Payments', exact: true })).toBeVisible()

    await projectMenu(page).click()
    await page.getByRole('menuitem', { name: 'Duplicate' }).click()
    await expect(page.getByText('Created “Payments (copy)”.')).toBeVisible()

    await projectMenu(page).click()
    await page.getByRole('menuitem', { name: 'Local projects' }).click()
    await expect(page).toHaveURL(/\/app$/)
    await expect(page.getByRole('list', { name: 'Projects' }).getByRole('listitem')).toHaveCount(2)
  })

  test('in a second tab, Rename is unavailable with the editing reason', async ({ page, context }) => {
    await blank(page)
    await firstSave(page)
    const second = await context.newPage()
    await second.setViewportSize({ width: 1440, height: 900 })
    await second.goto(page.url())
    await expect(second.getByText('This project is open in another tab.')).toBeVisible()
    await projectMenu(second).click()
    const rename = second.getByRole('menuitem', { name: /^Rename/ })
    await expect(rename).toHaveAttribute('aria-disabled', 'true')
    await expect(rename).toContainText('Editing is unavailable here.')
  })

  test('O and View options switch between the canvas and the outline', async ({ page }) => {
    await blank(page)
    await page.locator('#main').focus()
    await page.keyboard.press('o')
    await expect(page.locator('.vue-flow')).toHaveCount(0)
    // The tool island stays: its canvas tools say why they are unavailable; More components works.
    await expect(tools(page).getByRole('button', { name: 'Pan' })).toBeDisabled()
    await expect(tools(page).getByRole('button', { name: 'More components' })).toBeEnabled()
    await showView(page, 'Canvas')
    await expect(page.locator('.vue-flow')).toHaveCount(1)
  })

  test('at 320 px: a bar with the logo mark, title, Simulate, Generate plan and the sidebar; tools above history', async ({ page }) => {
    await blank(page, 320)
    await firstSave(page)
    await expect(header(page).getByRole('link', { name: 'Cascade home' })).not.toContainText('Cascade')
    await expect(header(page).getByRole('button', { name: 'Generate plan' })).toBeVisible()
    await expect(header(page).getByRole('link', { name: 'Simulate' })).toBeVisible()
    await expect(history(page).getByRole('button', { name: 'Undo' })).toBeVisible()
    const island = (await tools(page).boundingBox())!
    const bottom = (await history(page).boundingBox())!
    expect(island.y + island.height, 'the tool island sits above the bottom groups').toBeLessThanOrEqual(bottom.y)
    await showView(page, 'Outline')
    await expect(page.locator('.vue-flow')).toHaveCount(0)
  })

  for (const width of [1440, 850, 320]) {
    test(`no document-level horizontal scroll at ${width} px`, async ({ page }) => {
      await blank(page, width)
      await firstSave(page)
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width)
    })
  }

  test('with nothing selected the canvas view shows no outline and the page does not scroll', async ({ page }) => {
    await blank(page)
    await firstSave(page)
    await page.locator('.vue-flow__node-arch').focus()
    await page.keyboard.press('Escape')
    await expect(page.locator('.vue-flow__node-arch.selected')).toHaveCount(0)
    await expect(page.getByRole('heading', { level: 2, name: 'Outline', exact: true })).toHaveCount(0)
    expect(await page.evaluate(() => document.documentElement.scrollHeight)).toBe(900)
  })

  for (const width of [850, 1024, 1440]) {
    test(`at ${width} px the tool island clears the corner groups`, async ({ page }) => {
      await blank(page, width)
      await firstSave(page)
      const island = (await tools(page).boundingBox())!
      for (const group of await header(page).locator(':scope > div').all()) {
        const box = (await group.boundingBox())!
        const apart = island.x >= box.x + box.width || island.x + island.width <= box.x || island.y >= box.y + box.height
        expect(apart).toBe(true)
      }
    })
  }

  for (const width of [1280, 1440]) {
    test(`at ${width} px the outline view starts below the tool island`, async ({ page }) => {
      await blank(page, width)
      await firstSave(page)
      await showView(page, 'Outline')
      const island = (await tools(page).boundingBox())!
      const heading = (await page.getByRole('heading', { level: 2, name: 'Outline', exact: true }).boundingBox())!
      expect(heading.y).toBeGreaterThanOrEqual(island.y + island.height)
    })
  }
})
