import { expect, test } from './test'
import { settled } from './helpers'

// Link previews: public pages repeat their title and description as Open Graph text. The test
// build has no CASCADE_SITE_URL, so canonical links, og:url, the
// preview picture and breadcrumbs are absent rather than guessed. tests/nuxt/pageSeo.test.ts covers a
// build that knows its origin.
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
    await expect(page.locator('meta[property^="og:image"]')).toHaveCount(0)
    await expect(page.locator('meta[name="twitter:card"]')).toHaveAttribute('content', 'summary')
  }
})

test('only the landing page describes the application, as data the security policy allows', async ({ page }) => {
  const violations: string[] = []
  page.on('console', message => /Content Security Policy/i.test(message.text()) && violations.push(message.text()))
  const data = page.locator('script[type="application/ld+json"]')
  await page.goto('/')
  await settled(page)
  await expect(data).toHaveCount(1)
  expect(JSON.parse((await data.textContent())!)).toEqual({
    '@context': 'https://schema.org',
    '@type': 'WebApplication',
    'name': 'Cascade',
    'description': await page.locator('meta[name="description"]').getAttribute('content'),
    'applicationCategory': 'DeveloperApplication',
    'isAccessibleForFree': true,
    'offers': { '@type': 'Offer', 'price': 0 },
  })
  // A client-side navigation removes it again.
  await page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: 'Docs' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Documentation' })).toBeVisible()
  await expect(data).toHaveCount(0)
  await page.goto('/docs/glossary')
  await settled(page)
  await expect(data).toHaveCount(0)
  expect(violations).toEqual([])
})

test('the link preview picture is served as a PNG', async ({ request }) => {
  const response = await request.get('/social-preview.png')
  expect(response.status()).toBe(200)
  expect(response.headers()['content-type']).toBe('image/png')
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
  await expect(page.locator('meta[name="twitter:card"]')).toHaveCount(0)
  await expect(page.locator('script[type="application/ld+json"]')).toHaveCount(0)
})
