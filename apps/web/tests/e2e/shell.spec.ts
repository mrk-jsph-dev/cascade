import { expect, test } from './test'
import { settled } from './helpers'

test.describe('landing page', () => {
  // The page's content, drawers and example diagram are covered in landing.spec.ts.
  test('other public pages are prerendered with their own metadata', async ({ request }) => {
    const templates = await (await request.get('/templates')).text()
    expect(templates).toContain('<meta name="description" content="A minimal starter, two AI designs (a support assistant and document extraction), and example architectures that demonstrate messaging and simulation: e-commerce, flash sale, digital wallet and notification hub.">')
    const docs = await (await request.get('/docs')).text()
    expect(docs).toContain('<meta name="description" content="How to place and connect components in Cascade and generate a technical plan package, plus the optional simulation model and deployment and pipeline design.">')
  })

  test('first Tab reaches the skip link, which moves focus to the main content', async ({ page, browserName }) => {
    await page.goto('/')
    // Safari's default "Tab moves between form controls only" skips links; Option+Tab includes them.
    await page.keyboard.press(browserName === 'webkit' ? 'Alt+Tab' : 'Tab')
    const skip = page.getByRole('link', { name: 'Skip to main content' })
    await expect(skip).toBeFocused()
    await expect(skip).toBeVisible()
  })

  test('the canvas and templates links open the canvas and gallery', async ({ page }) => {
    await page.goto('/')
    await settled(page)
    await page.getByRole('main').getByRole('link', { name: 'Explore templates' }).click()
    await expect(page.getByRole('heading', { level: 1, name: 'Templates' })).toBeVisible()
    await page.goto('/')
    await page.getByRole('main').getByRole('link', { name: 'Open the canvas' }).click()
    await expect(page.getByRole('heading', { level: 1, name: 'Untitled' })).toBeVisible()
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

// What WebKit does when a page is left while it starts: the old page's code deletes the new page's
// configuration before the new page's app has read it.
test('a page starts even when the page before it removed its configuration', async ({ page }) => {
  await page.addInitScript(() => {
    document.addEventListener('readystatechange', () => {
      if (document.readyState === 'interactive') delete (window as { __NUXT__?: unknown }).__NUXT__
    })
  })
  await page.goto('/templates')
  await expect(page.getByRole('article', { name: 'Support Assistant' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Open as copy' }).first()).toBeEnabled()
})
