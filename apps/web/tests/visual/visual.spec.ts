import { expect, test } from '@playwright/test'

// Screenshot comparisons against committed baselines. Pixel output depends on OS, fonts and browser
// build, so baselines are produced and compared only inside the official Playwright Linux image
// (see scripts/update-visual-baselines.sh and the CI "Visual regression" job).
test.use({ viewport: { width: 1672, height: 941 } })

test('studio shell matches the approved layout', async ({ page }) => {
  await page.goto('/dev/shell')
  await expect(page.getByRole('heading', { name: 'Order Service' })).toBeVisible()
  await expect(page).toHaveScreenshot('studio-shell.png', { animations: 'disabled', caret: 'hide' })
})

test('landing page', async ({ page }) => {
  await page.goto('/')
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
  await expect(page).toHaveScreenshot('landing.png', { fullPage: true, animations: 'disabled' })
})

test('design system gallery', async ({ page }) => {
  await page.goto('/dev/kitchen-sink')
  await expect(page.getByText('Undo pressed 0×')).toBeVisible()
  // Rule titles arrive from the engine's catalog after the first paint; wait so the height is final.
  await expect(page.getByText('Combination not tested')).toBeVisible({ timeout: 30_000 })
  // Loading spinners never reach a stable frame; mask them.
  await expect(page).toHaveScreenshot('kitchen-sink.png', {
    fullPage: true,
    animations: 'disabled',
    mask: [page.locator('.animate-spin')],
  })
})
