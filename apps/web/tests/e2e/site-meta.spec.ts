import { expect, test } from './test'
import { settled } from './helpers'

// Link previews: public pages repeat their title and description as Open Graph text. The test
// build has no CASCADE_SITE_URL, so canonical links and og:url are absent rather than guessed.
test('public pages carry link-preview metadata and no guessed canonical URL', async ({ page }) => {
  for (const path of ['/', '/templates', '/docs', '/docs/glossary']) {
    await page.goto(path)
    await settled(page)
    const title = await page.title()
    await expect(page.locator('meta[property="og:title"]')).toHaveAttribute('content', title)
    const description = await page.locator('meta[name="description"]').getAttribute('content')
    await expect(page.locator('meta[property="og:description"]')).toHaveAttribute('content', description!)
    await expect(page.locator('meta[property="og:type"]')).toHaveAttribute('content', 'website')
    await expect(page.locator('link[rel="canonical"]')).toHaveCount(0)
    await expect(page.locator('meta[property="og:url"]')).toHaveCount(0)
  }
})

test('robots.txt allows crawling so the workspace noindex header can be read', async ({ request }) => {
  const response = await request.get('/robots.txt')
  expect(response.ok()).toBe(true)
  expect(await response.text()).toBe('User-agent: *\nAllow: /\n')
})

test('workspace pages carry no link-preview metadata', async ({ page }) => {
  await page.goto('/app')
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
  await expect(page.locator('meta[property="og:type"]')).toHaveCount(0)
})
