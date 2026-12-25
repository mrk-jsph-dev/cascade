import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { importDocument } from './helpers'
import { expect, test, type Page } from './test'

// What a control says and where focus goes after it: help and reasons reachable by touch, reasons
// inside menus, and focus returning to the control that opened a menu, dialog or drawer.

const DESIGN = JSON.parse(readFileSync(fileURLToPath(new URL('../../../../packages/model/fixtures/compare/before.cascade.json', import.meta.url)), 'utf8')) as { name: string }
const tooltip = (page: Page) => page.locator('[data-slot="tooltip-content"]')

async function openLab(page: Page): Promise<void> {
  await page.goto(page.url().replace(/design$/, 'simulate'))
  await expect(page.getByRole('button', { name: 'Run simulation' }).first()).toBeVisible()
}

test.describe('with a finger', () => {
  test.use({ hasTouch: true, viewport: { width: 390, height: 844 } })

  test('a tap shows why a control is unavailable, and a tap elsewhere hides it', async ({ page }) => {
    await importDocument(page, DESIGN)
    await page.locator('[data-disabled-reason]', { has: page.getByRole('button', { name: /^Undo/ }) }).tap()
    await expect(tooltip(page)).toContainText('Nothing to undo.')
    await page.touchscreen.tap(195, 400)
    await expect(tooltip(page)).toHaveCount(0)
  })

  test('a tap on a field\'s help button shows the help, and a second tap hides it', async ({ page }) => {
    await importDocument(page, DESIGN)
    await openLab(page)
    await page.getByRole('button', { name: /simulation settings/i }).first().tap()
    const help = page.getByRole('button', { name: 'About Retry attempts' })
    await help.scrollIntoViewIfNeeded()
    await help.tap()
    await expect(tooltip(page)).toBeVisible()
    await help.tap()
    await expect(tooltip(page)).toHaveCount(0)
  })
})

test('page actions that are unavailable say why inside the menu', async ({ page }) => {
  await importDocument(page, DESIGN)
  await page.getByRole('button', { name: /^Actions for page/ }).click()
  await expect(page.getByRole('menuitem', { name: 'Move left This is the first page.' })).toBeDisabled()
  await expect(page.getByRole('menuitem', { name: 'Delete page A project keeps at least one page.' })).toBeDisabled()
})

test('closing a toolbar menu returns focus to its button', async ({ page }) => {
  await importDocument(page, DESIGN)
  const button = page.getByRole('button', { name: /^Add component/ })
  await button.click()
  await expect(page.getByRole('searchbox', { name: 'Search components' })).toBeFocused()
  await page.keyboard.press('Escape')
  await expect(button).toBeFocused()
})

test('on a narrow screen, closing the rename dialog and the results drawer returns focus', async ({ page }) => {
  await page.setViewportSize({ width: 700, height: 900 })
  await importDocument(page, DESIGN)
  await page.getByTestId('page-menu').click()
  await page.getByRole('menuitem', { name: 'Rename page…' }).click()
  await expect(page.getByRole('dialog', { name: 'Rename page' })).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(page.getByTestId('page-menu')).toBeFocused()

  await openLab(page)
  await expect(page.getByRole('slider', { name: 'Timeline' })).toHaveAttribute('aria-valuetext', 'No run to show yet')
  // The playback bar wraps onto its own row at this width and must not cover the canvas's credit link.
  await page.locator('.vue-flow__attribution a').click({ trial: true })
  const results = page.getByRole('button', { name: 'Results and events', exact: true })
  await results.click()
  await expect(page.getByRole('dialog', { name: 'Results and events' })).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(results).toBeFocused()
})

test('changing a connection\'s target returns focus to the connection', async ({ page }) => {
  await importDocument(page, DESIGN)
  const edge = page.locator('.vue-flow__edge').first()
  await edge.focus()
  await page.keyboard.press('Enter')
  await page.getByRole('button', { name: /^Edit connection/ }).click()
  await page.getByRole('button', { name: /^Change target/ }).click()
  const dialog = page.getByRole('dialog')
  await expect(dialog).toBeVisible()
  await dialog.getByRole('list', { name: 'Connection targets' }).locator('button:enabled').first().click()
  await expect(dialog).toHaveCount(0)
  await expect.poll(() => page.evaluate(() => !!document.activeElement?.closest('.vue-flow__edge'))).toBe(true)
})

test('icon buttons that open a menu say so, report its state and open with Arrow Down', async ({ page }) => {
  await importDocument(page, DESIGN)
  for (const name of ['Actions for page Overview', 'Add page', 'View options', 'Shapes: Rectangle']) {
    const button = page.locator(`button[aria-label="${name}"]`)
    await expect(button, name).toHaveAttribute('aria-haspopup', 'menu')
    await expect(button, name).toHaveAttribute('aria-expanded', 'false')
    await button.focus()
    await page.keyboard.press('ArrowDown')
    await expect(page.getByRole('menu'), name).toBeVisible()
    await expect(button, name).toHaveAttribute('aria-expanded', 'true')
    await page.keyboard.press('Escape')
    await expect(button, name).toBeFocused()
  }
  // A tool that opens nothing has no expanded state.
  await expect(page.getByRole('button', { name: 'Pan', exact: true })).not.toHaveAttribute('aria-expanded')
})

test('the settings of a new connection stay open while the Connect dialog is still closing', async ({ page }) => {
  await importDocument(page, DESIGN)
  await page.locator('.vue-flow__node-arch').first().click()
  await page.keyboard.press('c')
  const dialog = page.getByRole('dialog')
  await expect(dialog).toBeVisible()
  // Opens the popover as soon as its button exists, before the dialog's closing animation ends.
  await dialog.getByRole('button', { name: /^Connect to .* as a draft$/ }).first().evaluate((button: HTMLElement) => {
    const timer = setInterval(() => {
      const edit = document.querySelector<HTMLElement>('button[aria-label^="Edit connection Draft"]')
      if (!edit) return
      clearInterval(timer)
      edit.click()
    }, 1)
    button.click()
  })
  const popover = page.getByTestId('connection-popover')
  await expect(popover).toBeVisible()
  await expect(page.locator('[data-slot="dialog-content"]')).toHaveCount(0)
  // The dialog gives focus back in the same task that removes it.
  await page.waitForTimeout(100)
  await expect(popover).toBeVisible()
})

test('dialogs fit a very low screen, and their content scrolls', async ({ page }) => {
  // A 1280 × 720 window at 200 % zoom, or a phone on its side.
  await page.setViewportSize({ width: 640, height: 360 })
  await importDocument(page, DESIGN)
  for (const item of ['Share link', 'Keyboard shortcuts', 'Version history', 'Deployment and pipeline']) {
    await page.getByTestId('project-menu').click()
    await page.getByRole('menuitem', { name: item }).click()
    const dialog = page.getByRole('dialog')
    await expect(dialog, item).toBeVisible()
    await expect(dialog.getByRole('heading').first(), item).toBeInViewport({ ratio: 1 })
    await expect(dialog.getByRole('button', { name: 'Close' }).first(), item).toBeInViewport({ ratio: 1 })
    const last = dialog.getByRole('button').last()
    await last.scrollIntoViewIfNeeded()
    await expect(last, item).toBeInViewport({ ratio: 1 })
    await page.keyboard.press('Escape')
    await expect(dialog, item).toHaveCount(0)
  }
})

test('the simulation says which components and connections it does not simulate', async ({ page }) => {
  await page.goto('/templates')
  await page.getByRole('article', { name: 'E-commerce Platform' }).getByRole('button', { name: 'Open as copy' }).click()
  await expect(page.locator('.vue-flow__node-arch').first()).toBeVisible()
  await openLab(page)
  await page.getByRole('button', { name: 'Run simulation' }).first().click()
  await expect(page.locator('.vue-flow__node-arch', { hasText: 'Order Service' })).toContainText('workers busy')
  const web = page.locator('.vue-flow__node-arch', { hasText: 'Web storefront' })
  await expect(web).toContainText('Not simulated')
  await expect(web).not.toContainText(/Idle|requests\/s/)
  await expect(page.locator('[data-edge-label]', { hasText: 'Uses' }).first()).toHaveText(/not simulated/)
  await expect(page.locator('.vue-flow__edge[aria-label*="Web storefront"]')).not.toHaveAttribute('aria-label', /per second/)
})
