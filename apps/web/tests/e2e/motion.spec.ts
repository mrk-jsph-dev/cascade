import { expect, test, type Page } from '@playwright/test'

async function rectangle(page: Page): Promise<void> {
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto('/app/sketch')
  await expect(page.locator('.vue-flow__pane')).toBeVisible()
  await page.keyboard.press('r')
  await page.mouse.move(500, 300)
  await page.mouse.down()
  await page.mouse.move(700, 420, { steps: 4 })
  await page.mouse.up()
  await expect(page.locator('.vue-flow__node-annotation textarea')).toBeFocused()
  await page.keyboard.type('Lift')
  await page.keyboard.press(process.platform === 'darwin' ? 'Meta+Enter' : 'Control+Enter')
  await page.keyboard.press('Escape')
}

const content = (page: Page) => page.locator('.vue-flow__node-annotation > .annotation').first()

test('a dragged item lifts with an eased transition and settles when dropped', async ({ page }) => {
  await rectangle(page)
  expect(await content(page).evaluate(el => getComputedStyle(el).transitionDuration)).toContain('0.2s')
  await page.mouse.move(600, 360)
  await page.mouse.down()
  await page.mouse.move(640, 400, { steps: 6 })
  await expect(content(page)).toHaveCSS('transform', /matrix\(1\.02/)
  await page.mouse.up()
  await expect(content(page)).toHaveCSS('transform', 'none')
})

test.describe('with reduced motion', () => {
  test.use({ reducedMotion: 'reduce' })

  test('the lift applies at once, with no transition', async ({ page }) => {
    await rectangle(page)
    expect(await content(page).evaluate(el => getComputedStyle(el).transitionDuration)).toMatch(/^0s(, 0s)*$/)
  })
})
