import { expect, test } from './test'
import { openDesign } from './helpers'

test('Escape closes the sidebar on the Design page and returns focus to its toggle', async ({ page }) => {
  await page.setViewportSize({ width: 1100, height: 900 })
  await openDesign(page, 'Digital Wallet')

  const toggle = page.getByRole('button', { name: 'Sidebar', exact: true })
  await toggle.focus()
  await page.keyboard.press('Enter')
  const drawer = page.getByRole('complementary', { name: 'Details' })
  await expect(drawer).toBeVisible()
  await expect(drawer).toBeFocused()

  await page.keyboard.press('Escape')
  await expect(drawer).toBeHidden()
  await expect(toggle).toBeFocused()
})
