import { expect, test, type Page } from '@playwright/test'

// Keyboard behavior of the workspace's side-panel drawers (medium layout) in a real Design page,
// where the page binds Escape to "clear selection". A drawer is a modal dialog, which normally
// owns Escape; it is also marked as part of the page so page shortcuts such as undo keep working.

async function openTemplate(page: Page, name: string): Promise<void> {
  await page.goto('/templates')
  await page.getByRole('article', { name }).getByRole('button', { name: 'Open as copy' }).click()
  await expect(page.getByRole('heading', { level: 1, name })).toBeVisible()
  await expect(page.getByRole('region', { name: 'Validation' }).getByText('No issues found')).toBeVisible({ timeout: 30_000 })
}

test('Escape closes the inspector drawer on the Design page and returns focus to its toggle', async ({ page }) => {
  await page.setViewportSize({ width: 1100, height: 900 })
  await openTemplate(page, 'Digital Wallet')

  const toggle = page.getByRole('button', { name: 'Show inspector' })
  await toggle.focus()
  await page.keyboard.press('Enter')
  const drawer = page.getByRole('dialog', { name: 'Inspector' })
  await expect(drawer).toBeVisible()
  await expect(drawer).toBeFocused()

  await page.keyboard.press('Escape')
  await expect(drawer).toBeHidden()
  await expect(toggle).toBeFocused()
})

test('Escape closes the components drawer on the Design page', async ({ page }) => {
  await page.setViewportSize({ width: 1100, height: 900 })
  await openTemplate(page, 'Digital Wallet')

  await page.getByRole('button', { name: 'Show components' }).focus()
  await page.keyboard.press('Enter')
  const drawer = page.getByRole('dialog', { name: 'Components' })
  await expect(drawer).toBeVisible()

  await page.keyboard.press('Escape')
  await expect(drawer).toBeHidden()
})
