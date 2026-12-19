import { expect, test, type Page } from '@playwright/test'

async function openTemplate(page: Page, name: string): Promise<void> {
  await page.goto('/templates')
  await page.getByRole('article', { name }).getByRole('button', { name: 'Open as copy' }).click()
  await expect(page.getByRole('heading', { level: 1, name })).toBeVisible()
}

test('Escape closes the inspector panel on the Design page and returns focus to its toggle', async ({ page }) => {
  await page.setViewportSize({ width: 1100, height: 900 })
  await openTemplate(page, 'Digital Wallet')

  const toggle = page.getByRole('button', { name: 'Project details' })
  await toggle.focus()
  await page.keyboard.press('Enter')
  const drawer = page.getByRole('complementary', { name: 'Inspector' })
  await expect(drawer).toBeVisible()
  await expect(drawer).toBeFocused()

  await page.keyboard.press('Escape')
  await expect(drawer).toBeHidden()
  await expect(toggle).toBeFocused()
})

test('Escape closes the components panel on the Design page', async ({ page }) => {
  await page.setViewportSize({ width: 1100, height: 900 })
  await openTemplate(page, 'Digital Wallet')

  await page.getByRole('button', { name: 'Add component', exact: true }).focus()
  await page.keyboard.press('Enter')
  const drawer = page.getByRole('complementary', { name: 'Components' })
  await expect(drawer).toBeVisible()

  await page.keyboard.press('Escape')
  await expect(drawer).toBeHidden()
})
