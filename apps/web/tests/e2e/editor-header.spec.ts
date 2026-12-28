import { expect, test, type Locator, type Page } from './test'
import { fromMore, showView, tools } from './helpers'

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
  await page.keyboard.press('2')
  await page.keyboard.press('Enter')
  await expect(page).toHaveURL(/\/app\/p\/[^/]+\/design$/)
  await expect(header(page).getByRole('status').filter({ hasText: /^\s*Saved/ })).toBeVisible()
}

test.describe('editor frame', () => {
  test('corner groups: logo and project menu, Generate plan and the sidebar, history and view at the bottom', async ({ page }) => {
    await blank(page)
    await expect(header(page).getByRole('link', { name: 'Cascade home' })).toHaveAttribute('href', '/')
    await expect(page.getByRole('heading', { level: 1 })).toContainText('Untitled')
    await expect(header(page).getByRole('button', { name: /^Generate \w+ plan$/ })).toBeVisible()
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

  test('after the first save, New project asks what to start with', async ({ page }) => {
    await blank(page)
    await firstSave(page)
    for (const [width, height] of [[1440, 900], [320, 640]] as const) {
      await page.setViewportSize({ width, height })
      await projectMenu(page).click()
      const choices = page.getByRole('group', { name: 'New project' }).getByRole('menuitem')
      await expect(choices).toHaveText(['Architecture', 'Cloud', 'Pipeline', 'From a template'])
      for (const choice of await choices.all()) await expect(choice).toBeInViewport({ ratio: 1 })
      await page.keyboard.press('Escape')
      await expect(choices).toHaveCount(0)
    }
    await projectMenu(page).click()
    await page.getByRole('menuitem', { name: 'Cloud', exact: true }).click()
    await expect(page.getByTestId('cloud-empty')).toBeVisible()
  })

  test('after the first save, Rename edits the project name in place and Local projects leaves for the list', async ({ page }) => {
    await blank(page)
    await firstSave(page)
    await expect(header(page).getByRole('navigation', { name: 'Mode' }).getByRole('link', { name: 'Simulate' })).toBeVisible()
    await projectMenu(page).click()
    await page.getByRole('menuitem', { name: 'Rename' }).click()
    const name = header(page).getByRole('textbox', { name: 'Project name' })
    await expect(name).toBeFocused()
    await expect(name).toHaveValue('Untitled')
    await name.fill('Payments')
    await name.press('Enter')
    await expect(page.getByRole('heading', { level: 1, name: 'Payments', exact: true })).toBeVisible()
    await expect(header(page).getByTestId('project-name')).toBeFocused()

    // Clicking the name edits it in place too; Escape keeps the saved name, and one undo reverts a rename.
    await header(page).getByTestId('project-name').click()
    await name.fill('Discarded')
    await name.press('Escape')
    await expect(page.getByRole('heading', { level: 1, name: 'Payments', exact: true })).toBeVisible()
    await header(page).getByTestId('project-name').click()
    await name.fill('Orders')
    await page.locator('.vue-flow__pane').click({ position: { x: 600, y: 300 } })
    await expect(page.getByRole('heading', { level: 1, name: 'Orders', exact: true })).toBeVisible()
    await header(page).getByTestId('project-name').click()
    await name.fill('x'.repeat(81))
    await name.press('Enter')
    await expect(header(page).getByRole('alert')).toHaveText('Use at most 80 characters.')
    await name.press('Escape')
    await page.keyboard.press('ControlOrMeta+z')
    await expect(page.getByRole('heading', { level: 1, name: 'Payments', exact: true })).toBeVisible()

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
    await page.keyboard.press('Shift+O')
    await expect(page.locator('.vue-flow')).toHaveCount(0)
    // The tool island stays: its canvas tools say why they are unavailable; the component picker works.
    await expect(tools(page).getByRole('button', { name: 'Pan' })).toBeDisabled()
    await expect(tools(page).getByRole('button', { name: 'Add component' })).toBeEnabled()
    await showView(page, 'Canvas')
    await expect(page.locator('.vue-flow')).toHaveCount(1)
  })

  test('at 320 px: a bar with the logo mark, title, Simulate, Generate plan and the sidebar; tools above history', async ({ page }) => {
    await blank(page, 320)
    await firstSave(page)
    await expect(header(page).getByRole('link', { name: 'Cascade home' })).not.toContainText('Cascade')
    await expect(header(page).getByRole('button', { name: /^Generate \w+ plan$/ })).toBeVisible()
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
    test(`at ${width} px the outline view starts clear of the build rail`, async ({ page }) => {
      await blank(page, width)
      await firstSave(page)
      await showView(page, 'Outline')
      const rail = (await tools(page).boundingBox())!
      const heading = (await page.getByRole('heading', { level: 2, name: 'Outline', exact: true }).boundingBox())!
      const clear = heading.x >= rail.x + rail.width || heading.y + heading.height <= rail.y || heading.y >= rail.y + rail.height
      expect(clear).toBe(true)
    })
  }

  test('the corner islands stay compact: a quiet saved check, a capped name and one tinted main action', async ({ page }) => {
    await blank(page)
    await firstSave(page)
    const status = header(page).getByTestId('save-status')
    // Saved settles to its check alone; the words stay for screen readers and as the tooltip.
    await expect(status).toHaveAttribute('title', /^Saved/)
    await expect(status.locator('span')).toHaveClass(/sr-only/)

    await header(page).getByTestId('project-name').click()
    const name = header(page).getByRole('textbox', { name: 'Project name' })
    await name.fill('A very long project name that would otherwise stretch the corner island across the canvas')
    await name.press('Enter')
    const island = header(page).locator('.island').first()
    expect((await island.boundingBox())!.width).toBeLessThan(420)
    // Generate plan is the one tinted button; Simulate is a quiet text button.
    await expect(header(page).getByTestId('generate-plan')).toHaveClass(/(^|\s)bg-mint-soft(\s|$)/)

    // The library credit sits in the bottom-right corner, above the review group.
    const credit = (await page.locator('.vue-flow__attribution').boundingBox())!
    const review = (await page.getByRole('button', { name: /^(Architecture|Cloud|Pipeline) review/ }).boundingBox())!
    expect(credit.y + credit.height).toBeLessThanOrEqual(review.y)
    expect(credit.y).toBeGreaterThan(900 / 2)
  })
})

test('the sidebar fits its panel: no field or line reaches past its edge, with long decisions', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto('/templates')
  await page.getByRole('article').filter({ hasText: 'Starter' }).first().getByRole('button', { name: 'Open as copy' }).click()
  await expect(page.locator('.vue-flow__node-arch').first()).toBeVisible()
  await page.getByRole('button', { name: 'Sidebar' }).click()
  const panel = page.locator('#design-details')
  for (const tab of ['Details', 'Review', 'Quality']) {
    await page.getByRole('tab', { name: new RegExp(`^${tab}`) }).click()
    await expect(panel.getByRole('tabpanel').filter({ visible: true }).first()).toBeVisible()
    const box = (await panel.boundingBox())!
    const past = await panel.evaluate((root, right) => [...root.querySelectorAll('*')]
      .filter((e) => {
        const rect = e.getBoundingClientRect()
        return rect.width > 0 && rect.height > 0 && rect.right > right + 1
      })
      .map(e => `${e.tagName}.${String(e.className).slice(0, 60)}`), box.x + box.width)
    expect(past, tab).toEqual([])
  }
})

for (const width of [1440, 850]) {
  test(`at ${width} px the drawing tools' hints show in full, never cut off`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 })
    await page.goto('/templates')
    await page.getByRole('article', { name: 'E-commerce Platform' }).getByRole('button', { name: 'Open as copy' }).click()
    await expect(page.locator('.vue-flow__node-arch')).toHaveCount(13)
    await page.locator('#main').focus()
    const hint = page.getByTestId('canvas-hint')
    for (const [key, text] of [['f', 'Drag around components to group them. Escape cancels.'], ['r', 'Drag on the canvas to draw. Escape cancels.']] as const) {
      await page.keyboard.press(key)
      await expect(hint).toHaveText(text)
      expect(await hint.evaluate(e => e.scrollWidth <= e.clientWidth && e.scrollHeight <= e.clientHeight + 1)).toBe(true)
      await page.keyboard.press('Escape')
    }
  })
}

test('Keyboard shortcuts opened from the project menu returns focus to the menu, and shows this page again', async ({ page }) => {
  await page.goto('/templates')
  await page.getByRole('article', { name: 'Digital Wallet' }).getByRole('button', { name: 'Open as copy' }).click()
  const sheet = page.getByRole('dialog', { name: 'Keyboard shortcuts' })
  // The second time the sheet is already downloaded and opens while the menu closes.
  for (let time = 0; time < 2; time++) {
    await fromMore(page, 'Keyboard shortcuts')
    await expect(sheet.getByRole('button', { name: 'This page' })).toHaveAttribute('aria-pressed', 'true')
    await expect(sheet).toBeFocused()
    await sheet.getByRole('button', { name: 'All pages' }).click()
    await page.keyboard.press('Escape')
    await expect(sheet).toBeHidden()
    await expect(page.getByTestId('project-menu')).toBeFocused()
  }
  // Opened by its key, it returns focus to where the reader was.
  await page.getByTestId('project-name').focus()
  await page.keyboard.press('Shift+?')
  await expect(sheet).toBeFocused()
  await page.keyboard.press('Escape')
  await expect(page.getByTestId('project-name')).toBeFocused()
})
