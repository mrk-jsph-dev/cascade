import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { addButton, fromMore, importDocument, openProjectSection, pageMenu } from './helpers'
import { expect, test, type Page } from './test'

// What a control says and where focus goes after it: help and reasons reachable by touch, reasons
// inside menus, and focus returning to the control that opened a menu, dialog or drawer.

const DESIGN = JSON.parse(readFileSync(fileURLToPath(new URL('../../../../packages/model/fixtures/compare/before.cascade.json', import.meta.url)), 'utf8')) as { name: string }
const tooltip = (page: Page) => page.locator('[data-slot="tooltip-content"]')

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
    const details = await openProjectSection(page, 'Cloud')
    const help = details.getByRole('button', { name: 'About Main cloud' })
    await help.scrollIntoViewIfNeeded()
    await help.tap()
    await expect(tooltip(page)).toBeVisible()
    await help.tap()
    await expect(tooltip(page)).toHaveCount(0)
  })
})

test('page actions that are unavailable say why inside the menu', async ({ page }) => {
  await importDocument(page, DESIGN)
  // The menu comes with the second page.
  await expect(pageMenu(page)).toHaveCount(0)
  await fromMore(page, 'Add page')
  await pageMenu(page).click()
  await expect(page.getByRole('menuitem', { name: 'Move down This is the last page.' })).toBeDisabled()
  await expect(page.getByRole('menuitem', { name: 'Move up', exact: true })).toBeEnabled()
})

test('closing a toolbar menu returns focus to its button', async ({ page }) => {
  await importDocument(page, DESIGN)
  const button = addButton(page)
  await button.click()
  await expect(page.getByRole('combobox', { name: 'Search everything you can add' })).toBeFocused()
  await page.keyboard.press('Escape')
  await expect(button).toBeFocused()
})

test('closing the dialog that renames a page returns focus to the page menu', async ({ page }) => {
  await importDocument(page, DESIGN)
  await fromMore(page, 'Add page')
  await pageMenu(page).click()
  await page.getByRole('menuitem', { name: 'Rename page…' }).click()
  await expect(page.getByRole('dialog', { name: 'Rename page' })).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(pageMenu(page)).toBeFocused()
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
  for (const name of ['Project menu', 'View options']) {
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
  await expect(page.getByRole('button', { name: 'Hand', exact: true })).not.toHaveAttribute('aria-expanded')
})

test('the settings of a new connection stay open while the Connect dialog is still closing', async ({ page }) => {
  await importDocument(page, DESIGN)
  await page.locator('.vue-flow__node-arch').first().click()
  await page.keyboard.press('c')
  const dialog = page.getByRole('dialog')
  await expect(dialog).toBeVisible()
  // Opens the popover as soon as its button exists, before the dialog's closing animation ends.
  await dialog.getByRole('listitem').filter({ hasText: /draft/i }).getByRole('button').first().evaluate((button: HTMLElement) => {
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
  for (const item of ['Share link', 'Version history']) {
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
