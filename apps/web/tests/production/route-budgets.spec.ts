import { readFileSync } from 'node:fs'
import { gzipSync } from 'node:zlib'
import { expect, test, type Page } from '@playwright/test'

// Isolate foreground startup from the service worker's background offline installation.
test.use({ serviceWorkers: 'block' })

async function measureColdRoute(page: Page, path: string, heading: string | RegExp, studio = false) {
  const scripts = new Set<string>()
  // Routing disables the browser HTTP cache, including after seeding an IndexedDB project.
  await page.route('**/*', route => route.continue())
  page.on('request', (request) => {
    const { pathname } = new URL(request.url())
    if (pathname.startsWith('/_nuxt/') && pathname.endsWith('.js')) scripts.add(pathname)
  })
  await page.goto(path)
  await expect(page.getByRole('heading', { level: 1, name: heading })).toBeVisible()
  if (studio) {
    await page.getByRole('button', { name: /^Design review/ }).click()
    await expect(page.getByRole('region', { name: 'Validation' }).getByText('No issues found')).toBeVisible()
  }
  await page.waitForLoadState('networkidle')
  expect(scripts.size).toBeGreaterThan(0)
  let bytes = 0
  for (const file of scripts) {
    bytes += gzipSync(readFileSync(new URL('../../.output/public' + file, import.meta.url))).length
  }
  test.info().annotations.push({ type: 'gzip bytes', description: String(bytes) })
  return bytes
}

test('cold landing fits the production JavaScript budget', async ({ page }) => {
  expect(await measureColdRoute(page, '/', /Architect before/)).toBeLessThanOrEqual(150_000)
})

test('opening a saved Design project fits the production JavaScript budget', async ({ page, context }) => {
  await page.goto('/templates')
  const name = 'Digital Wallet'
  await page.getByRole('article', { name }).getByRole('button', { name: 'Open as copy' }).click()
  await expect(page.getByRole('heading', { level: 1, name })).toBeVisible()
  const path = new URL(page.url()).pathname
  await page.close()
  expect(await measureColdRoute(await context.newPage(), path, name, true)).toBeLessThanOrEqual(400_000)
})
