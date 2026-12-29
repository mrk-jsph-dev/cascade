import { expect, test } from '@playwright/test'
import { deselect, drag, openSidebar, place } from '../e2e/helpers'

// Screenshot comparisons against committed baselines. Pixel output depends on OS, fonts and browser
// build, so baselines are produced and compared only inside the official Playwright Linux image
// (see scripts/update-visual-baselines.sh and the CI "Visual regression" job).
test.use({ viewport: { width: 1672, height: 941 } })

test('landing page', async ({ page }) => {
  await page.goto('/')
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
  await expect(page).toHaveScreenshot('landing.png', { fullPage: true, animations: 'disabled' })
})

test('design system gallery', async ({ page }) => {
  await page.goto('/dev/kitchen-sink')
  await expect(page.getByText('Undo pressed 0×')).toBeVisible()
  // Loading spinners never reach a stable frame; mask them.
  await expect(page).toHaveScreenshot('kitchen-sink.png', {
    fullPage: true,
    animations: 'disabled',
    mask: [page.locator('.animate-spin')],
  })
})

test('the canvas, empty, drawn on and with its details open', async ({ page }) => {
  const screenshot = { animations: 'disabled', caret: 'hide' } as const
  await page.goto('/app/sketch')
  await expect(page.getByTestId('canvas-empty')).toBeVisible()
  await expect(page).toHaveScreenshot('canvas-empty.png', screenshot)

  await place(page, 'Service', { at: { x: 600, y: 250 } })
  await page.keyboard.press('b')
  await drag(page, { x: 900, y: 205 }, { x: 1100, y: 295 })
  await page.keyboard.type('Payments')
  await page.keyboard.press('Escape')
  await page.keyboard.press('a')
  await drag(page, { x: 600, y: 250 }, { x: 920, y: 250 })
  await deselect(page)
  await expect(page.getByRole('status').filter({ hasText: /^\s*Saved/ })).toBeAttached()
  await page.mouse.move(900, 600)
  await expect(page).toHaveScreenshot('canvas-drawing.png', screenshot)

  await page.locator('.vue-flow__node-arch').click()
  await page.mouse.move(900, 600)
  await expect(page).toHaveScreenshot('canvas-selected.png', screenshot)

  await openSidebar(page, 'Details')
  await page.mouse.move(900, 600)
  await expect(page.getByRole('complementary', { name: 'Details' })).toBeVisible()
  await expect(page).toHaveScreenshot('canvas-details.png', screenshot)
})
