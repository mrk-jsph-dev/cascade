import { expect, test } from './test'
import { settled } from './helpers'

test.describe('landing page', () => {
  // The page's content, drawers and example diagram are covered in landing.spec.ts.
  test('other public pages are prerendered with their own metadata', async ({ request }) => {
    const templates = await (await request.get('/templates')).text()
    expect(templates).toContain('<meta name="description" content="Example systems to open on the canvas and change: an online shop, a wallet joined to a notification hub, an AI assistant, a web app on AWS and a release pipeline.">')
    const docs = await (await request.get('/docs')).text()
    expect(docs).toContain('<meta name="description" content="How to draw a software system in Cascade and generate a technical plan for your coding agent, with template guides and every check.">')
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

test.describe('motion', () => {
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
