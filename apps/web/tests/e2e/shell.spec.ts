import { expect, test } from '@playwright/test'

test.describe('landing page', () => {
  test('is prerendered: the HTML already contains the content without running JavaScript', async ({ request }) => {
    const html = await (await request.get('/')).text()
    expect(html).toContain('Build it visually.')
    expect(html).toContain('Simulations are models, not benchmarks.')
  })

  test('states the product in plain language and claims only shipped capabilities', async ({ page }) => {
    await page.goto('/')
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(/^\s*Build it visually\.\s*Break it virtually\.\s*Generate it for real\.\s*$/)
    await expect(page.getByText('Design how a software system should work, see how it behaves when parts fail, and generate the foundation developers build on. Runs in your browser; no account.')).toBeVisible()
    const pillars = page.getByRole('region', { name: 'How it works' }).getByRole('heading', { level: 3 })
    await expect(pillars).toHaveText(['Design visually', 'See how it behaves', 'Catch problems early', 'Generate the foundation'])
    for (const term of ['Architecture modeling', 'Deterministic simulation', 'Validation', 'Verified .NET scaffold']) {
      await expect(page.getByRole('region', { name: 'How it works' }).getByText(term, { exact: true })).toBeVisible()
    }
    await expect(page.getByRole('region', { name: 'How it works' })).not.toContainText('In development')
    const who = page.getByRole('region', { name: 'Who it\'s for' })
    await expect(who).toContainText('Cascade does not replace engineering review.')
    await who.getByRole('link', { name: 'Who reviews what' }).click()
    await expect(page.getByRole('heading', { level: 1, name: 'Who reviews what' })).toBeVisible()
  })

  test('first Tab reaches the skip link, which moves focus to the main content', async ({ page, browserName }) => {
    await page.goto('/')
    // Safari's default "Tab moves between form controls only" skips links; Option+Tab includes them.
    await page.keyboard.press(browserName === 'webkit' ? 'Alt+Tab' : 'Tab')
    const skip = page.getByRole('link', { name: 'Skip to main content' })
    await expect(skip).toBeFocused()
    await expect(skip).toBeVisible()
  })

  test('the studio and templates entries lead to the workspace and the template gallery', async ({ page }) => {
    await page.goto('/')
    await page.getByRole('main').getByRole('link', { name: 'Explore templates' }).click()
    await expect(page.getByRole('heading', { level: 1, name: 'Templates' })).toBeVisible()
    await page.goto('/')
    await page.getByRole('main').getByRole('link', { name: 'Open studio' }).click()
    await expect(page.getByRole('heading', { level: 1, name: 'Projects' })).toBeVisible()
  })
})

test.describe('keyboard shortcuts', () => {
  test('? opens the shortcut sheet listing active shortcuts; Escape closes it', async ({ page }) => {
    await page.goto('/dev/kitchen-sink')
    await expect(page.getByText('Undo pressed 0×')).toBeVisible()
    await page.keyboard.press('?')
    const dialog = page.getByRole('dialog', { name: 'Keyboard shortcuts' })
    await expect(dialog).toBeVisible()
    await expect(dialog).toContainText('Undo (gallery demo counter)')
    await page.keyboard.press('Escape')
    await expect(dialog).toBeHidden()
  })

  test('shortcuts run on the page but not while typing in a text field', async ({ page }) => {
    await page.goto('/dev/kitchen-sink')
    // The page renders client-side; wait until it is mounted (and its shortcut registered).
    await expect(page.getByText('Undo pressed 0×')).toBeVisible()
    await page.keyboard.press('ControlOrMeta+z')
    await expect(page.getByText('Undo pressed 1×')).toBeVisible()
    await page.getByLabel('Service name').focus()
    await page.keyboard.press('ControlOrMeta+z')
    await expect(page.getByText('Undo pressed 1×')).toBeVisible()
  })
})

test.describe('studio shell', () => {
  test('mode tabs are links with aria-current on the active mode', async ({ page }) => {
    await page.goto('/dev/shell')
    const nav = page.getByRole('navigation', { name: 'Mode' })
    await expect(nav.getByRole('link', { name: 'Design' })).toHaveAttribute('aria-current', 'page')
    await nav.getByRole('link', { name: 'Simulate' }).click()
    await expect(page).toHaveURL(/mode=simulate/)
    await expect(nav.getByRole('link', { name: 'Simulate' })).toHaveAttribute('aria-current', 'page')
  })

  test('number stepper responds to arrow keys', async ({ page }) => {
    await page.setViewportSize({ width: 1600, height: 1000 })
    await page.goto('/dev/shell')
    const replicas = page.getByRole('spinbutton', { name: 'Replicas' })
    await replicas.focus()
    await page.keyboard.press('ArrowUp')
    await expect(replicas).toHaveAttribute('aria-valuenow', '3')
  })

  test('wide layout: the inspector can be closed and reopened', async ({ page }) => {
    await page.setViewportSize({ width: 1600, height: 1000 })
    await page.goto('/dev/shell')
    const inspector = page.getByRole('complementary', { name: 'Inspector' })
    await expect(inspector).toBeVisible()
    await page.getByRole('button', { name: 'Close panel' }).click()
    await expect(inspector).toBeHidden()
    const toggle = page.getByRole('button', { name: 'Show inspector' })
    await expect(toggle).toBeFocused()
    await expect(toggle).toHaveAttribute('aria-expanded', 'false')
    await page.keyboard.press('Enter')
    await expect(inspector).toBeVisible()
    await expect(inspector.getByRole('tab', { name: 'Configuration' })).toBeFocused()
  })

  test('medium layout: side panels are drawers, closed by default', async ({ page }) => {
    await page.setViewportSize({ width: 1100, height: 900 })
    await page.goto('/dev/shell')
    await expect(page.getByRole('heading', { name: 'Order Service' })).toBeHidden()
    const toggle = page.getByRole('button', { name: 'Show inspector' })
    // Keyboard flow: focus return matters to keyboard users. (Safari does not focus buttons on
    // mouse click, so a click-opened drawer has no focused trigger to return to.)
    await toggle.focus()
    await page.keyboard.press('Enter')
    const drawer = page.getByRole('dialog', { name: 'Inspector' })
    await expect(drawer.getByRole('heading', { name: 'Order Service' })).toBeVisible()
    // The modal drawer hides the rest of the page from assistive technology, so the toggle behind
    // it is no longer reachable by role; check its state attribute directly.
    await expect(page.locator('[aria-label="Show inspector"]')).toHaveAttribute('aria-expanded', 'true')
    // Initial focus is the drawer itself, so a single Escape closes it and focus returns to the toggle.
    await expect(drawer).toBeFocused()
    await page.keyboard.press('Escape')
    await expect(drawer).toBeHidden()
    await expect(toggle).toBeFocused()
    await page.getByRole('button', { name: 'Show components' }).click()
    await expect(page.getByRole('dialog', { name: 'Components' }).getByText('API Gateway')).toBeVisible()
  })

  test('reduced motion collapses transition durations to zero', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await page.goto('/dev/kitchen-sink')
    const duration = await page.getByRole('button', { name: 'Primary' }).evaluate(el => getComputedStyle(el).transitionDuration)
    expect(duration).toBe('0s')
  })
})
